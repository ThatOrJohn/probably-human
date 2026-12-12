import assert from "node:assert/strict";
import { write, faithful } from "../server/clerk.ts";
const facts = { item: "Pigeon", count: 7, verdict: "Human, with reservations" };
assert.ok(process.env.OLLAMA_MODEL);
for (const style of ["memo", "telegram"]) {
  const result = await write(style, facts, process.env.OLLAMA_MODEL);
  console.log(style, result, faithful(result.text, facts));
  assert.equal(result.source, "Ollama");
  assert.ok(faithful(result.text, facts));
}
