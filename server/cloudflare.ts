import type { Evidence } from "./clerk";

const model = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
const voices = {
  bureaucrat:
    "You are a deadpan bureaucrat. Invent a ridiculous filing rule for this object.",
  investigator:
    "You are a suspicious detective. Give this object a funny alibi or motive.",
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
    note.length < 8 ||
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

export async function cloudClerk(voice: keyof typeof voices, facts: Evidence) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const unavailable = { source: "Fallback" as const, note: null };
  if (!configured() || !account || !/^[a-f0-9]{32}$/i.test(account))
    return unavailable;
  try {
    const response = await fetch(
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
                voices[voice] +
                " Return only a JSON object. Copy item, count and verdict exactly and add a note field. The note is one kind, playful sentence about the object, under 60 characters. The item is already printed beside the note. No numbers, verdicts or people in the note.",
            },
            { role: "user", content: JSON.stringify(facts) },
          ],
          max_tokens: 100,
          temperature: 0.45,
        }),
      },
    );
    if (!response.ok) {
      console.warn("Workers AI HTTP status", response.status);
      return unavailable;
    }
    const data = await response.json();
    if (!data.success || !data.result?.response) return unavailable;
    const raw = data.result.response;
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
    return { source: "Cloudflare" as const, note: evaluate(entry, facts) };
  } catch {
    return unavailable;
  }
}
