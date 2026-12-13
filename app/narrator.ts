import { useEffect, useRef } from "react";
import type { Case, RecordEntry } from "./case";

// Narrates each case record in the browser console: what happened, which
// Inngest primitive did it, and what the staff think about it.

const ink = {
  badge:
    "background:#ae3825;color:#fff6de;font-weight:700;padding:2px 6px;border-radius:3px",
  sim: "background:#6b6b6b;color:#fff6de;font-weight:700;padding:2px 6px;border-radius:3px",
  day: "background:#20463a;color:#fff6de;padding:2px 6px;border-radius:3px",
  action: "font-weight:700;color:inherit",
  aside: "color:#8a7a55;font-style:italic",
  plain: "color:inherit",
};

type Gloss = { day: string; what: string; aside: string };

const desks: Record<string, [string, string]> = {
  answer: ["Exhibits", "Checked that your exhibit is, in fact, the exhibit."],
  weather: ["Meteorology", "Confirmed the sky was consulted."],
  patience: ["Patience", "Counted your hurry slips with a tiny abacus."],
  paperwork: ["Stapling", "Stapled the application to itself for safety."],
};

function gloss({ action, primitive }: RecordEntry): Gloss | null {
  if (primitive === "Durable step")
    return {
      day: "Day 1 · Durable step",
      what: "Weather and question checkpointed. A later failure will not refetch them.",
      aside: "We only ask the sky once. It gets moody.",
    };
  if (action.startsWith("Robot declared"))
    return {
      day: "Day 2 · Fail fast",
      what: "Honest robot receipt saved, then a NonRetriableError ends the run. No weather fetched.",
      aside: "Finally, someone who can fix the printer.",
    };
  if (primitive === "Invoke · Throttle")
    return {
      day: "Days 3 + 7 · Invoke, throttle",
      what: "The weather desk ran as its own invoked function, with its own retries, rate-limited across towns.",
      aside: "The weather balloon has returned. It looks shaken.",
    };
  if (primitive === "Wait for event")
    return {
      day: "Day 4 · Wait for event",
      what: "The workflow was paused on step.waitForEvent until your answer arrived for this case.",
      aside: "We waited by the phone. We always wait by the phone.",
    };
  if (primitive?.startsWith("Inspection · ")) {
    const [desk, note] = desks[primitive.slice("Inspection · ".length)] ?? [
      "Miscellaneous",
      "",
    ];
    return {
      day: "Days 6 + 9 · Concurrency, fan-out",
      what:
        "One of four fanned-out inspections, one per case at a time. " + note,
      aside:
        "The " + desk + " desk has stood up for the first time since 1987.",
    };
  }
  if (primitive === "Debounce · Priority")
    return {
      day: "Days 8 + 10 · Debounce, priority",
      what: "Your burst of Hurry up presses was collapsed into one escalation and jumped the inspection queue.",
      aside: "Management has been summoned. Management is a pigeon.",
    };
  if (primitive === "Batch")
    return {
      day: "Day 11 · Batching",
      what: "Inspection reports filed together in a single dossier write.",
      aside: "Why staple once when you can staple four times at once?",
    };
  if (primitive === "Experiment")
    return {
      day: "Day 12 · Agent evals",
      what: "A clerk prompt variant was picked by an Inngest experiment and scored for accuracy.",
      aside:
        "Two clerks wrote your memo. Only one is allowed to keep their stapler.",
    };
  if (primitive === "Sleep · Stamp")
    return {
      day: "Day 5 · Sleep",
      what: "The stamp waited out a durable sleep, which a withdrawal can cancel.",
      aside: "THWUMP.",
    };
  if (action === "Application shredded")
    return {
      day: "Day 5 · Cancel",
      what: "Withdrawal event cancels the sleeping run before it stamps.",
      aside: "Your request to be forgotten has been saved indefinitely.",
    };
  return null;
}

const quips: [RegExp, string][] = [
  [/^Checkmark confiscated/, "We'll be the judge of that."],
  [
    /^Weather sample filed/,
    "Sample weather. Not live. We checked the brochure.",
  ],
  [/^Hurry slip #1$/, "Noted."],
  [/^Hurry slip #[2-4]$/, "Noted, with a sigh."],
  [
    /^Hurry slip #[5-9]$/,
    "A second clerk is filing complaints about the first clerk.",
  ],
  [/^Hurry slip #1[0-7]$/, "You are now the subject of an inquiry."],
  [/^Hurry slip #\d{2,}$/, "A search party has been sent for the sweeper."],
  [/^Witness fled/, "The pigeon has entered witness relocation."],
  [/^Exhibit A/, "Bagged, tagged, mildly judged."],
  [/^Suspiciously patient/, "Nobody is this calm. Noted."],
  [/^Impatience recorded/, "Your impatience is now a permanent record."],
  [/^Checkmark returned/, "One checkmark. Returned. Slightly used."],
  [/^Answer window closed/, "We waited. You didn't. Case closed."],
  [/^Office interrupted/, "Lunch happened. For legal reasons."],
];

function quip(action: string) {
  return quips.find(([re]) => re.test(action))?.[1];
}

function banner(connected: boolean) {
  console.log(
    "%cDEPARTMENT OF HUMAN VERIFICATION%c\n" +
      "Opening developer tools has been noted in your file.\n" +
      (connected
        ? "Each record below is written by a real Inngest workflow run."
        : "SIMULATED OFFICE · No Inngest runs. Records come from a local reducer."),
    "font:700 16px/1.6 sans-serif;color:#ae3825;letter-spacing:1px",
    "color:#8a7a55;font-style:italic",
  );
}

function narrate(entry: RecordEntry, connected: boolean) {
  const g = gloss(entry);
  const label = connected ? "DHV" : "DHV · SIMULATED";
  const time = new Date(entry.at).toLocaleTimeString("en-GB");
  const attempt =
    entry.attempt && entry.attempt > 1 ? " · attempt " + entry.attempt : "";
  const outcome = entry.outcome ? " · " + entry.outcome : "";
  const aside = g?.aside ?? quip(entry.action);
  if (g) {
    console.groupCollapsed(
      "%c" + label + "%c %c" + g.day + "%c " + entry.action + attempt + outcome,
      connected ? ink.badge : ink.sim,
      ink.plain,
      ink.day,
      ink.action,
    );
    console.log("%c" + time + " · " + g.what, ink.plain);
    if (aside) console.log("%c“" + aside + "”", ink.aside);
    console.groupEnd();
    return;
  }
  console.log(
    "%c" +
      label +
      "%c " +
      entry.action +
      attempt +
      outcome +
      (aside ? "%c  “" + aside + "”" : "%c"),
    connected ? ink.badge : ink.sim,
    ink.action,
    ink.aside,
  );
}

let greeted = false;

export function useNarrator(file: Case, connected: boolean) {
  const seen = useRef({ id: "", count: 0 });
  useEffect(() => {
    if (greeted) return;
    greeted = true;
    banner(connected);
  }, [connected]);
  useEffect(() => {
    if (!file.id) {
      seen.current = { id: "", count: 0 };
      return;
    }
    if (seen.current.id !== file.id) {
      seen.current = { id: file.id, count: 0 };
      console.log(
        "%c" +
          (connected ? "DHV" : "DHV · SIMULATED") +
          "%c Case " +
          file.id.slice(0, 8).toUpperCase() +
          " opened",
        connected ? ink.badge : ink.sim,
        ink.action,
      );
    }
    for (const entry of file.log.slice(seen.current.count))
      narrate(entry, connected);
    seen.current.count = file.log.length;
  }, [file.id, file.log, connected]);
}
