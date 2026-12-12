import assert from "node:assert/strict";
import { applicant } from "./applicant.mjs";

const desks = ["heat", "cold", "mild", "cold"].map((town) => applicant(town, true));
await Promise.all(desks.map((client) => client.send("start")));
const starts = await Promise.all(
  desks.map(async (client) => {
    const file = await client.until("question");
    const observation = file.log.find(
      (e) => e.primitive === "Invoke · Throttle",
    );
    await client.send("answer", { index: 0, stationary: true });
    assert.equal((await client.send("withdraw")).phase, "withdrawn");
    assert.ok(observation);
    return observation.at;
  }),
);
starts.sort((a, b) => a - b);
console.log(
  "Weather desk start offsets in ms",
  starts.map((t) => t - starts[0]),
);
assert.ok(starts[3] - starts[0] >= 1800);
