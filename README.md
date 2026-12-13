# Probably Human

**Department of Human Verification** · *Innocent until proven automated.*

Checking one box summons a weather bureau, four inspectors and an AI clerk. Demand faster service and the department will enter your impatience into evidence.

[**Play the live office**](https://probably-human-gamma.vercel.app/) · [Mission Control](#under-the-hood) · [Run locally](#run-locally) · [Explore all twelve Inngest primitives](#twelve-primitives-one-verification)

![The cartoon office waits for a pigeon identification while a clerk sweeps up four Hurry up slips in a simulated case.](evidence/office.jpg)

Built for the [Inngest × CodeTV build-a-thon](https://www.inngest.com/12-days-of-workflows). The verdict is fictional. Never use it for access control.

## Try this

1. Check **I’m not a robot** and answer the question. If the pigeon moves, follow it.
2. Press **Hurry up** seven times in quick succession. Watch the sweeper and see what Gary from Management has to say.
3. Switch to **Under the Hood**. In Mission Control, watch the Inngest workflow progress in real time. Select **Slips → Reviews** to see seven hurry slips trigger one management review.
4. Switch back to **Department** and download your certificate, then open **Inspect the paperwork**. Look for seven hurry slips and a single escalation.
5. Choose **Try again** and **Withdraw application** during the stamp countdown. Watch the basement.

For a shorter investigation, start with **Actually, I am a robot.**

## Under the Hood

![Mission Control shows two of four inspections complete and seven hurry slips in the event stream during a simulated case.](evidence/mission-control.jpg)

Switch from **Department** to **Under the Hood** at any point. Mission Control follows the same case. Select a workflow node or the slips counter to filter the stream, then expand an event for its timestamp and available timing, attempt and outcome details. Back-to-back hurry slips collapse into one row, and the **Hurry** node shows them feeding the dossier as one priority review. After a case closes, use **Replay** or drag the slider to inspect the timeline without running the workflow again. Replay runs at 1×, 2× or 4×, and **Next** jumps to the following event. When the office runs locally against the Inngest dev server, the header links to the local runs list.

Select **Weather** to inspect the Open-Meteo request settings and see how the reading selected the challenge. Connected cases show the recorded status, final attempt duration and conditions when available. A sample skips the request. Inspection starts appear when the batch writer files the reports. The map infers progress between records, and dispatch-to-start includes delivery time. In **Simulation**, the header shows a **Simulated** badge. Illustrative inspections, batching and clerk activity are added to the dashboard only. Each one is tagged **Illustrative** and shows no timing.

## How it works

The [Next.js app](app/page.tsx) turns a case into a cartoon. The [canvas scene](app/office/scene.ts) lights up the desks handling your paperwork. The labels identify the Inngest primitive at work, and the [console narrator](app/narrator.ts) comments on each record.

In the connected office, the [case endpoint](app/api/cases/route.ts) saves each command in PostgreSQL before sending an event to Inngest. The [browser](app/use-office.ts) polls for updates and can resume the case after a refresh in the same tab.

The [weather desk](server/weather.ts) checks Open-Meteo for Pueblo, Colorado, without asking for your location. Heat gets you a sun-baked parking lot, cold gets you a frosted windshield, and mild weather or an outage gets you a pigeon.

Once you answer, the [workflow](server/functions.ts) sends your case to [four inspectors](server/inspections.ts). A burst of **Hurry up** presses triggers one expedited review, but every press stays on file. The AI clerk writes a finding from the evidence. The application determines the score and verdict, then gives you a few seconds to withdraw before the stamp lands.

## Twelve primitives, one verification

Each row connects a [course exercise](https://github.com/inngest/12-days-of-workflows) to the code and a reproducible check. Days 1–11 were verified locally with the Inngest Dev Server on December 12, 2026. Day 12 was scored in Inngest Cloud using production cases.

| Day | Primitive | Workflow behavior | Code | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Durable steps | Checkpoint the weather and question before review. | [`check-evidence`](server/functions.ts#L124) | [Retry drill](server/README.md#day-1--durable-retry-drill): the step after the answer wait fails once and passes on attempt 2. The weather desk and question ran once each. |
| 2 | Fail fast | “Actually, I am a robot” saves a receipt, then stops with a non-retriable error. | [`NonRetriableError`](server/functions.ts#L67) | [Reproduce a run](server/README.md#reproduce-a-run): the run failed on its only attempt, right after intake, with no weather run. |
| 3 | Invoke | Invoke the weather desk as its own function, with its own quick retry and a 20 s timeout. | [`step.invoke`](server/functions.ts#L71) | [Reproduce a run](server/README.md#reproduce-a-run): a child `weather` run fetched Open-Meteo. [Outage drill](server/README.md#day-3--weather-outage-drill): with the host broken, the child retried and returned the indoor fallback in 1.9 s. |
| 4 | Wait for event | Wait for the answer that matches this case. | [`waitForEvent`](server/functions.ts#L119) | [Two-case drill](server/README.md#days-4-and-5--matched-answers-and-cancelled-stamps): only the answered case moved on. |
| 5 | Sleep and cancel | Sleep before stamping. A matching withdrawal cancels the run. | [`cancelOn`](server/functions.ts#L56), [`sleepUntil`](server/functions.ts#L278) | [Two-case drill](server/README.md#days-4-and-5--matched-answers-and-cancelled-stamps): the withdrawn run ended `CANCELLED` with no stamp step. |
| 6 | Concurrency keys | One inspection at a time per case. Different cases progress independently. | [`concurrency`](server/inspections.ts#L50) | [Inspection checks](server/README.md#inspection-checks) |
| 7 | Throttling | Limit how often weather jobs start, across all cases. | [`throttle`](server/functions.ts#L17) | [Inspection checks](server/README.md#inspection-checks): measured start times. |
| 8 | Debounce | Collapse a burst of Hurry up presses into one escalation. Keep the raw count. | [`debounce`](server/inspections.ts#L16) | [Inspection checks](server/README.md#inspection-checks): seven presses, seven slips, one escalation. |
| 9 | Fan-out | One step sends four evidence-check events. Each starts its own inspection run. | [`dispatch-inspections`](server/functions.ts#L148) | [Inspection checks](server/README.md#inspection-checks) |
| 10 | Priority | An expedited review jumps ahead of ordinary jobs queued at the same desk. | [`priority`](server/inspections.ts#L51) | [Inspection checks](server/README.md#inspection-checks): actual start order. |
| 11 | Batching | Batch each case's inspection reports into one dossier write, by size or timeout. | [`batchEvents`](server/inspections.ts#L150) | [Inspection checks](server/README.md#inspection-checks): batches of 3 + 1 and 4, no cross-case mixing. |
| 12 | Agent Evals | Two AI clerk voices on real cases, scored for evidence fidelity. | [`group.experiment`](server/functions.ts#L193), [`score.experiment`](server/functions.ts#L220) | [Certificate clerks](server/README.md#day-12--certificate-clerks): 7 hosted runs. Investigator 1.0, bureaucrat 0.5 ([screenshot](evidence/certificate-clerks-v2.png)). |

## Run locally

The default [browser simulation](app/case.ts) needs no database, API keys or environment variables. Tested with Node 24.13.1 and npm 11.8.0.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 4489
```

Open the [local office](http://127.0.0.1:4489). Before checking the box, choose **Change → Heat** to get the 104°F parking lot. Pick **Seat belt buckle**, then replay with **Ice cube** and compare the evidence. Refreshing clears a simulated case.

To run real workflows locally, follow the [connected office setup](server/README.md).

Run `npm test` for the [case tests](tests/case.test.mjs), `npm run typecheck` for strict TypeScript checks and `npm run build` for a production build.

## Further reading

- [Reproduce a connected run](server/README.md#reproduce-a-run) and [check the inspection queue](server/README.md#inspection-checks).
- [See how the two AI clerks are evaluated](server/README.md#day-12--certificate-clerks).
- Explore the [SVG certificate](app/certificate.tsx) and [office animation](app/office/stage.tsx). The animation uses the rubber-hose kit from [Anidoodle](https://github.com/alexgreensh/anidoodle) under [Apache 2.0](app/office/vendor/LICENSE). See the [attribution notice](app/office/vendor/NOTICE).
