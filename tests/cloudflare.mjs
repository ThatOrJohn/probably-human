import assert from "node:assert/strict";
import { cloudClerk, configured } from "../server/cloudflare.ts";
assert.ok(configured(), "Set Workers AI credentials in .env.local");
const facts = {
  item: "Ice cube",
  count: 7,
  verdict: "Human, subject of a complaint",
};
for (const voice of ["bureaucrat", "investigator"]) {
  const result = await cloudClerk(voice, facts);
  console.log(voice, result);
  assert.equal(result.source, "Cloudflare");
  if (!result.note) process.exitCode = 1;
}
