// Day 4 · Wait for event and Day 5 · Sleep and cancel. Run with Next.js and the
// Inngest dev server running (OFFICE_FAIL_ONCE unset). Two cases wait for answers
// at once; only the answered one proceeds. Then one is withdrawn mid-countdown and
// its run must end Cancelled by cancelOn, with no stamp step.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { applicant } from "./applicant.mjs";

const gql = async (query) => {
  const res = await fetch("http://127.0.0.1:8288/v0/gql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const { data, errors } = await res.json();
  if (errors) throw Error(JSON.stringify(errors));
  return data;
};
const from = new Date(Date.now() - 60_000).toISOString();
async function verifyRun(caseId) {
  // The dev server ignores the run query filter, so match each run's trigger event.
  const { runs } = await gql(`{ runs(first: 200,
    orderBy: [{ field: QUEUED_AT, direction: DESC }], filter: { from: "${from}" }) {
    edges { node { id status triggerIDs function { slug }
      trace { childrenSpans { name status } } } } } }`);
  for (const { node } of runs.edges) {
    if (!node.function.slug.endsWith("-verify")) continue;
    const { eventV2 } = await gql(`{ eventV2(id: "${node.triggerIDs[0]}") { raw } }`);
    if (JSON.parse(eventV2.raw).data?.caseId !== caseId) continue;
    return { ...node, steps: node.trace.childrenSpans.map((s) => s.name) };
  }
  assert.fail("No verify run for " + caseId);
}
const matched = (file) => file.log.find((e) => e.primitive === "Wait for event");

const first = applicant("cold"),
  second = applicant("cold");
await Promise.all([first.send("start"), second.send("start")]);
await Promise.all([first.until("question"), second.until("question")]);

// Day 4: answer only the first case.
await first.send("answer", { index: 0, stationary: true });
let a;
for (let i = 0; i < 40 && !(a && matched(a)); i++) {
  await sleep(250);
  a = await first.send("poll");
}
assert.equal(matched(a)?.action, "Matched answer");
await sleep(3000);
const idle = await second.send("poll");
assert.equal(idle.phase, "question", "The unanswered case must keep waiting");
assert.equal(matched(idle), undefined);
console.log("Answered case matched; the other is still waiting:", idle.phase);
await second.send("answer", { index: 1, stationary: true });

// Day 5: withdraw the first case during its stamp countdown.
await first.until("countdown");
assert.equal((await first.send("withdraw")).phase, "withdrawn");
const done = await second.until("verified");
assert.equal(matched(done)?.action, "Matched answer");

await sleep(1500);
const cancelled = await verifyRun(first.id);
const stamped = await verifyRun(second.id);
console.log("Withdrawn run", cancelled.status, cancelled.steps.slice(-3));
console.log("Verified run", stamped.status, stamped.steps.slice(-3));
assert.equal(cancelled.status, "CANCELLED");
assert.ok(!cancelled.steps.includes("stamp"));
assert.equal(stamped.status, "COMPLETED");
assert.ok(stamped.steps.includes("stamp"));
assert.equal((await first.send("poll")).phase, "withdrawn");
console.log(
  "Passed: answers matched only their own case, and withdrawal cancelled the pending stamp.",
);
