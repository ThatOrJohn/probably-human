import { NonRetriableError } from "inngest";
import { samples } from "../app/case";
import { office } from "./client";
import { append, change } from "./store";
import { mergeReports, required, type Report, type Desk } from "./dossier";

export const inspectEvent = "office/inspect";
export const dossierEvent = "office/dossier";
const reportEvent = "office/report";
const caseKey = "event.data.caseId";

const escalation = office.createFunction(
  {
    id: "expedite",
    triggers: [{ event: "office/hurry" }],
    debounce: { key: caseKey, period: "2s", timeout: "6s" },
  },
  async ({ event, step }) => {
    const { caseId, sequence } = event.data;
    const eligible = await step.run("check-slips", async () => {
      const row = await change(caseId, null);
      if (
        !row ||
        row.reports?.expedite ||
        !Number.isInteger(sequence) ||
        sequence < 1 ||
        row.file.count < sequence
      )
        return false;
      const { phase, deadline } = row.file;
      return (
        phase === "opening" ||
        phase === "question" ||
        (phase === "review" && Date.now() < deadline)
      );
    });
    if (eligible)
      await step.sendEvent("request-priority", {
        id: caseId + "-expedite",
        name: inspectEvent,
        data: { caseId, desk: "expedite" },
      });
  },
);

const inspect = office.createFunction(
  {
    id: "inspect",
    triggers: [{ event: inspectEvent }],
    concurrency: { limit: 1, key: caseKey },
    priority: { run: "event.data.desk == 'expedite' ? 60 : 0" },
    cancelOn: [{ event: "office/withdrawn", match: "data.caseId" }],
  },
  async ({ event, step, attempt }) => {
    const { caseId, desk } = event.data as { caseId: string; desk: Desk };
    const report = await step.run(
      "inspect-" + desk,
      async (): Promise<Report | null> => {
        const started = Date.now();
        const row = await change(caseId, null);
        if (!row || row.reports?.[desk]) return null;
        const file = row.file;
        if (desk === "expedite") {
          if (
            !file.count ||
            !["opening", "question", "review"].includes(file.phase) ||
            (file.deadline && started >= file.deadline)
          )
            return null;
          await change(caseId, null, (r) => {
            if (
              r.reports?.expedite ||
              !["opening", "question", "review"].includes(r.file.phase) ||
              (r.file.deadline && Date.now() >= r.file.deadline)
            )
              return;
            r.reports ??= {};
            r.reports.expedite = {
              caseId,
              desk,
              started,
              attempt: attempt + 1,
              finding: "Expedited review",
            };
            append(
              r,
              "Expedited review granted",
              { expedited: true },
              {
                primitive: "Debounce · Priority",
                attempt: attempt + 1,
                at: started,
              },
            );
          });
          return null;
        }
        if (file.phase !== "review" || !required.includes(desk)) return null;
        const sample = samples[file.sample];
        const choice = sample.choices[file.answer];
        if (!choice) throw new NonRetriableError("Unknown exhibit");
        let finding: string;
        switch (desk) {
          case "answer":
            finding = "Identified " + choice[0];
            break;
          case "weather":
            finding =
              file.conditions?.source === "Unavailable"
                ? "Indoor test authorized"
                : (file.conditions?.source ?? "Sample") +
                  " · " +
                  (file.conditions?.temp ?? sample.temp) +
                  "°F";
            break;
          case "patience":
            finding =
              file.count +
              (file.count === 1 ? " hurry slip" : " hurry slips") +
              " at inspection";
            break;
          case "paperwork":
            if (
              file.id !== caseId ||
              !file.log.some(
                (entry) => entry.action === "Exhibit A · " + choice[0],
              )
            )
              throw new NonRetriableError("Missing application evidence");
            finding = "Application and exhibit match";
            break;
        }
        return {
          caseId,
          desk,
          started,
          attempt: attempt + 1,
          finding,
          durationMs: Date.now() - started,
          dispatchAt: event.ts,
        };
      },
    );
    if (report)
      await step.sendEvent("submit-report", {
        id: caseId + "-report-" + desk,
        name: reportEvent,
        data: report,
      });
  },
);

// Batching is intentionally isolated from priority, cancellation and debounce.
const writer = office.createFunction(
  {
    id: "file-reports",
    triggers: [{ event: reportEvent }],
    batchEvents: { key: caseKey, maxSize: 4, timeout: "2s" },
  },
  async ({ events, step, attempt }) => {
    const incoming = events.map((e) => e.data as Report);
    const caseId = incoming[0].caseId;
    if (incoming.some((r) => r.caseId !== caseId))
      throw new NonRetriableError("Mismatched case IDs");
    const ready = await step.run("merge-dossier", async () => {
      const row = await change(caseId, null, (r) => {
        const { accepted, reports, justCompleted } = mergeReports(
          r.file,
          r.reports,
          incoming,
          Date.now(),
        );
        if (!accepted.length) return;
        r.reports = reports;
        for (const report of accepted.sort((a, b) => a.started - b.started)) {
          append(
            r,
            report.finding,
            {},
            {
              primitive: "Inspection · " + report.desk,
              attempt: report.attempt,
              at: report.started,
              durationMs: report.durationMs,
              dispatchAt: report.dispatchAt,
            },
          );
        }
        const total = required.filter((d) => reports[d]).length;
        append(
          r,
          "Filed " +
            accepted.length +
            (accepted.length === 1 ? " report · " : " reports · ") +
            total +
            "/4",
          { reportCount: total },
          {
            primitive: "Batch",
            attempt: attempt + 1,
            outcome: justCompleted ? "Complete" : "Partial",
          },
        );
      });
      return row?.file.phase === "review" && row.file.reportCount === 4;
    });
    if (ready)
      await step.sendEvent("dossier-ready", {
        name: dossierEvent,
        id: caseId + "-dossier",
        data: { caseId },
      });
  },
);
export const inspections = [escalation, inspect, writer];
