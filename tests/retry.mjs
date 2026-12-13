// Day 1 · Durable steps. Run with OFFICE_FAIL_ONCE=1 on the Next.js server and the
// Inngest dev server running. The step after the answer wait fails once; the retry
// must keep the memoized weather and question.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { applicant } from "./applicant.mjs";

const pueblo = applicant();
await pueblo.send("start");
const asked = await pueblo.until("question");
const question = (file) =>
  file.log.filter((e) => e.primitive === "Invoke · Throttle" || e.primitive === "Durable step");
assert.equal(question(asked).length, 1);
await pueblo.send("answer", { index: 0, stationary: true });

let file;
for (let i = 0; i < 180; i++) {
  file = await pueblo.send("poll");
  if (file.log.some((e) => e.primitive === "Wait for event")) break;
  await sleep(500);
}
const matched = file.log.find((e) => e.primitive === "Wait for event");
assert.ok(matched, "The answer check never completed");
assert.equal(matched.attempt, 2, "Start Next.js with OFFICE_FAIL_ONCE=1");
assert.equal(file.sample, asked.sample);
assert.deepEqual(file.conditions, asked.conditions);
assert.deepEqual(question(file), question(asked));
console.log("Question", question(file)[0]);
console.log("Answer check", matched);
const done = await pueblo.until("verified");
assert.deepEqual(done.conditions, asked.conditions);
console.log(
  "Passed: the step after the answer wait failed once and retried on attempt 2 with the same weather and question.",
);
