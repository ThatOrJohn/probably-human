import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const url = "http://127.0.0.1:4489/api/cases";
const uuid = () => crypto.randomUUID();
function applicant(sample, live = false) {
  const id = uuid(),
    token = uuid();
  async function send(type, extra = {}) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        id,
        token,
        sample,
        live,
        key: uuid(),
        ...extra,
      }),
    });
    if (res.status === 404) return null;
    if (!res.ok)
      throw Error(res.status + " " + (await res.text()).slice(0, 300));
    return res.json();
  }
  async function until(phase) {
    for (let i = 0; i < 80; i++) {
      const file = await send("poll");
      if (file.phase === phase) {
        console.log(sample, phase, file.conditions?.source ?? "sample");
        return file;
      }
      await sleep(500);
    }
    throw Error("Timed out waiting for " + sample + " " + phase);
  }
  return { send, until };
}
const a = applicant("heat"),
  b = applicant("mild", true);
assert.equal((await applicant("cold").send("robot")).phase, "robot");
await Promise.all([a.send("start"), b.send("start")]);
assert.equal(await a.send("poll", { token: uuid() }), null);
await a.until("question");
const answer = { index: 1, stationary: true };
assert.equal((await a.send("answer", answer)).phase, "review");
const key = uuid();
await Promise.all([a.send("hurry", { key }), a.send("hurry", { key })]);
assert.equal((await a.send("poll")).count, 1);
const weather = await b.until("question");
console.log(weather.conditions);
await b.send("answer", { index: 0, stationary: true });
await a.until("countdown");
assert.equal((await a.send("withdraw")).phase, "withdrawn");
console.log((await b.until("verified")).log);
await sleep(1500);
assert.equal((await a.send("poll")).phase, "withdrawn");
console.log(
  "Passed isolated cases, owner check, duplicate slip, cancellation and verification.",
);
