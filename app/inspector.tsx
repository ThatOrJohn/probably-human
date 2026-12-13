import { useState } from "react";
import type { Case } from "./case";

const asides = [
  "I got this job by checking a box.",
  "My last job was a statue.",
  "I get paid in bread. Gross.",
  "Please stop clicking management.",
  "Fine. One more coo.",
  "Coo.",
];

const legalAdvice = [
  "My client is a perfectly ordinary envelope.",
  "The feathers are packing material.",
  "I object to the term ‘bird lawyer.’",
  "I also do divorces.",
];

function remark(
  { phase, count, moved, sample, answer }: Case,
  seconds: number,
) {
  if (phase === "verified")
    return count
      ? "You have the patience of a printer jam."
      : "You passed. I’ve been trying since March.";
  if (phase === "robot") return "Finally. Someone who can fix the printer.";
  if (phase === "withdrawn") return "I ate the original. And the copies.";
  if (phase === "expired") return "I was on lunch. For legal reasons.";
  if (phase === "countdown")
    return seconds > 3
      ? "Nobody move. The stamp is loaded."
      : "Wait. Which end is the ink?";
  if (count) {
    const complaints = [
      "I was going to do it right now.",
      "I have two feet and no hands.",
      "You’ve just requested a manager.",
      "Hello. I’m the manager.",
      "I’d like to speak to YOUR manager.",
    ];
    return (
      complaints[count - 1] ??
      (count < 10
        ? `That’s ${count} slips. Accounts has filed a complaint.`
        : count < 18
          ? "We’ve lost sight of the sweeper’s knees."
          : "Sweeper? Blink twice if you can hear me.")
    );
  }
  if (phase === "opening") return "I’ll take that checkmark as evidence.";
  if (phase === "question") {
    if (sample === "cold") return "We sent a scraper. It’s under the snow.";
    if (sample === "heat") return "I’ve laid a hard-boiled egg.";
    return moved
      ? "He’s in witness relocation."
      : "That’s my cousin. Act normal.";
  }
  if (phase === "review") {
    if (seconds <= 4) return "We’ve narrowed it down to mammal.";
    if (seconds <= 7) return "Checking for a history of clicking ‘Accept all’…";
    if (sample === "mild") return "He says YOU’RE the pigeon.";
    if (sample === "heat" && answer === 1) return "We’ll question the puddle.";
    return "I’ll need a second opinion. Coo?";
  }
  return "I can spot a robot a mile away.";
}

// Gary from HR is drawn into the office; this is what he says, as a speech balloon over the art.
export function Inspector({ file, seconds }: { file: Case; seconds: number }) {
  const [clicks, setClicks] = useState(0);
  const defending =
    file.sample === "mild" &&
    (file.phase === "review" || file.phase === "countdown" || file.phase === "verified");
  const replies = defending ? legalAdvice : asides;
  const line = clicks
    ? replies[(clicks - 1) % replies.length]
    : remark(file, seconds);
  return (
    <button
      type="button"
      className="inspector"
      aria-label={"Gary from HR. " + line + " Click for more."}
      onClick={() => setClicks(clicks + 1)}
    >
      <span className="bubble" key={line}>
        {line}
      </span>
      <small>Gary · HR</small>
    </button>
  );
}
