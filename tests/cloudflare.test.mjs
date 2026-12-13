import test from "node:test";
import assert from "node:assert/strict";
import { cloudClerk, draft, evaluate } from "../server/cloudflare.ts";
import { fresh, findings, samples } from "../app/case.ts";

const file = { ...fresh("heat"), answer: 1, count: 7 };
const { item, verdict } = findings(file);
const facts = { item, count: file.count, verdict };
const note = "File under liquids pending appeal.";
test("the clerk can only change the certificate commentary", () => {
  const entry = { ...facts, note };
  assert.equal(evaluate(entry, facts), note);
  assert.deepEqual(findings({ ...file, clerkNote: note }), {
    ...findings(file),
    gag: note,
  });
  for (const bad of [
    { item: "Mitten" },
    { count: "7" },
    { count: 70 },
    { verdict: "Robot" },
    { note: "<svg>Bad</svg>" },
    { note: "Human verified." },
    { note: "Too long ".repeat(10) },
    { note: "10 slips." },
  ]) {
    assert.equal(evaluate({ ...entry, ...bad }, facts), null);
  }
});

test("only synthetic evidence leaves the office and invalid outputs fail closed", async (t) => {
  const before = process.env;
  process.env = {
    ...before,
    CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
    CLOUDFLARE_API_TOKEN: "test",
  };
  t.after(() => {
    process.env = before;
  });
  const prompts = new Set();
  let reply;
  const mock = t.mock.method(globalThis, "fetch", async (_url, options) => {
    const body = JSON.parse(options.body);
    prompts.add(body.messages[0].content);
    const { note: setup, ...sent } = JSON.parse(body.messages[1].content);
    assert.deepEqual(sent, facts);
    assert.ok(["Filed under solids.", "We sealed the exits."].includes(setup));
    assert.equal(body.max_tokens, 100);
    assert.ok(options.signal);
    return Response.json({ success: true, result: { response: reply } });
  });
  for (const voice of ["bureaucrat", "investigator"]) {
    reply = { ...facts, note: draft(voice, item).split(". ")[0] };
    if (voice === "investigator") reply = JSON.stringify(reply);
    assert.deepEqual(await cloudClerk(voice, facts), {
      source: "Cloudflare",
      note: draft(voice, item),
    });
  }
  assert.equal(prompts.size, 2);
  reply = { ...facts, note: "Sneaky little friend." };
  assert.equal((await cloudClerk("bureaucrat", facts)).note, null);
  reply = "not JSON";
  assert.deepEqual(await cloudClerk("bureaucrat", facts), {
    source: "Cloudflare",
    note: null,
  });
  mock.mock.mockImplementation(async () => {
    throw new DOMException("Timeout", "TimeoutError");
  });
  assert.deepEqual(await cloudClerk("investigator", facts), {
    source: "Fallback",
    note: null,
  });
  assert.equal(mock.mock.callCount(), 5);
});

test("each exhibit has two distinct printable drafts", () => {
  const lines = new Set();
  for (const deck of Object.values(samples)) {
    for (const [item] of deck.choices) {
      for (const voice of ["bureaucrat", "investigator"]) {
        const note = draft(voice, item);
        assert.ok(note);
        assert.equal(note.split(". ").length, 2);
        assert.equal(
          evaluate({ ...facts, item, note }, { ...facts, item }),
          note,
        );
        assert.ok(!lines.has(note));
        lines.add(note);
      }
    }
  }
});
