import assert from "node:assert/strict";
import { cloudClerk, configured, draft } from "../server/cloudflare.ts";
import { fresh, findings, samples } from "../app/case.ts";
assert.ok(configured(), "Set Workers AI credentials in .env.local");
for (const [sample, deck] of Object.entries(samples)) {
  for (const [answer] of deck.choices.entries()) {
    const count = answer === 1 ? 7 : 0;
    const { item, verdict } = findings({ ...fresh(sample), answer, count });
    if (!process.argv.includes("--all") && item !== "Ice cube") continue;
    await Promise.all(
      ["bureaucrat", "investigator"].map(async (voice) => {
        const result = await cloudClerk(voice, { item, count, verdict });
        console.log(item, voice, result.note ?? "Draft: " + draft(voice, item));
        if (result.source !== "Cloudflare") process.exitCode = 1;
      }),
    );
  }
}
