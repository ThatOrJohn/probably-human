# Run the connected office

Install dependencies with `npm ci`. Use a dedicated PostgreSQL database and copy [.env.example](../.env.example) to `.env.local`. Set `DATABASE_URL` and keep `NEXT_PUBLIC_OFFICE=1` and `INNGEST_DEV=1` for local development. Apply [schema.sql](schema.sql) with a role allowed to create the table.

```sh
npm run db:setup
```

For Neon, use the direct connection string for `DATABASE_URL` and the pooled connection string for `DATABASE_URL_POOLED`. The setup command applies the schema directly and tests the runtime connection using a temporary row. Local Postgres only needs `DATABASE_URL`.

Run these commands in separate terminals.

```sh
npm run dev -- --hostname 127.0.0.1 --port 4489
npm run office
```

Open [the office](http://127.0.0.1:4489) and [local Inngest runs](http://127.0.0.1:8288/runs). The default town uses sample weather. Under **Change**, enable current conditions for Round Rock, Duluth or Phoenix. The [weather desk](weather.ts) requests [Open-Meteo current conditions](https://open-meteo.com/en/docs) with a ten-minute cache. At 95°F or above the desk issues heat, at 32°F or below cold, otherwise pigeon. An unavailable reading issues the indoor pigeon test. Wind and rain are recorded for future challenges.

## Reproduce a run

Run `node tests/office.mjs` while both services are up. The [smoke test](../tests/office.mjs) submits an honest robot, a heat sample and a current-weather case. Check the printed weather source. An outage can still complete the test with the fallback.

- In the [workflow](functions.ts), the honest robot ends with a deliberate non-retriable error. Its receipt is already saved. There should be no weather invocation for that run.
- Compare the heat and current-weather runs. Look for the invoked weather function, the question checkpoint, matching answer waits, review sleep and final stamp delay. The heat case is withdrawn during the delay. Its record must still be withdrawn after the other case is verified.
- The [case endpoint](../app/api/cases/route.ts) checks a per-tab secret and saves commands before publishing events. The test replays one hurry command and checks that only one slip is recorded. Refresh a browser tab during review to check restoration. The case expires after 24 hours and daily cleanup at 05:00 UTC removes expired records.

## Day 12 · Certificate clerks

Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the server environment using a [Workers AI token](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Restart Next.js. Run `node --env-file=.env.local tests/cloudflare.mjs` for two live requests with fictional evidence. Add `--all` to compare both voices across all seven exhibits (14 requests). Run `npm test` for offline checks including invalid output and provider timeouts.

The [workflow](functions.ts) assigns either a bureaucrat or an investigator with equal probability in `certificate-clerks-v2`. The [clerk](cloudflare.ts) sends the exhibit name, slip count, fictional verdict and a short setup to Workers AI. Each voice has its own handwritten punchline. The model revises the setup and must keep a key word so the punchline still fits. The selected step requests at most 100 output tokens with a six-second timeout. Budget for one request per completed review under normal operation. The admission cap applies to cases, so monitor provider usage separately for retries or shared accounts.

Open **Inspect the paperwork** after a verdict to see the variant and score submission. The binary `evidence-fidelity` score checks exact structured facts and the required word, length and format. It does not grade humor. A failed check scores zero and keeps the handwritten draft. A provider outage skips scoring. A valid note appears on both the page and the downloaded SVG. Compare scores by variant in Inngest Cloud using the experiment name above.

Without Workers AI credentials, set `OLLAMA_MODEL` to use a local model on port 11434 or leave it unset for the separate template-check SDK demonstration.

Keep the development server private. Production uses Inngest Cloud with Workers AI. A durable relay for abandoned requests remains open. The current handoff retries on the next client request. Restarting the in-memory Inngest dev server loses pending runs.

## Local verification on December 12, 2026

Tested with Node 24.13.1, PostgreSQL 14.18, Inngest SDK 4.27.0 and Dev Server 1.53.0. The integration test reached both verified and withdrawn states with Open-Meteo available. A 375px Chromium run restored seven hurry slips after refresh. With Ollama running and `OLLAMA_MODEL=qwen2.5:0.5b`, run `node --env-file=.env.local tests/model.mjs` to check both prompts against the same evidence. Both returned the expected pigeon, count and verdict in the structured output test. Run `npm test` to check rejection of inaccurate entries.

The local dashboard shows workflow traces. Its [Experiments](http://127.0.0.1:8288/ai/experiments) and [Scores](http://127.0.0.1:8288/ai/scores) pages say that results require Inngest Cloud. Local score submission alone does not verify hosted attribution.

## Inspection checks

Run the following from the repository root with the local servers running. Each linked day is the corresponding [course](https://github.com/inngest/12-days-of-workflows) exercise. The results below were observed locally on December 12, 2026.

| Day | Implementation and reproduction | Observation |
| --- | --- | --- |
| [6](https://github.com/inngest/12-days-of-workflows/tree/main/days/06-one-user-per-lane) | [Inspection worker](inspections.ts) uses case ID as its concurrency key. Run `node tests/office.mjs` and compare the inspect runs for the two cases. | Both files progressed independently. Inngest limits active inspection steps to one per case. |
| [7](https://github.com/inngest/12-days-of-workflows/tree/main/days/07-respect-rate-limits) | [Weather desk](functions.ts) permits one new start per two seconds plus one burst slot. Run `node tests/weather.mjs` for four requests across three towns. | Worker starts at 0, 442, 2092 and 4037 ms. These are job starts, including possible cache hits. |
| [8](https://github.com/inngest/12-days-of-workflows/tree/main/days/08-wait-for-quiet) | [Expedite](inspections.ts) waits two quiet seconds, bounded by six seconds. Run `node tests/office.mjs`. | Seven distinct slips and a duplicate request produced seven recorded presses and one priority review. |
| [9](https://github.com/inngest/12-days-of-workflows/tree/main/days/09-send-to-everyone) | [Dispatch](functions.ts) sends four individually identified jobs. Inspect the paperwork after the same test. | Answer, weather, paperwork and patience each reported once per case. |
| [10](https://github.com/inngest/12-days-of-workflows/tree/main/days/10-paid-users-first) | Run `node --env-file=.env.local tests/priority.mjs`. It locks only its temporary case while jobs queue on the [same worker](inspections.ts). | Answer started first. Expedite overtook patience, weather and paperwork. Ordinary job order can vary. |
| [11](https://github.com/inngest/12-days-of-workflows/tree/main/days/11-batch-the-boring-stuff) | [Batch writer](inspections.ts) groups by case, up to four reports or two seconds. Run `node tests/office.mjs` and `npm test`. | One run filed 3 + 1 reports and the other filed 4 together. Duplicate and cross-case reports cannot satisfy the [completion check](dossier.ts). |

The supplemental priority review does not count toward the four required reports. The final assessment reads the frozen slip count after the evidence deadline.

A report can land just after the evidence deadline. Inspections run one at a time per case, and an expedited review takes the slot first. The [workflow](functions.ts) then waits for the dossier event in two-second windows, rechecking storage after each, and fails the step into Inngest's retry only after about eight seconds. Before this change the snapshot failed at once. On December 12, 2026, a production case with four hurry slips filed its last report 0.7 seconds late and then sat for 32 seconds in retry backoff. After the change, a production case with four hurry slips filed its last report 4.4 seconds late, and the workflow continued 0.5 seconds later. That case reached its verdict 27 seconds after the checkbox.

## Admission limits

The [start budget](limits.ts) allows 30 new files in a rolling minute and 500 in a rolling 24 hours, including robot receipts, across all instances using the same database. Local runs against the same Neon database also count. Starts above the cap receive HTTP 429 and a Retry-After header. Existing cases can continue, and each case accepts up to 100 slips. These caps limit workflow creation, not raw HTTP traffic. No visitor IPs are stored.

Run `node --env-file=.env.local tests/limits.mjs` to exercise both limits, duplicates and expiration in a temporary table. No schema change is required.
