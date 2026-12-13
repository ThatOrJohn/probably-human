import type { Case } from "../app/case";

export const required = ["answer", "weather", "patience", "paperwork"] as const;
export type Desk = (typeof required)[number] | "expedite";
export type Report = {
  caseId: string;
  desk: Desk;
  finding: string;
  started: number;
  durationMs?: number;
  dispatchAt?: number;
  attempt: number;
};
export type Dossier = Partial<Record<Desk, Report>>;

export function complete(reports: Dossier = {}) {
  return required.every((desk) => reports[desk] !== undefined);
}

export function mergeReports(
  file: Case,
  previous: Dossier = {},
  incoming: Report[],
  now: number,
) {
  const reports = { ...previous };
  const accepted: Report[] = [];
  if (file.phase === "review") {
    for (const report of incoming) {
      const { caseId, desk } = report;
      if (caseId !== file.id || reports[desk]) continue;
      if (desk === "expedite" && (!file.count || now >= file.deadline))
        continue;
      if (desk !== "expedite" && !required.includes(desk)) continue;
      reports[desk] = report;
      accepted.push(report);
    }
  }
  return {
    reports,
    accepted,
    justCompleted: !complete(previous) && complete(reports),
  };
}
