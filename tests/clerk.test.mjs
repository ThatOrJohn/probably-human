import test from "node:test";
import assert from "node:assert/strict";
import { faithful, write } from "../server/clerk.ts";
const facts = {
  item: "Ice cube",
  count: 7,
  verdict: "Human, with reservations",
};
test("both clerk paths preserve the evidence without a provider", async () => {
  for (const variant of ["memo", "telegram"]) {
    const result = await write(variant, facts);
    assert.equal(result.source, "Template");
    assert.ok(faithful(result.text, facts));
  }
});
test("a different answer, count, verdict or extra text fails evaluation", () => {
  for (const text of [
    "Brick | 7 slips | Human, with reservations",
    "Ice cube | 70 slips | Human, with reservations",
    "Ice cube | 7 slips | Probably human",
    "Ice cube | 7 slips | Human, with reservations | surprise",
  ])
    assert.equal(faithful(text, facts), false);
});
