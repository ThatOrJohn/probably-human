import { cloudClerk, configured, draft } from "./cloudflare";
import { inspections, inspectEvent, dossierEvent } from "./inspections";
import { required, complete } from "./dossier";
import { faithful, write } from "./clerk";
import { findings } from "../app/case";
import { experiment, NonRetriableError, RetryAfterError } from "inngest";
import { office } from "./client";
import { append, change, purge } from "./store";
import { observe, WeatherError } from "./weather";

const failOnce =
  process.env.OFFICE_FAIL_ONCE === "1" && process.env.INNGEST_DEV === "1";

const weather = office.createFunction(
  {
    id: "weather",
    throttle: { limit: 1, period: "2s", burst: 1 },
    retries: 1,
    triggers: [],
  },
  async ({ step, attempt }) => {
    return step.run("observe", async () => {
      const timing = { started: Date.now(), attempt: attempt + 1 };
      try {
        const conditions = await observe();
        return {
          ...timing,
          conditions,
          durationMs: Date.now() - timing.started,
        };
      } catch (error) {
        // Retry once, soon: the default backoff (about 30 s) outlasts the
        // 20 s invoke timeout, so the caller would never see this fallback.
        if (!attempt)
          throw new RetryAfterError("Weather office unreachable", 2000, {
            cause: error,
          });
        return {
          ...timing,
          durationMs: Date.now() - timing.started,
          conditions: {
            source: "Unavailable" as const,
            ...(error instanceof WeatherError
              ? { httpStatus: error.status, failure: error.message }
              : {
                  failure:
                    error instanceof Error && error.name === "TimeoutError"
                      ? "Request timed out"
                      : "Network failure",
                }),
          },
        };
      }
    });
  },
);
const verify = office.createFunction(
  {
    id: "verify",
    onFailure: async ({ event }) => {
      const id = event.data.event.data.caseId;
      await change(id, null, (row) => {
        if (
          ["opening", "question", "review", "countdown"].includes(
            row.file.phase,
          )
        )
          append(row, "Office interrupted", { phase: "expired", deadline: 0 });
      });
    },
    triggers: [{ event: "office/started" }],
    cancelOn: [{ event: "office/withdrawn", match: "data.caseId" }],
    concurrency: { limit: 1, key: "event.data.caseId" },
  },
  async ({ event, step, group, attempt }) => {
    const id: string = event.data.caseId;
    const entry = await step.run(
      "intake",
      async () => (await change(id, null))?.file,
    );
    if (!entry) return;
    if (entry.phase === "robot")
      throw new NonRetriableError("Honest robot receipt issued");
    if (entry.phase !== "opening") return;
    const reading = !entry.useSample
      ? await step
          .invoke("weather-desk", {
            function: weather,
            data: {},
            timeout: "20s",
          })
          .catch(() => ({
            conditions: {
              source: "Unavailable" as const,
              failure: "Weather function did not return a reading",
            },
            started: undefined,
            durationMs: undefined,
            attempt: undefined,
          }))
      : undefined;
    const {
      started,
      attempt: weatherAttempt,
      conditions,
      durationMs,
    } = reading ?? {};
    await step.sleep("confiscate", "3s");
    await step.run("issue-question", async () => {
      await change(id, null, (row) => {
        if (row.file.phase !== "opening") return;
        const temp =
          conditions && "temp" in conditions ? conditions.temp : undefined;
        const sample = conditions
          ? temp != null && temp >= 95
            ? "heat"
            : temp != null && temp <= 32
              ? "cold"
              : "mild"
          : entry.sample;
        append(
          row,
          conditions?.source ?? "Weather sample filed",
          {
            sample,
            conditions,
            phase: "question",
          },
          started
            ? {
                primitive: "Invoke · Throttle",
                at: started,
                durationMs,
                attempt: weatherAttempt,
                outcome:
                  conditions?.source === "Unavailable" ? "Fallback" : "Done",
              }
            : { primitive: "Durable step", attempt: attempt + 1 },
        );
      });
    });
    // Reconcile from storage every ten seconds, even if event registration raced an answer.
    const windows = 30;
    for (let n = 0; n < windows; n++) {
      const received = await step.waitForEvent("receive-answer-" + n, {
        event: "office/answered",
        match: "data.caseId",
        timeout: "10s",
      });
      const review = await step.run("check-evidence-" + n, async () => {
        // Day 1 proof: fail this later step once. The retry must reuse the
        // memoized weather and question. Only honoured by the dev server.
        if (failOnce && n === 0 && attempt === 0)
          throw Error("Fail-once drill: clerk dropped the file");
        const row = await change(id, null, (r) => {
          if (
            r.file.phase === "review" &&
            !r.file.log.some((e) => e.primitive === "Wait for event")
          )
            append(
              r,
              received ? "Matched answer" : "Recovered stored answer",
              {},
              { primitive: "Wait for event", attempt: attempt + 1 },
            );
          if (r.file.phase === "question" && n === windows - 1)
            append(r, "Answer window closed", { phase: "expired" });
        });
        return row?.file;
      });
      if (review?.phase === "question") continue;
      if (review?.phase !== "review") return;
      await step.sendEvent(
        "dispatch-inspections",
        required.map((desk) => ({
          name: inspectEvent,
          id: id + "-inspect-" + desk,
          data: { caseId: id, desk },
        })),
      );
      // A report can arrive before the wait is registered. PostgreSQL is authoritative.
      await step.waitForEvent("collect-reports", {
        event: dossierEvent,
        match: "data.caseId",
        timeout: "5s",
      });
      await step.sleepUntil("examine", new Date(review.deadline));
      // Reports can land just after the deadline. Wait for the dossier in short windows,
      // rechecking storage after each, instead of throwing into a retry backoff. A missing report
      // still fails the step after the last window, so a broken inspection is retried.
      let evidence: { item: string; verdict: string; count: number } | null =
        null;
      for (let n = 0; n < 4; n++) {
        const last = n === 3;
        const snap = await step.run("snapshot-" + n, async () => {
          const row = await change(id, null);
          if (row?.file.phase !== "review") return null;
          if (!complete(row.reports)) {
            if (last) throw Error("Waiting for missing inspection reports");
            return "missing" as const;
          }
          const file = row.file;
          const { item, verdict } = findings(file);
          return { item, verdict, count: file.count };
        });
        if (snap !== "missing") {
          evidence = snap;
          break;
        }
        await step.waitForEvent("late-reports-" + n, {
          event: dossierEvent,
          match: "data.caseId",
          timeout: "2s",
        });
      }
      if (!evidence) return;
      const model = process.env.OLLAMA_MODEL;
      const { result, variant, experimentRef } = configured()
        ? await group.experiment("certificate-clerks-v2", {
            variants: {
              bureaucrat: () =>
                step.run("bureaucrat", () =>
                  cloudClerk("bureaucrat", evidence),
                ),
              investigator: () =>
                step.run("investigator", () =>
                  cloudClerk("investigator", evidence),
                ),
            },
            select: experiment.weighted({ bureaucrat: 1, investigator: 1 }),
          })
        : await group.experiment(model ? "clerk-prompts" : "template-check", {
            variants: {
              memo: () =>
                step.run("memo", () => write("memo", evidence, model)),
              telegram: () =>
                step.run("telegram", () => write("telegram", evidence, model)),
            },
            select: experiment.weighted({ memo: 1, telegram: 1 }),
          });
      const note = "note" in result ? result.note : null;
      const valid = "text" in result ? faithful(result.text, evidence) : !!note;
      const scored = await step.run("attribute-score", async () => {
        if (result.source === "Fallback") return false;
        try {
          await office.score.experiment({
            experiment: experimentRef,
            name: "evidence-fidelity",
            value: valid,
          });
          return true;
        } catch (err) {
          console.warn("Score unavailable", err);
          return false;
        }
      });
      const stamp = await step.run("close-evidence", async () => {
        const row = await change(id, null, (r) => {
          if (r.file.phase === "review") {
            append(
              r,
              result.source +
                " · " +
                variant +
                " · " +
                (scored
                  ? "score submitted " + Number(valid)
                  : "score unavailable"),
              {},
              {
                primitive: "Experiment",
                attempt: attempt + 1,
                outcome: scored ? "Submitted" : "Unscored",
              },
            );
            if (
              "note" in result &&
              (variant === "bureaucrat" || variant === "investigator")
            ) {
              const caption = note ?? draft(variant, evidence.item);
              if (caption)
                append(r, note ?? "Original draft retained. " + caption, {
                  clerkNote: caption,
                });
            }
            if ("text" in result && result.source === "Ollama")
              append(
                r,
                valid
                  ? result.text
                  : "Inaccurate entry rejected. Template used.",
                {},
              );
            append(
              r,
              r.file.count ? "Impatience recorded" : "Suspiciously patient",
              { phase: "countdown", deadline: Date.now() + 6000 },
            );
          }
        });
        return row?.file.phase === "countdown" ? row.file.deadline : 0;
      });
      if (!stamp) return;
      await step.sleepUntil("stamp-delay", new Date(stamp));
      return step.run("stamp", async () => {
        const row = await change(id, null, (r) => {
          if (r.file.phase === "countdown")
            append(
              r,
              "Checkmark returned",
              { phase: "verified", deadline: 0 },
              { primitive: "Sleep · Stamp", attempt: attempt + 1 },
            );
        });
        return row?.file.phase;
      });
    }
  },
);
const cleanup = office.createFunction(
  { id: "expire", triggers: [{ cron: "0 5 * * *" }] },
  async ({ step }) => step.run("purge", purge),
);
export const functions = [verify, weather, cleanup, ...inspections];
