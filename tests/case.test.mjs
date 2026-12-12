import test from "node:test";
import assert from "node:assert/strict";
import { fresh, reduce, findings } from "../app/case.ts";

function begin(sample = "heat") {
  const open = reduce(fresh(sample), { type: "start", id: "123", at: 0 });
  return reduce(open, { type: "tick", at: 3200 });
}
const answer = { type: "answer", index: 0, at: 3500 };
test("declaration skips weather and closes the case", () => {
  const robot = reduce(fresh(), { type: "robot", id: "abc", at: 0 });
  assert.equal(robot.phase, "robot");
  assert.equal(robot.log.length, 1);
  assert.equal(reduce(robot, answer), robot);
});
test("the pigeon moves once unless stationary", () => {
  const question = begin("mild");
  const moved = reduce(question, answer);
  assert.equal(moved.moved, true);
  assert.equal(reduce(moved, answer).phase, "review");
  assert.equal(
    reduce(question, { ...answer, stationary: true }).phase,
    "review",
  );
});
test("rejects invalid and duplicate answers", () => {
  const question = begin("cold");
  assert.equal(reduce(question, { ...answer, index: 3 }), question);
  const reviewing = reduce(question, answer);
  assert.equal(reduce(reviewing, { ...answer, index: 2 }), reviewing);
});
test("seven slips produce one expedited review and a frozen count", () => {
  let file = reduce(begin(), answer);
  for (let i = 0; i < 7; i++)
    file = reduce(file, { type: "hurry", at: 3600 + i });
  assert.equal(file.count, 7);
  assert.equal(file.deadline, 11000);
  file = reduce(file, { type: "hurry", at: file.deadline });
  assert.equal(file.phase, "countdown");
  assert.equal(
    file.log.filter((r) => r.action.includes("expedited")).length,
    1,
  );
  assert.equal(file.count, 7);
  assert.equal(reduce(file, { type: "hurry", at: 12000 }), file);
});
test("withdrawal and stamping are mutually exclusive", () => {
  const review = reduce(begin(), answer);
  const pending = reduce(review, { type: "tick", at: review.deadline });
  const withdrawn = reduce(pending, {
    type: "withdraw",
    at: pending.deadline - 1,
  });
  assert.equal(
    reduce(withdrawn, { type: "tick", at: 99999 }).phase,
    "withdrawn",
  );
  assert.equal(
    reduce(pending, { type: "withdraw", at: pending.deadline }).phase,
    "verified",
  );
});
test("different exhibits change the findings and replay clears evidence", () => {
  const ice = reduce(begin(), { ...answer, index: 1 });
  assert.match(findings(ice).gag, /water/);
  assert.match(findings(reduce(begin(), answer)).gag, /tongs/);
  assert.deepEqual(reduce(ice, { type: "reset", at: 4000 }), fresh("heat"));
});
