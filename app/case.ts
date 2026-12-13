export const samples = {
  mild: {
    temp: 67,
    label: "Mild",
    prompt: "Select every square containing a pigeon.",
    choices: [
      [
        "Pigeon",
        "The witness stole your checkmark. It has since agreed to testify.",
      ],
    ],
  },
  cold: {
    temp: 18,
    label: "Cold",
    prompt: "What will you use to defrost the windshield?",
    choices: [
      [
        "Library card",
        "The frost is gone. Your copy of War and Peace is still overdue.",
      ],
      ["Mitten", "One mitten soaked. One tiny patch of windshield now visible."],
      [
        "Hot breath",
        "You have successfully frosted the inside of the windshield.",
      ],
    ],
  },
  heat: {
    temp: 104,
    label: "Heat",
    prompt: "What would you touch after three hours in a parking lot?",
    choices: [
      [
        "Seat belt buckle",
        "The clerk used barbecue tongs. Your pain tolerance remains unexplained.",
      ],
      [
        "Ice cube",
        "The evidence bag contains only water. Exhibit A has ceased to exist.",
      ],
      [
        "Steering wheel",
        "You have left ten fingerprints. All of them permanent.",
      ],
    ],
  },
} as const;

export type Sample = keyof typeof samples;
export type Phase =
  | "ready"
  | "opening"
  | "question"
  | "review"
  | "countdown"
  | "verified"
  | "withdrawn"
  | "expired"
  | "robot";
export type RecordEntry = {
  at: number;
  action: string;
  primitive?: string;
  attempt?: number;
  outcome?: string;
  durationMs?: number;
  dispatchAt?: number;
};
export type Case = {
  phase: Phase;
  expedited?: boolean;
  clerkNote?: string;
  reportCount?: number;
  useSample?: boolean;
  conditions?: {
    source: "Open-Meteo" | "Unavailable";
    httpStatus?: number;
    failure?: string;
    temp?: number;
    wind?: number;
    precipitation?: number;
    code?: number;
    time?: string;
  };
  sample: Sample;
  id: string;
  answer: number;
  moved: boolean;
  count: number;
  deadline: number;
  log: RecordEntry[];
};
export const fresh = (sample: Sample = "mild"): Case => ({
  phase: "ready",
  sample,
  id: "",
  answer: -1,
  moved: false,
  count: 0,
  deadline: 0,
  log: [],
});
export type Command =
  | { type: "start" | "robot"; id: string }
  | { type: "sample"; sample: Sample }
  | { type: "answer"; index: number; stationary: boolean }
  | { type: "tick" | "withdraw" | "hurry" | "reset" };

export function reduce(s: Case, event: Command & { at: number }): Case {
  const { phase, sample, deadline } = s;
  const { at } = event;
  function record(action: string, patch: Partial<Case>): Case {
    return { ...s, ...patch, log: [...s.log, { action, at }] };
  }
  if (deadline && at >= deadline) {
    if (phase === "opening")
      return record("Weather sample filed", { phase: "question", deadline: 0 });
    if (phase === "review")
      return record(
        s.count ? "One expedited review filed" : "Suspiciously patient",
        { phase: "countdown", deadline: at + 6000 },
      );
    if (phase === "countdown")
      return record("Checkmark returned", { phase: "verified", deadline: 0 });
  }
  switch (event.type) {
    case "reset":
      return fresh(sample);
    case "sample":
      return phase === "ready" ? fresh(event.sample) : s;
    case "robot":
      return phase === "ready"
        ? record("Robot declared. File closed.", {
            phase: "robot",
            id: event.id,
          })
        : s;
    case "start":
      return phase === "ready"
        ? record("Checkmark confiscated", {
            phase: "opening",
            id: event.id,
            deadline: at + 3200,
          })
        : s;
    case "answer": {
      const choice = samples[sample].choices[event.index];
      if (phase !== "question" || !choice) return s;
      if (sample === "mild" && !s.moved && !event.stationary)
        return record("Witness fled", { moved: true });
      return record("Exhibit A · " + choice[0], {
        phase: "review",
        answer: event.index,
        deadline: at + 11000,
      });
    }
    case "hurry":
      if (phase === "review" || phase === "opening" || phase === "question")
        return record("Hurry slip #" + (s.count + 1), {
          count: s.count + 1,
          deadline:
            phase === "review"
              ? deadline - Math.min(500, Math.max(0, deadline - at - 3000))
              : deadline,
        });
      break;
    case "withdraw":
      if (phase === "countdown" || phase === "review")
        return record("Application shredded", {
          phase: "withdrawn",
          deadline: 0,
        });
  }
  return s;
}

export function findings(s: Case) {
  const [item, gag] = samples[s.sample].choices[s.answer];
  const score = (97.9 - s.answer * 1.3 - Math.min(s.count, 20) * 0.4).toFixed(
    1,
  );
  const n = s.count,
    slips = n + " hurry slip" + (n === 1 ? "" : "s") + ". ";
  const verdict = !n
    ? "Probably human"
    : n < 5
      ? "Human, with reservations"
      : n < 10
        ? "Human, subject of a complaint"
        : n < 18
          ? "Human, under inquiry"
          : "Human. A clerk is still missing.";
  const patience = !n
    ? "No hurry slips. Suspiciously patient."
    : slips +
      (n < 5
        ? "Impatience confirmed."
        : n < 10
          ? "A colleague has filed " +
            (n - 4) +
            " complaints about the sweeper."
          : n < 18
            ? "The pile is now taller than the sweeper's knees."
            : "The sweeper is somewhere under them. Please stop.");
  return { item, gag: s.clerkNote ?? gag, score, verdict, patience };
}
