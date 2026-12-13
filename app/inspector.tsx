import { useState } from "react";
import type { Case } from "./case";

const asides = [
  "Yes, I’m a pigeon. HR stands for Human Resources.",
  "We ran out of humans.",
  "I hired a scarecrow once.",
  "Excellent references. Outstanding in his field.",
  "I couldn’t go near him.",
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
  return "I can spot a robot a mile away. Move back.";
}

// A close-up for the dialogue track. Gary wears the same red tie upstairs.
function Portrait({ angry, boss }: { angry: boolean; boss: boolean }) {
  return (
    <svg className="gary" viewBox="0 0 100 100" aria-hidden
      stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="50" cy="50" r="48" fill="#e1c697" />
      <path fill="#6e685f" d="M14 81Q15 66 35 55L63 54Q84 64 85 82Q51 114 14 81Z" />
      <path fill="var(--paper)" d="M32 61L54 96L71 59Z" />
      <path fill="var(--red)" d="M46 67H62L57 75L61 94L50 97L52 75Z" />
      <g className="gary-head">
        <path fill="#b4aea2" d="M31 57C16 38 29 15 51 16C76 15 86 41 71 59Q59 79 31 57Z" />
        <g fill="var(--paper)">
          <ellipse cx="50" cy="39" rx="11" ry="14" />
          <ellipse cx="70" cy="39" rx="10" ry="14" />
        </g>
        <path d="M55 37v6m19-6v6" strokeWidth="6" />
        <path d={angry ? "M38 24l21 10m4 0 17-10" : "M38 24q6-7 14-5m12 1q9-4 14 3"} strokeWidth="5" />
        <path fill="#e9bb6d" d={angry ? "M56 52Q65 41 91 51L67 54L81 65Q61 65 56 52Z" : "M56 52Q65 41 90 53L60 59Z"} />
        {boss && <path d="M23 23L28 15L23 5L58 1L62 14L73 17Z" />}
      </g>
    </svg>
  );
}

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
      onClick={() => setClicks(clicks + 1)}
    >
      <Portrait angry={file.count > 0} boss={file.count >= 4} />
      <span className="dialogue">
        <small>Gary · {file.count >= 4 ? "Management" : defending ? "Legal" : "HR"}</small>
        <span className="bubble" key={line}>{line}</span>
      </span>
      {/* no aria-label: the button is named by what it shows, so voice users can say it */}
      <span className="more">
        More<span aria-hidden> ›</span>
      </span>
    </button>
  );
}
