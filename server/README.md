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

Wait until the app appears on the dev server's Apps page before sending a case. Events sent before the app has registered are dropped, so no run starts.

Open [the office](http://127.0.0.1:4489) and [local Inngest runs](http://127.0.0.1:8288/runs). Checking the box requests weather for Pueblo, Colorado. The office never requests the visitor’s location. The [weather desk](weather.ts) requests [Open-Meteo current conditions](https://open-meteo.com/en/docs) with a ten-minute cache. At 95°F or above the desk issues heat, at 32°F or below cold, otherwise pigeon. An unavailable reading issues the indoor pigeon test. Wind and rain are recorded for future challenges.

## Reproduce a run

Run `node tests/office.mjs` while both services are up. The [smoke test](../tests/office.mjs) submits an honest robot, a heat sample and a current-weather case. Check the printed weather source. An outage can still complete the test with the fallback.

- In the [workflow](functions.ts), the honest robot ends with a deliberate non-retriable error. Its receipt is already saved. There should be no weather invocation for that run. Observed on December 12, 2026: the `verify` run failed on its only attempt, right after `intake`, with no `weather` run. The failure handler left the case's phase as robot.
- Compare the heat and current-weather runs. Look for the invoked weather function, the question checkpoint, matching answer waits, review sleep and final stamp delay. The heat case is withdrawn during the delay. Its record must still be withdrawn after the other case is verified. Observed on December 12, 2026: the current-weather case invoked a child `weather` run that fetched Open-Meteo, and the parent continued with that result.
- The [case endpoint](../app/api/cases/route.ts) checks a per-tab secret and saves commands before publishing events. The test replays one hurry command and checks that only one slip is recorded. Refresh a browser tab during review to check restoration. The case expires after 24 hours and daily cleanup at 05:00 UTC removes expired records.

## Day 1 · Durable retry drill

Start Next.js with `OFFICE_FAIL_ONCE=1`. The switch only works with `INNGEST_DEV=1`, so it can't fire in production. With it on, the [workflow](functions.ts) throws once in `check-evidence-0`, the first step after the answer wait. Then run `node tests/retry.mjs`. The [drill](../tests/retry.mjs) files a current-weather case, answers it and checks that the answer was matched on attempt 2 with the same weather reading, challenge and question entry. It then waits for the verdict. Leave the switch off for every other test, because it slows down every case.

Observed locally on December 12, 2026, against a freshly started dev server. The `verify` trace showed `check-evidence-0` failing on attempt 0 and completing on attempt 1. `weather-desk` and `issue-question` each ran once, and the dev server listed exactly one `weather` run. The case reached a verdict with its Open-Meteo reading unchanged.

## Day 3 · Weather outage drill

With both servers running, change the Open-Meteo host in [weather.ts](weather.ts) to a domain that does not resolve. Check the box with live weather, or run a current-weather case from any test. Put the host back afterwards.

The invoked [weather desk](functions.ts) retries once. It throws a `RetryAfterError` so the second attempt comes after two seconds. Inngest's default backoff, about 30 seconds, would outlast the 20-second invoke timeout. The second attempt returns `Unavailable`, and the case gets the indoor pigeon test. If the child run cannot answer at all, the parent's timeout fallback issues the same test.

Observed locally on December 12, 2026. Before the retry delay, the child's second attempt came 30 seconds after the first. The parent's invoke timed out at 20 seconds and used its own fallback, so the visitor waited 20 seconds and the question entry lost its invoke label. With the retry delay, the child run failed on attempt 1 and returned the fallback on attempt 2. The parent's `weather-desk` step completed in 1.9 seconds. The paperwork recorded "Invoke · Throttle", attempt 2, outcome Fallback, and the case reached a verdict.

## Days 4 and 5 · Matched answers and cancelled stamps

With both servers running and `OFFICE_FAIL_ONCE` unset, run `node tests/correlation.mjs`. The [drill](../tests/correlation.mjs) opens two cold sample cases that wait for answers at the same time.

- **Day 4.** It answers only the first case. That case records "Matched answer", meaning the `office/answered` event matched its `data.caseId` wait. The second case is still at the question three seconds later, then gets its own match once answered.
- **Day 5.** It withdraws the first case during the stamp countdown. The drill reads both `verify` runs from the dev server. The withdrawn run must be `CANCELLED` by `cancelOn` and have no `stamp` step. The other run must be `COMPLETED` with a `stamp` step. A cancelled status shows that Inngest stopped the sleeping run. The stamp step's stored-phase check is only a backstop.

Observed locally on December 12, 2026. The answered case matched while the other stayed at the question. The withdrawn run ended `CANCELLED` after `stamp-delay`, and the verified run ended `COMPLETED` with `stamp`.

## Day 12 · Certificate clerks

Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the server environment using a [Workers AI token](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Restart Next.js. Run `node --env-file=.env.local tests/cloudflare.mjs` for two live requests with fictional evidence. Add `--all` to compare both voices across all seven exhibits (14 requests). Run `npm test` for offline checks including invalid output and provider timeouts.

The [workflow](functions.ts) assigns either a bureaucrat or an investigator with equal probability in `certificate-clerks-v2`. The [clerk](cloudflare.ts) sends the exhibit name, slip count, fictional verdict and a short setup to Workers AI. Each voice has its own handwritten punchline. The model revises the setup and must keep a key word so the punchline still fits. The selected step requests at most 100 output tokens with a six-second timeout. Budget for one request per completed review under normal operation. The admission cap applies to cases, so monitor provider usage separately for retries or shared accounts.

Open **Inspect the paperwork** after a verdict to see the variant and score submission. The binary `evidence-fidelity` score checks exact structured facts and the required word, length and format. It does not grade humor. A failed check scores zero and keeps the handwritten draft. A provider outage skips scoring. A valid note appears on both the page and the downloaded SVG. Compare scores by variant in Inngest Cloud using the experiment name above.

Without Workers AI credentials, set `OLLAMA_MODEL` to use a local model on port 11434 or leave it unset for the separate template-check SDK demonstration.

Keep the development server private. Production uses Inngest Cloud with Workers AI. A durable relay for abandoned requests remains open. The current handoff retries on the next client request. Restarting the in-memory Inngest dev server loses pending runs.

## Local verification on December 12, 2026

Tested with Node 24.13.1, PostgreSQL 14.18, Inngest SDK 4.27.0 and Dev Server 1.53.0. The integration test reached both verified and withdrawn states with Open-Meteo available. A 375px Chromium run restored seven hurry slips after refresh. With Ollama running and `OLLAMA_MODEL=qwen2.5:0.5b`, run `node --env-file=.env.local tests/model.mjs` to check both prompts against the same evidence. Both returned the expected pigeon, count and verdict in the structured output test. Run `npm test` to check rejection of inaccurate entries.

The local dashboard shows workflow traces. Its [Experiments](http://127.0.0.1:8288/ai/experiments) and [Scores](http://127.0.0.1:8288/ai/scores) pages say that results require Inngest Cloud. Local score submission alone does not verify hosted attribution.

Hosted attribution, observed on December 12, 2026 in the Inngest Cloud Experiments view for `certificate-clerks-v2` (owner login), from production cases. There were 7 runs: investigator 3 and bureaucrat 4. The mean `evidence-fidelity` was 1 for investigator and 0.5 for bureaucrat, and the dashboard recommended investigator. The bureaucrat score shows that failed fidelity checks were scored 0 rather than skipped.

![Inngest Cloud Experiments view for certificate-clerks-v2: 7 runs, investigator 3 and bureaucrat 4; evidence-fidelity 100 for investigator and 50 for bureaucrat; investigator recommended](../evidence/certificate-clerks-v2.png)

A judge without a login can see each case's variant and score submission under **Inspect the paperwork**.

## Inspection checks

Run the following from the repository root with the local servers running. Each linked day is the corresponding [course](https://github.com/inngest/12-days-of-workflows) exercise. The results below were observed locally on December 12, 2026.

| Day | Implementation and reproduction | Observation |
| --- | --- | --- |
| [6](https://github.com/inngest/12-days-of-workflows/tree/main/days/06-one-user-per-lane) | [Inspection worker](inspections.ts) uses case ID as its concurrency key. Run `node tests/office.mjs` and compare the inspect runs for the two cases. | Both files progressed independently. Inngest limits active inspection steps to one per case. |
| [7](https://github.com/inngest/12-days-of-workflows/tree/main/days/07-respect-rate-limits) | [Weather desk](functions.ts) permits one new start per two seconds plus one burst slot. Run `node tests/weather.mjs` for four cases at the same office. | Worker starts at 0, 442, 2092 and 4037 ms. These are job starts, including possible cache hits. |
| [8](https://github.com/inngest/12-days-of-workflows/tree/main/days/08-wait-for-quiet) | [Expedite](inspections.ts) waits two quiet seconds, bounded by six seconds. Run `node tests/office.mjs`. | Seven distinct slips and a duplicate request produced seven recorded presses and one priority review. |
| [9](https://github.com/inngest/12-days-of-workflows/tree/main/days/09-send-to-everyone) | [Dispatch](functions.ts) sends four individually identified jobs. Inspect the paperwork after the same test. | Answer, weather, paperwork and patience each reported once per case. |
| [10](https://github.com/inngest/12-days-of-workflows/tree/main/days/10-paid-users-first) | Run `node --env-file=.env.local tests/priority.mjs`. It locks only its temporary case while jobs queue on the [same worker](inspections.ts). | Answer started first. Expedite overtook patience, weather and paperwork. Ordinary job order can vary. |
| [11](https://github.com/inngest/12-days-of-workflows/tree/main/days/11-batch-the-boring-stuff) | [Batch writer](inspections.ts) groups by case, up to four reports or two seconds. Run `node tests/office.mjs` and `npm test`. | One run filed 3 + 1 reports and the other filed 4 together. Duplicate and cross-case reports cannot satisfy the [completion check](dossier.ts). |

The supplemental priority review does not count toward the four required reports. The final assessment reads the frozen slip count after the evidence deadline.

A report can land just after the evidence deadline. Inspections run one at a time per case, and an expedited review takes the slot first. The [workflow](functions.ts) then waits for the dossier event in two-second windows, rechecking storage after each, and fails the step into Inngest's retry only after about eight seconds. Before this change the snapshot failed at once. On December 12, 2026, a production case with four hurry slips filed its last report 0.7 seconds late and then sat for 32 seconds in retry backoff. After the change, a production case with four hurry slips filed its last report 4.4 seconds late, and the workflow continued 0.5 seconds later. That case reached its verdict 27 seconds after the checkbox.

## Admission limits

The [start budget](limits.ts) allows 30 new files in a rolling minute and 500 in a rolling 24 hours, including robot receipts, across all instances using the same database. Local runs against the same Neon database also count. Starts above the cap receive HTTP 429 and a Retry-After header. Existing cases can continue, and each case accepts up to 100 slips. These caps limit workflow creation, not raw HTTP traffic. No visitor IPs are stored.

Run `node --env-file=.env.local tests/limits.mjs` to exercise both limits, duplicates and expiration in a temporary table. No schema change is required.
