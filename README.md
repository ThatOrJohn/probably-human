# Probably Human

**Department of Human Verification** · *Innocent until proven automated.*

An unnecessarily thorough investigation into whether you're human, powered by Inngest and institutional distrust.

[**Play the live office**](https://probably-human-gamma.vercel.app/) · [How the AI clerks are evaluated](server/README.md#day-12--certificate-clerks)

The playable prototype supports both local simulations and connected Inngest cases. This is an interactive comedy for the [Inngest × CodeTV build-a-thon](https://www.inngest.com/12-days-of-workflows). The entire apparatus exists to put **one checkmark in one box**. The score is fictional. Never use it for access control.

## Play locally

Tested with Node 24.13.1 and npm 11.8.0. A fresh checkout runs the browser simulation without environment variables, a database or API keys.

```sh
npm install
npm run dev -- --hostname 127.0.0.1 --port 4489
```

Open [the local office](http://127.0.0.1:4489). Check the box for the pigeon test, or choose **Change → Heat** and pick the buckle. Press **Hurry up** seven times, download the certificate, then try the ice cube. Withdraw during the countdown to stop the stamp.

The [form and case log](app/page.tsx) use a [local reducer and sample deck](app/case.ts) with [SVG illustrations](app/art.tsx). In simulation mode, refreshing clears the case. Weather, reviews and verdicts are simulated.

Open the browser console while you play. The [narrator](app/narrator.ts) prints each case record with the workflow primitive behind it, plus staff commentary. It marks simulated records as simulated. Checked locally against a connected case on December 12, 2026.

For real workflows, follow the [connected office setup and smoke test](server/README.md). The [Inngest functions](server/functions.ts) use PostgreSQL, optional current weather and a cancellable stamp delay. The verdict stays fictional. The twelve-day proof checklist below is still in progress.

Run `npm test` for the [case tests](tests/case.test.mjs), `npm run typecheck` for strict TypeScript checks and `npm run build` for a production build.

## The experience

A first-time visitor should be able to play alone, without an account, permissions, sound or instructions. Aim for a verdict in 20–30 seconds excluding time spent deciding. Give them something funny to do within the first few seconds. The most important test is whether they want to try again to see what the department will accuse them of next.

## The first case

1. **Open on a tiny form.** A slightly crooked department seal, an original “I'm not a robot” checkbox and a small “Weather office: Round Rock, TX · Change” control. Clearly label the default as a sample town. Changing town is optional. Beneath the checkbox, a small-print link: “Actually, I am a robot.” It must work before anything is fetched (see Day 2). No landing-page pitch or technical dashboard.
2. **Click the box.** A check appears, then a clerk reaches through a slot and confiscates it. “We'll be the judge of that.” The form unfolds into a cutaway of a busy government office. A case number prints. A weather balloon goes up through the ceiling.
3. **Ask one ridiculous question.** Use current conditions for the selected town. Give the visitor three or four illustrated choices, each with a distinct consequence. No wrong answers. Keep a conspicuous, working **Hurry up** button available while the office works.
4. **Investigate the answer.** Paperwork travels between desks. The chosen object appears as evidence. Every press of Hurry up adds a slip to the clerk's desk. A burst earns one expedited review and a finding of impatience. Doing nothing is “suspiciously patient.”
5. **Allow a change of heart.** During a short, visible countdown, “Withdraw application” stops the stamp. The clerk quietly shreds the paperwork. Offer a fresh attempt.
6. **Return the checkmark.** A huge stamp hits the desk. The office folds back into the original form with its tiny checked box. Leave a personalized, downloadable certificate, **Try again**, and a discreet **Inspect the paperwork** link. It opens an in-app view of the case's real activity records, because Inngest dashboard run pages require a login that visitors and judges don't have. A link to the dashboard run can appear for the owner during the live demo.

### Example playthrough

Illustrative weather and copy for a fixture, not a live reading.

> **Round Rock · 104°F**\
> Select something you'd willingly touch after three hours in a parking lot.
>
> Steering wheel · Metal slide · Black seat belt buckle · Ice cube

The visitor picks the buckle and presses Hurry up seven times. The clerk handles the buckle with barbecue tongs. A second clerk files seven complaints about the first clerk.

> **HUMAN, WITH RESERVATIONS · 94.7%**\
> Applicant selected a sun-baked seat belt buckle.\
> Requested expedited service seven times in four seconds.\
> Pain tolerance remains unexplained.\
> Valid for 24 hours or until suspicious behavior resumes.

The alternate ice-cube answer should visibly change the gag. The clerk opens an evidence bag containing only water. “Exhibit A has ceased to exist.”

### Challenge deck

| Condition | Prompt and example options | Visual consequence |
| --- | --- | --- |
| Heat | What would you touch? Buckle, ice cube, steering wheel | Tongs or dripping evidence bag |
| Rain | Which item will keep you dry? Newspaper, colander, umbrella | Clerk tests it under a little indoor rain cloud |
| Wind | Secure this form. Brick, paper clip, second form | Loose sheets blow between departments |
| Cold | Defrost the windshield. Library card, mitten, hot breath | Tiny clerk scrapes a frosted window |
| Mild or unavailable | Select every square containing a pigeon. The pigeon moves once. | It steals the checkmark and gets sworn in as a witness |

Start with cold and pigeon, the branches live December weather will actually produce, plus heat as a labeled sample case for the demo. Give the pigeon a stationary, keyboard-friendly equivalent. For live conditions use a documented precedence and thresholds, e.g. precipitation first, then heat ≥95°F, cold ≤32°F, wind ≥20 mph, otherwise mild. Offer labeled sample cases so a judge can always try another branch. Never present simulated weather as live.

## Visual direction

The office is a 1930s rubber-hose cartoon, cut away from the side like a doll's house: black-and-white film with grain and boiling lines, and stamp red as the only colour. The form travels by pneumatic tube between floors. Each floor is a stage of the real workflow:

- **Roof** — the weather desk. The balloon goes up while the weather is fetched.
- **Floor 2** — the four inspectors (Exhibits, Meteorology, Patience, Stapling) and Gary from HR. Hurry slips pile up at Patience and Gary yells when you are expedited.
- **Floor 1** — reception takes your checkmark through the slot, the filing clerk holds one sheet per filed report, and a sweeper clears hurry slips. Hurry up escalates: from the fifth slip a second clerk in a bowler files one complaint per slip about the sweeper, from the tenth the pile starts burying the sweeper, and from the eighteenth only his broom waves above it. The verdict, Gary and the narrator escalate at the same counts.
- **Basement** — the stamp lowers through the countdown and lands on your certificate. The shredder takes withdrawals.

Whoever the workflow is waiting on works frantically under a spotlight, and the rest of the office goes dark and goofs off: dozing, reading the paper behind a raised newspaper, sipping coffee, whistling, playing with a yo-yo or throwing paper planes. An inspector joins in as soon as their report is filed. On a verdict the lights come up and the whole office cheers.

A label on each station names it and says what it is doing right now. A working label has a red frame and names the Inngest feature behind the work, a filed report gets a check mark, and a station on break says what the staff are doing instead. A "Now" line under the picture says the same in one sentence. Labels and the caption are HTML over the canvas, so the text stays crisp at any size.

On desktop the picture sits at the top beside the form and keeps a fixed size and position. The form tightens after the verdict to fit a laptop screen, and scrolls in its own panel if it still does not fit. On phones the camera follows the active floor instead of shrinking the whole building. The form is printed in the office's inks: cream stock, black outlines with hard shadows, greys, and red only for the checkmark, the verdict and the main button. Its exhibit drawings use the same inks. The downloadable certificate ([app/certificate.tsx](app/certificate.tsx)) is a self-contained SVG in those inks: an engraved border, your exhibit in an evidence frame, the verdict, Gary's signature and footprint, one stapled slip per Hurry press (up to 14), and a worn red stamp impression with the stamp bouncing off. It is drawn from the case alone, so the same case always downloads the same picture. Checked locally on December 12, 2026: the file parses as SVG and renders as an image outside the page, where it falls back to system fonts. Reduced motion holds each pose: one drawing per change of state, no line boil.

The scene is drawn in code on a canvas ([app/office/scene.ts](app/office/scene.ts), mounted by [app/office/stage.tsx](app/office/stage.tsx)) with a rubber-hose kit vendored from [Anidoodle](https://github.com/alexgreensh/anidoodle) under Apache-2.0. See [app/office/vendor/NOTICE](app/office/vendor/NOTICE); modified files say so in their headers. The same `scene()` is pure, so a given case state always draws the same picture. Checked locally in connected and simulated modes, at desktop and phone widths, on December 12, 2026. Reduced motion is not yet checked in a browser.

- Give each station idle, working, retry and done poses. Let the clerk fidget during waits. A real completion event moves the paper onward. A retry uncrumples the same sheet.
- Keep controls, verdict and status in semantic HTML. Support keyboard, touch, reduced motion and muted playback. Make the joke legible without color or audio.
- Reveal the technical explanation on demand. The default view is the cartoon. The inspector pairs human-readable action, primitive, timestamp, attempt and outcome. Label simulated runs clearly.

## Proposed implementation

Use Next.js App Router, TypeScript, React, Inngest, a small Postgres database and Vercel. These are starting choices. Keep one repo, one app and a server-only integration layer. Use npm and commit the lockfile. Avoid extra infrastructure until the playable loop needs it.

- **Case state** — Store an opaque case ID, owner session, phase, town, weather snapshot and source, challenge ID, validated answer ID, hurry count, verdict, expiry and version. Append ordered public activity records with stable deduplication keys. Keep internal traces and secrets private.
- **Browser** — Start with a fixture adapter and a typed scene reducer. Swap in short polling for new records by sequence number while a case is active. Stop at terminal states. Refresh restores the current scene without replaying submissions. Consider Inngest Realtime only if polling hurts the animation.
- **Commands** — Start, answer, hurry and withdraw through server routes. Validate ownership and legal transitions. Use idempotent writes and stable event IDs. Persist choices before signaling the workflow. Reconcile early answers and early batch completion from stored state so a missed event cannot strand a case.
- **Lifecycle** — Opening → awaiting answer → inspecting → stamp countdown → verified. Withdrawn, expired and robot-declared are terminal alternatives. Use conditional writes so cancellation and final stamping cannot both win. Give waits bounded timeouts and provide a restart.
- **Weather** — Use [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api) for town selection and [current conditions](https://open-meteo.com/en/docs) for temperature, precipitation, wind speed and weather code. Request Fahrenheit and mph explicitly. Cache by town, set timeouts, credit Open-Meteo and check [usage terms](https://open-meteo.com/en/terms) before launch. On outage, issue the indoor pigeon test.
- **Personalization** — Derive findings from real in-app choices and button counts. Seed cosmetic variation by case ID so retries reproduce the certificate. No GPS, IP lookup, device fingerprinting or raw pointer trails. Send only structured evidence to the writer. Expire app records after 24 hours. Export the certificate locally with an option to omit town.
- **Environment** — Connected office settings include `DATABASE_URL`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `INNGEST_DEV=1` for the local dev server, and the optional Workers AI pair `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Fixture mode needs none of them. Keep `.env.example` in sync.
- **Guardrails** — Cap submissions and provider spend, keep keys server-side, and ship a deterministic copy fallback. Label fallback runs honestly. Add a local fixture mode that needs no paid services.

## Twelve primitives, one verification

Use cooperating Inngest functions. The table is a proposed proof plan. Check each row against the [course repo](https://github.com/inngest/12-days-of-workflows) and add a source link plus reproducible evidence when implemented.

| Day | Primitive | Actual workflow behavior | How to prove it |
| --- | --- | --- | --- |
| 1 | Durable steps | Checkpoint the weather and challenge before sending evidence to review. | Fail one later step once. The clerk retries without changing the question or refetching weather. |
| 2 | Fail fast | Offer “Actually, I am a robot.” Record an honest-robot receipt and stop human processing with a non-retriable error. | One attempt, no weather request, no stuck UI. |
| 3 | Invoke | Invoke the weather desk with its own retry budget. | Inspect the child run and exercise its outage fallback. |
| 4 | Wait for event | Wait for the answer correlated to this case. | Answer in one of two tabs. Only that case proceeds. |
| 5 | Sleep and cancel | Sleep before stamping. Cancel the pending run on a matching withdrawal. | Withdraw mid-countdown. No certificate appears later. |
| 6 | Concurrency keys | Allow one inspection at a time per case, with different cases progressing independently. | Compare overlapping cases and serialized inspections within each. |
| 7 | Throttling | Limit starts of outbound weather jobs across towns. | Run a bounded cache-miss burst and inspect start times. |
| 8 | Debounce | Collapse a burst of Hurry up events by case into one escalation after a quiet interval. Keep the raw count. | Seven presses, seven slips, one escalation. |
| 9 | Fan-out | Dispatch separate evidence checks for answer, weather context, patience and paperwork. | One case produces four independently traceable jobs. |
| 10 | Priority | Give a debounced expedited review higher priority than ordinary pending jobs at the same inspection desk. | Queue work behind a busy desk and show actual start order. No preemption assumed. |
| 11 | Batching | Batch inspection reports by case into a single dossier write on size or timeout. | Show batch size and confirm no cross-case mixing. Reconcile partial batches by unique report ID. |
| 12 | Agent Evals | Compare two AI clerk prompts on real cases. Score fidelity to answer, count and verdict plus length. | Show assigned variant and attributed score. Test both variants and a deliberately inaccurate sample. |

**Integration risks to test early**

- Keep the [batch writer](https://www.inngest.com/docs/durable-execution/flow-control/batching) separate from priority, cancellation and debounce. Define four required report IDs. Treat an expedited review as supplemental. Never wait for a fifth report that might never exist.
- Freeze the hurry count when the evidence window closes. Use that snapshot in the certificate even if the inspection ran earlier. Disable further presses at cutoff and ignore stale escalation events.
- Keep verdict and score deterministic. AI writes a short finding from supplied facts. Validate it before display. Use [Inngest Experiments](https://www.inngest.com/docs/agent-evals/experiments) with the TypeScript SDK v4.8.0 or newer. Credit the selected variant via its experiment reference. Verify scoring in the dashboard early. A mock or static fallback does not prove Day 12.
- Provide a bounded demo case with a temporarily busy desk for priority and retry demonstrations. Keep arbitrary failure injection and load testing out of the public UI.

## Build order

1. **Playable slice** — Scaffold in place. Build the checkbox reveal, one clerk, cold and pigeon fixtures, a labeled heat sample case, answer-specific gags, Hurry up, withdrawal, certificate and replay. Run at mobile and desktop widths. Stop adding art until a second playthrough feels different.
2. **Real spine** — Connect one end-to-end Inngest case, persistent status, weather, answer wait, cancellation and final stamp. Test a real experiment and score before investing in more scenes.
3. **Working office** — Add the inspection queue, fan-out, batching, escalation, remaining controls and inspector. Verify the twelve rows with local runs and deployed traces.
4. **Polish** — Expand the deck, refine animation timing, add certificate export and accessible alternatives. Test slow weather, duplicate clicks, abandoned tabs, two simultaneous cases, replay after refresh and missing AI credentials.
5. **Ship** — Replace planning language with a short public introduction, screenshot, live link, setup guide and linked primitive walkthrough. Preserve the plan in docs if useful.

## Submission and live demo

[Official challenge and entry form](https://www.inngest.com/12-days-of-workflows) · Lessons December 7–18, 2026 · **Submit by December 23** (target December 22) · CodeTV finale December 29 at noon Central.

The brief calls for one silly, kind, extravagantly overengineered task using all twelve primitives. Judges need a working public deployment and public GitHub repository. The daily raffle is separate.

- [ ] Test the public deployment and repository signed out. Check a fresh mobile session and a keyboard-only run.
- [ ] Verify all twelve primitives, including a real experiment score. Link code and sanitized evidence from the README.
- [ ] Rehearse a short demo. Open the labeled heat sample case (live December weather won't reach 95°F), pick the buckle, mash Hurry up, show the resulting accusation, then expand the paperwork to reveal the real workflow. Replay with the ice cube.
- [ ] Prepare the URLs, entrant details, pitch and twelve-primitive confirmation for the form.

**Draft pitch** — Checking one box summons a weather bureau, a panel of inspectors and an AI clerk. Demand faster service and the Department of Human Verification will enter your impatience into evidence.
