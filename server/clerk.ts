export type Evidence = { item: string; count: number; verdict: string };

export function faithful(text: string, facts: Evidence) {
  const fields = text.split(" | ");
  return (
    fields.length === 3 &&
    fields[0] === facts.item &&
    fields[1] === facts.count + " slips" &&
    fields[2] === facts.verdict &&
    text.length <= 100
  );
}

// Test score attribution separately from model availability.
export async function write(
  style: "memo" | "telegram",
  facts: Evidence,
  model?: string,
) {
  const expected = [facts.item, facts.count + " slips", facts.verdict].join(
    " | ",
  );
  if (!model) return { source: "Template", text: expected };
  const instruction =
    style === "memo"
      ? "Transcribe the following facts into one official register entry."
      : "Write a terse telegram. Use only the supplied facts.";
  try {
    const response = await fetch("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        model,
        stream: false,
        format: {
          type: "object",
          properties: {
            item: { type: "string" },
            count: { type: "integer" },
            verdict: { type: "string" },
          },
          required: ["item", "count", "verdict"],
          additionalProperties: false,
        },
        options: { num_predict: 60, temperature: 0 },
        prompt:
          instruction +
          " Return the exact facts as JSON. Copy spelling and capitalization. Facts: " +
          JSON.stringify(facts),
      }),
    });
    if (!response.ok) throw Error("Clerk unavailable");
    const text = (await response.json()).response;
    if (typeof text === "string") {
      try {
        const entry = JSON.parse(text);
        return {
          source: "Ollama",
          text: [entry.item, entry.count + " slips", entry.verdict].join(" | "),
        };
      } catch {
        return { source: "Ollama", text: "" };
      }
    }
  } catch {}
  return { source: "Fallback", text: expected };
}
