import { setTimeout as sleep } from "node:timers/promises";
const url = "http://127.0.0.1:4489/api/cases";
const uuid = () => crypto.randomUUID();
export function applicant(sample) {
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
        ...(sample === undefined ? {} : { sample, live: false }),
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
        console.log(sample ?? "Pueblo", phase, file.conditions?.source ?? "sample");
        return file;
      }
      await sleep(500);
    }
    throw Error("Timed out waiting for " + sample + " " + phase);
  }
  return { id, send, until };
}
