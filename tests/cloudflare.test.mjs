import test from "node:test";
import assert from "node:assert/strict";
import { cloudClerk, evaluate } from "../server/cloudflare.ts";
import { fresh, findings } from "../app/case.ts";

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
  let reply = { ...facts, note };
  const mock = t.mock.method(globalThis, "fetch", async (_url, options) => {
    const body = JSON.parse(options.body);
    prompts.add(body.messages[0].content);
    assert.deepEqual(JSON.parse(body.messages[1].content), facts);
    assert.equal(body.max_tokens, 100);
    assert.ok(options.signal);
    return Response.json({ success: true, result: { response: reply } });
  });
  for (const voice of ["bureaucrat", "investigator"]) {
    assert.deepEqual(await cloudClerk(voice, facts), {
      source: "Cloudflare",
      note,
    });
    reply = JSON.stringify(reply);
  }
  assert.equal(prompts.size, 2);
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
  assert.equal(mock.mock.callCount(), 4);
});
