import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { applicant } from "./applicant.mjs";
const a = applicant("heat"),
  b = applicant();
assert.equal((await applicant("cold").send("robot")).phase, "robot");
await Promise.all([a.send("start"), b.send("start")]);
assert.equal(await a.send("poll", { token: crypto.randomUUID() }), null);
await a.until("question");
const answer = { index: 1, stationary: true };
assert.equal((await a.send("answer", answer)).phase, "review");
const key = crypto.randomUUID();
await Promise.all([a.send("hurry", { key }), a.send("hurry", { key })]);
assert.equal((await a.send("poll")).count, 1);
await Promise.all(Array.from({ length: 6 }, () => a.send("hurry")));
assert.equal((await a.send("poll")).count, 7);
const weather = await b.until("question");
assert.ok(["Open-Meteo", "Unavailable"].includes(weather.conditions?.source));
console.log(weather.conditions);
await b.send("answer", { index: 0, stationary: true });
const expedited = await a.until("countdown");
console.log(expedited.log);
assert.equal(expedited.reportCount, 4);
assert.equal(
  expedited.log.filter((e) => e.primitive === "Debounce · Priority").length,
  1,
);
assert.equal((await a.send("hurry")).count, 7);
assert.equal((await a.send("withdraw")).phase, "withdrawn");
const patient = await b.until("verified");
console.log(patient.log);
assert.equal(patient.count, 0);
assert.equal(patient.reportCount, 4);
assert.ok(!patient.expedited);
for (const file of [expedited, patient]) {
  assert.equal(
    new Set(
      file.log
        .filter((e) => e.primitive?.startsWith("Inspection"))
        .map((e) => e.primitive),
    ).size,
    4,
  );
  assert.equal(file.log.filter((e) => e.outcome === "Complete").length, 1);
}
await sleep(1500);
assert.equal((await a.send("poll")).phase, "withdrawn");
console.log(
  "Passed isolated cases, owner check, duplicate slip, cancellation and verification.",
);
