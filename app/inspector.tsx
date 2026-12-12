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
      complaints[count - 1] ?? `That’s ${count} slips. I’m building a nest.`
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

function Gary({ annoyed }: { annoyed: boolean }) {
  return (
    <svg
      className="gary"
      viewBox="0 0 260 290"
      aria-hidden
      stroke="#192d2c"
      strokeWidth="4"
      fill="#91adbf"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse
        cx="137"
        cy="264"
        rx="116"
        ry="15"
        stroke="none"
        fill="#102b2b"
        opacity=".24"
      />
      <path
        d="M110 210v34l-25 5m25-5-9 11m9-11 11 8m35-43 3 35-22 7m22-7-6 12m6-12 14 6"
        fill="none"
        strokeWidth="7"
      />
      <path
        d="M110 210v34l-25 5m25-5-9 11m9-11 11 8m35-43 3 35-22 7m22-7-6 12m6-12 14 6"
        fill="none"
        stroke="#ffa448"
        strokeWidth="3"
      />
      <path d="M159 153q27 23 96 39l-13 18-23-3 16 10-67 1" fill="#53657c" />
      <path
        d="M77 101C77 143 23 165 57 208c29 37 134 28 155-20l-58-76Z"
        fill="#c2d3d9"
      />
      <path d="M59 209q55 24 103-12l35 5q-56 49-138 7" stroke="none" />
      <path
        d="M84 147l-13 13 6 10-20 31 9 19 17-10 1-38 12-17Z"
        fill="#ed5340"
      />
      <path d="M77 170l7 2M70 136l-10 29 21-11 15 20 40-36" fill="#fffbea" />
      <path d="M151 141q-42-4-33 32t106 31q-22-58-73-63Z" />
      <path
        d="M158 150q-11 15-6 34m24-28q-11 15-5 34"
        fill="none"
        stroke="#42546b"
        strokeWidth="10"
      />
      <path d="M190 177l14 16m-15-5 6 7m10 24 8 5" strokeWidth="2" />
      <g className="bob">
        <path
          d="M72 133C62 95 33 38 97 26c58-11 58 43 55 67q0 24 21 48l-25-4 2 10-23-7q-26 19-55-7Z"
          fill="#697f97"
        />
        <path
          d="M72 119q42 17 80-15l5 14q-43 44-85 14"
          stroke="none"
          fill="#48afa0"
        />
        <path d="M112 121l7 3 4-7m5-4 6 2 2-6" strokeWidth="2" fill="none" />
        <path d="M59 108Q32 131 21 95l47-8" fill="#ed7941" />
        <path d="M68 105L10 96q28-28 55-18" fill="#ffbf48" />
        <path d="M39 88l5-2" />
        <circle cx="89" cy="80" r="30" fill="#ffcd57" />
        <circle cx="89" cy="80" r="24" fill="#fffef2" strokeWidth="2" />
        <g className="pupil">
          <circle cx="78" cy="81" r="10" fill="#192d2c" />
          <circle cx="81" cy="77" r="3" fill="white" stroke="none" />
        </g>
        {annoyed && <path d="M64 76l43-19" strokeWidth="8" />}
        <path d="M59 48l-2-21Q103-2 152 27l4 23Z" fill="#146b55" />
        <path
          d="M64 32q44-22 83-1"
          stroke="#73c597"
          strokeWidth="3"
          fill="none"
        />
        <path d="M153 49Q103 30 12 51q8 20 83-1l57 9Z" fill="#59b689" />
        <circle cx="139" cy="45" r="5" fill="#ffce68" strokeWidth="2" />
        <path d="M135 78l9-5m-9 14 10-6" strokeWidth="2" />
      </g>
      <path d="M25 266l10-36h154l14 36Z" fill="#f6bf55" />
      <path d="M189 230l30 9 14 27h-30Z" fill="#c48236" />
      <text
        x="113"
        y="257"
        textAnchor="middle"
        stroke="none"
        fill="#192d2c"
        fontFamily="Barlow Condensed"
        fontWeight="700"
        fontSize="24"
        letterSpacing="1"
      >
        GARY • HR
      </text>
    </svg>
  );
}

export function Inspector({ file, seconds }: { file: Case; seconds: number }) {
  const [clicks, setClicks] = useState(0);
  const line = clicks
    ? asides[(clicks - 1) % asides.length]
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
      <Gary annoyed={file.count >= 3 || clicks === 4} />
    </button>
  );
}
