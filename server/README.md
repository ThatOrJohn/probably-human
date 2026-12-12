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
- The [clerk](clerk.ts) uses an [Inngest experiment](https://www.inngest.com/docs/agent-evals/experiments) and submits a binary fidelity score with the selected experiment reference. Without a model, the separate template-check experiment only exercises the SDK. For AI runs set `OLLAMA_MODEL` to an installed local model, start Ollama on port 11434 and restart Next.js. Inspect the paperwork for the variant and submission result. Provider failures use a template and skip scoring. Inspect the Inngest dashboard separately to verify attribution.

This is a local prototype. Do not expose the development server publicly. Before deploying, configure hosted credentials, rate limits, provider budgets and a durable event relay for abandoned requests. The current handoff retries on the next client request. Restarting the in-memory Inngest dev server loses pending runs.

## Local verification on December 12, 2026

Tested with Node 24.13.1, PostgreSQL 14.18, Inngest SDK 4.27.0 and Dev Server 1.53.0. The integration test reached both verified and withdrawn states with Open-Meteo available. A 375px Chromium run restored seven hurry slips after refresh. With Ollama running and `OLLAMA_MODEL=qwen2.5:0.5b`, run `node --env-file=.env.local tests/model.mjs` to check both prompts against the same evidence. Both returned the expected pigeon, count and verdict in the structured output test. Run `npm test` to check rejection of inaccurate entries.

The local dashboard shows workflow traces. Its [Experiments](http://127.0.0.1:8288/ai/experiments) and [Scores](http://127.0.0.1:8288/ai/scores) pages say that results require Inngest Cloud. Local score submission alone does not verify hosted attribution.
