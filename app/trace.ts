import type { Case, RecordEntry } from "./case";

export const desks = ["answer", "weather", "patience", "paperwork"] as const;
export const stages = {
  intake: [
    "Intake",
    "Start a verification or close a robot declaration immediately.",
  ],
  forecast: ["Weather", "Invoke the weather desk to choose the challenge."],
  exhibit: ["Exhibit", "Wait for the answer that matches this case."],
  answer: ["Answer", "Identify the submitted exhibit."],
  weather: ["Climate", "Check the conditions used for the challenge."],
  patience: ["Patience", "Count hurry slips at inspection time."],
  paperwork: ["Records", "Match the exhibit to the application."],
  batch: ["Dossier", "Combine inspection reports in batches of up to four."],
  clerk: ["Clerk", "Review the dossier and prepare the finding."],
  stamp: [
    "Stamp",
    "Sleep for six seconds before stamping. Withdrawal cancels the run.",
  ],
  hurry: ["Hurry slips", "Debounce repeated slips into one priority review."],
} as const;
export type Stage = keyof typeof stages;
// Illustrative rows are drawn by the simulation to show the workflow's shape. No run recorded them.
export type Entry = RecordEntry & { stage: Stage; illustrative?: boolean };

function classify({ primitive: p, action: a }: RecordEntry): Stage {
  for (const desk of desks) if (p === "Inspection · " + desk) return desk;
  if (p === "Batch") return "batch";
  if (p === "Experiment") return "clerk";
  if (
    p === "Durable step" ||
    p === "Invoke · Throttle" ||
    a === "Weather sample filed"
  )
    return "forecast";
  if (
    p === "Wait for event" ||
    a.startsWith("Exhibit A") ||
    a === "Witness fled" ||
    a === "Answer window closed"
  )
    return "exhibit";
  if (
    a.startsWith("Hurry slip") ||
    p === "Debounce · Priority" ||
    a === "One expedited review filed"
  )
    return "hurry";
  if (a === "Checkmark confiscated" || a.startsWith("Robot declared"))
    return "intake";
  if (
    [
      "Application shredded",
      "Checkmark returned",
      "Office interrupted",
    ].includes(a)
  )
    return "stamp";
  return "clerk";
}

// The local reducer only models the application. Keep illustrative spans out of its ledger.
export function trace(file: Case, connected: boolean, until: number) {
  const rows: Entry[] = file.log.map((r) => ({ ...r, stage: classify(r) }));
  const exhibit = rows.find((r) => r.action.startsWith("Exhibit A"));
  if (!connected && exhibit) {
    const review = rows.find(
      (r) =>
        r.action === "One expedited review filed" ||
        r.action === "Suspiciously patient",
    );
    if (review)
      rows.push({
        stage: "clerk",
        at: review.at,
        primitive: "Template",
        action: "Prepared certificate finding",
        illustrative: true,
      });
    desks.forEach((desk, i) =>
      rows.push({
        stage: desk,
        at: exhibit.at + 500 + i * 600,
        primitive: "Inspection · " + desk,
        action: [
          "Identified " + exhibit.action.slice("Exhibit A · ".length),
          "Checked " + file.sample + " sample",
          "Counted hurry slips",
          "Matched application",
        ][i],
        dispatchAt: exhibit.at,
        durationMs: 350,
        illustrative: true,
      }),
    );
    rows.push({
      stage: "batch",
      at: exhibit.at + 2800,
      primitive: "Batch",
      action: "Filed 4 reports · 4/4",
      outcome: "Complete",
      illustrative: true,
    });
  }
  // Workers post inspection starts retrospectively when their batch is filed.
  const dispatch = rows
    .filter((r) => r.dispatchAt != null)
    .map((r) => r.dispatchAt!);
  if (dispatch.length)
    rows.push({
      stage: "exhibit",
      at: Math.min(...dispatch),
      primitive: "Fan-out",
      action: "Dispatched four inspections",
      illustrative: !connected || undefined,
    });
  const cancel = file.log.find((r) => r.action === "Application shredded");
  return rows
    .filter(
      (r, i) =>
        r.at <= until && (!cancel || i < file.log.length || r.at < cancel.at),
    )
    .sort((a, b) => a.at - b.at);
}

export function snapshot(rows: Entry[], at: number) {
  const seen = rows.filter((r) => r.at <= at);
  const last = seen.at(-1)?.action ?? "";
  const stopped = [
    "Application shredded",
    "Office interrupted",
    "Answer window closed",
    "Robot declared. File closed.",
  ].includes(last);
  const stamped = last === "Checkmark returned";
  const status = (
    id: Stage,
  ): "done" | "active" | "pending" | "halt" | "idle" => {
    const events = seen.filter((r) => r.stage === id);
    const event = events.at(-1);
    if (stopped && event?.action === last) return "halt";
    if (id === "hurry")
      return events.some(
        (r) =>
          r.primitive === "Debounce · Priority" ||
          r.action === "One expedited review filed",
      )
        ? "done"
        : event && !stopped
          ? "active"
          : "idle";
    if (id === "exhibit" && event?.action === "Witness fled")
      return stopped ? "idle" : "active";
    if (id === "batch" && event?.outcome === "Partial")
      return stopped ? "idle" : "active";
    if (event) {
      if (at < event.at + (event.durationMs ?? 0))
        return stopped ? "halt" : "active";
      return "done";
    }
    if (stopped || stamped) return "idle";
    if (id === "forecast" && seen.length) return "active";
    if (id === "exhibit" && status("forecast") === "done") return "active";
    if (
      desks.some((d) => d === id) &&
      seen.some(
        (r) => r.primitive === "Fan-out" || r.primitive === "Wait for event",
      )
    )
      return "pending";
    if (id === "clerk" && seen.some((r) => r.outcome === "Complete"))
      return "active";
    if (
      id === "stamp" &&
      seen.some((r) =>
        [
          "One expedited review filed",
          "Suspiciously patient",
          "Impatience recorded",
        ].includes(r.action),
      )
    )
      return "active";
    return "idle";
  };
  return { seen, status, stopped, stamped };
}
