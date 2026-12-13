import test from "node:test";
import assert from "node:assert/strict";
import { trace, snapshot } from "../app/trace.ts";
import { fresh, reduce } from "../app/case.ts";

const opened = reduce(fresh("heat"), { type: "start", id: "test", at: 100 });
const question = reduce(opened, { type: "tick", at: 3300 });
const review = reduce(question, { type: "answer", index: 0, at: 4000 });

test("illustrative inspections stop at withdrawal without touching case evidence", () => {
  const file = reduce(review, { type: "withdraw", at: 4600 });
  const log = structuredClone(file.log);
  const rows = trace(file, false, 99999);
  assert.deepEqual(file.log, log);
  assert.equal(rows.at(-1).action, "Application shredded");
  assert.equal(snapshot(rows, 4100).status("answer"), "pending");
  assert.equal(snapshot(rows, 4550).status("answer"), "active");
  assert.equal(snapshot(rows, 4600).status("answer"), "halt");
  assert.equal(snapshot(rows, 4600).status("stamp"), "halt");
  assert.equal(snapshot(rows, 4600).status("batch"), "idle");
});
test("the connected trace only includes recorded reports, sorted by start", () => {
  const file = {
    ...review,
    log: [
      ...review.log,
      {
        at: 4900,
        primitive: "Inspection · patience",
        action: "Counted",
        dispatchAt: 4100,
      },
      {
        at: 4200,
        primitive: "Inspection · answer",
        action: "Identified",
        dispatchAt: 4100,
      },
      { at: 5000, primitive: "Batch", action: "Filed", outcome: "Partial" },
    ],
  };
  const rows = trace(file, true, 5000);
  assert.deepEqual(
    rows.slice(-4).map((r) => r.at),
    [4100, 4200, 4900, 5000],
  );
  const before = snapshot(rows, 4300);
  assert.equal(before.status("answer"), "done");
  assert.equal(before.status("patience"), "pending");
  assert.equal(snapshot(rows, 5000).status("batch"), "active");
  assert.equal(snapshot(rows, 5000).status("clerk"), "idle");
});
test("replay respects the stamp delay and the single expedited review", () => {
  const hurried = reduce(review, { type: "hurry", at: 4100 });
  const pending = reduce(hurried, { type: "tick", at: hurried.deadline });
  const done = reduce(pending, { type: "tick", at: pending.deadline });
  const rows = trace(done, false, pending.deadline);
  const before = snapshot(rows, pending.deadline - 1);
  assert.equal(before.status("clerk"), "done");
  assert.equal(before.status("hurry"), "done");
  assert.equal(before.status("stamp"), "active");
  assert.equal(snapshot(rows, pending.deadline).stamped, true);
});
test("simulated spans are marked illustrative and recorded entries are not", () => {
  const simulated = trace(review, false, 99999);
  const drawn = simulated.filter((r) => r.illustrative).map((r) => r.stage);
  assert.deepEqual([...new Set(drawn)].sort(), [
    "answer",
    "batch",
    "exhibit",
    "paperwork",
    "patience",
    "weather",
  ]);
  assert.ok(
    simulated
      .filter((r) => !r.illustrative)
      .every(
        (r) =>
          review.log.includes(r) ||
          review.log.some((l) => l.at === r.at && l.action === r.action),
      ),
  );
  const recorded = {
    ...review,
    log: [
      ...review.log,
      {
        at: 4200,
        primitive: "Inspection · answer",
        action: "Identified",
        dispatchAt: 4100,
      },
    ],
  };
  assert.ok(trace(recorded, true, 99999).every((r) => !r.illustrative));
});
