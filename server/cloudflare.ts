import { SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";
import type { Evidence } from "./clerk";

const model = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
type Voice = "bureaucrat" | "investigator";

// Give the small model a concrete comic premise for each exhibit.
const briefs: Record<string, Record<Voice, [string, string]>> = {
  Pigeon: {
    bureaucrat: ["Witness paid in crumbs. Receipt also eaten.", "crumbs"],
    investigator: ["We showed it a lineup. It identified the bread.", "lineup"],
  },
  "Library card": {
    bureaucrat: [
      "Windshield cleared. The ice is due back on Thursday.",
      "windshield",
    ],
    investigator: ["We ran a background check. The frost is overdue.", "check"],
  },
  Mitten: {
    bureaucrat: [
      "Left hand approved. Please file the right separately.",
      "left",
    ],
    investigator: [
      "Its partner vanished in the wash. It refuses to talk.",
      "wash",
    ],
  },
  "Hot breath": {
    bureaucrat: [
      "Please exhale again. We need a copy for our records.",
      "exhale",
    ],
    investigator: ["We had a clear view. Then you said hello.", "view"],
  },
  "Seat belt buckle": {
    bureaucrat: [
      "Your thumbprint is on file. We peeled it off the buckle.",
      "thumbprint",
    ],
    investigator: [
      "It left a perfect impression. Mostly on your thumb.",
      "impression",
    ],
  },
  "Ice cube": {
    bureaucrat: [
      "Filed under solids. Transferred to liquids during lunch.",
      "solids",
    ],
    investigator: ["We sealed the exits. It went down the drain.", "exits"],
  },
  "Steering wheel": {
    bureaucrat: [
      "Oven mitts requested. Referred to the glove compartment.",
      "mitts",
    ],
    investigator: [
      "It took us in circles. We never left the parking lot.",
      "circles",
    ],
  },
};

export function configured() {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN,
  );
}

export function evaluate(entry: unknown, facts: Evidence) {
  if (!entry || typeof entry !== "object") return null;
  const { item, count, verdict, note } = entry as Record<string, unknown>;
  if (
    item !== facts.item ||
    count !== facts.count ||
    verdict !== facts.verdict ||
    typeof note !== "string" ||
    note.length < 28 ||
    note.length > 69 ||
    !/^[A-Za-z][a-zA-Z ,.'’!?-]*[a-zA-Z.!?]$/.test(note) ||
    /\b(robot|human|slips?|verdict|applicant|verified|rejected)\b/i.test(
      note,
    ) ||
    note.split(" ").some((word) => word.length > 22)
  )
    return null;
  return /[.!?]$/.test(note) ? note : note + ".";
}

export function draft(voice: Voice, item: string) {
  return briefs[item]?.[voice]?.[0];
}

// Workers AI uses plain HTTP, so describe the model call on its own span.
async function runModel(url: string, options: RequestInit) {
  return trace.getTracer("probably-human").startActiveSpan(
    `chat ${model}`,
    {
      kind: SpanKind.CLIENT,
      attributes: {
        "gen_ai.operation.name": "chat",
        "gen_ai.provider.name": "cloudflare",
        "gen_ai.request.model": model,
      },
    },
    async (span) => {
      try {
        const response = await fetch(url, options);
        if (!response.ok) {
          console.warn("Workers AI HTTP status", response.status);
          throw new Error(`Workers AI HTTP ${response.status}`);
        }
        const data = await response.json();
        if (!data.success || !data.result?.response) {
          throw new Error("Missing Workers AI response");
        }
        const usage = data.result.usage;
        span.setAttributes({
          "gen_ai.usage.input_tokens": usage?.prompt_tokens,
          "gen_ai.usage.output_tokens": usage?.completion_tokens,
          "gen_ai.usage.total_tokens": usage?.total_tokens,
        });
        return data.result.response;
      } catch (error) {
        span.setStatus({ code: SpanStatusCode.ERROR });
        throw error;
      } finally {
        span.end();
      }
    },
  );
}

export async function cloudClerk(voice: Voice, facts: Evidence) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const unavailable = { source: "Fallback" as const, note: null };
  if (
    !briefs[facts.item]?.[voice] ||
    !configured() ||
    !account ||
    !/^[a-f0-9]{32}$/i.test(account)
  )
    return unavailable;
  const [line, keyword] = briefs[facts.item][voice];
  const [setup, ending] = line.split(". ");
  try {
    const raw = await runModel(
      `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`,
      {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + process.env.CLOUDFLARE_API_TOKEN,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          messages: [
            {
              role: "system",
              content:
                "Return only JSON. Copy item, count and verdict exactly. Rewrite note as a very short official statement from a deadpan " +
                voice +
                ". Use 3 to 6 words. Keep the word " +
                keyword +
                ". No questions.",
            },
            {
              role: "user",
              content: JSON.stringify({ ...facts, note: setup + "." }),
            },
          ],
          max_tokens: 100,
          temperature: 0.15,
        }),
      },
    );

    let entry: unknown;
    try {
      entry =
        typeof raw === "string"
          ? JSON.parse(
              raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ""),
            )
          : raw;
    } catch {
      entry = null;
    }
    let note = null;
    if (
      entry &&
      typeof entry === "object" &&
      "note" in entry &&
      typeof entry.note === "string" &&
      /^[A-Za-z][^.!?]*[.]?$/.test(entry.note) &&
      entry.note
        .toLowerCase()
        .split(/[^a-z]+/)
        .includes(keyword)
    ) {
      note = evaluate(
        { ...entry, note: entry.note.replace(/[.]$/, "") + ". " + ending },
        facts,
      );
    }
    return { source: "Cloudflare" as const, note };
  } catch {
    return unavailable;
  }
}
