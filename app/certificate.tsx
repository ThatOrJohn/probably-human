import { forwardRef } from "react";
import { Exhibit } from "./art";

// The downloadable certificate: one self-contained SVG in the office's inks.
// It is rendered hidden in the page and serialized on download, so it reuses the exhibit drawings.

const INK = "#16130f",
  RED = "#b8392c",
  PAPER = "#f6f3ea";
const COND = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const MONO = "'IBM Plex Mono', 'Courier New', monospace";

// SVG text does not wrap: break on words at a rough character budget
function wrap(text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > max) {
      out.push(line);
      line = word;
    } else line = line ? line + " " + word : word;
  }
  if (line) out.push(line);
  return out;
}

// a deterministic scatter, so the same case always downloads the same picture
const jitter = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export type CertificateFacts = {
  id: string;
  verdict: string;
  score: string;
  item: string;
  gag: string;
  patience: string;
  place: string | null;
  count: number;
  simulated: boolean;
};

export const CertificateArt = forwardRef<SVGSVGElement, CertificateFacts>(
  function CertificateArt(c, ref) {
    const W = 1100,
      H = 720;
    const verdictLines = wrap(c.verdict.toUpperCase(), 18);
    const body = [
      ...wrap(`Exhibit A · ${c.item}. ${c.gag}`, 40),
      "",
      ...wrap(c.patience, 40),
    ];
    const slips = Math.min(c.count, 14);
    const vy = 262;
    const by = vy + verdictLines.length * 50 + 22;
    // Leave room above the signature even with a two-line verdict and long caption.
    const leading = Math.min(27, (H - 205 - by) / (body.length - 1));
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="cert"
      >
        {/* the inks travel with the file, so the exhibit drawings keep their greys outside the page */}
        <style>{`.cert{--paper:${PAPER};--ink:${INK};--red:${RED};--light:#e2ddd1;--wall:#cbc5b8;color:${INK}}`}</style>
        <defs>
          {/* worn rubber: the stamp's ink misses the paper in speckles */}
          <filter id="worn" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="2"
              seed="7"
            />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.5" />
            <feComposite in="SourceGraphic" operator="in" />
          </filter>
          <filter id="grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              seed="3"
            />
            <feColorMatrix values="0 0 0 0 .3  0 0 0 0 .27  0 0 0 0 .22  0 0 0 .16 0" />
          </filter>
          <radialGradient id="edge" cx="50%" cy="45%" r="70%">
            <stop offset="70%" stopColor="#a8a296" stopOpacity="0" />
            <stop offset="100%" stopColor="#a8a296" stopOpacity="0.45" />
          </radialGradient>
          <path id="ring-top" d="M-88 0a88 88 0 0 1 176 0" />
          <path id="ring-base" d="M-100 0a100 100 0 0 0 200 0" />
        </defs>

        {/* stock */}
        <rect width={W} height={H} fill={PAPER} />
        <rect width={W} height={H} filter="url(#grain)" />
        <rect width={W} height={H} fill="url(#edge)" />

        {/* engraved border: thick rule, thin rule, rosettes in the corners */}
        <rect
          x="22"
          y="22"
          width={W - 44}
          height={H - 44}
          rx="14"
          fill="none"
          stroke={INK}
          strokeWidth="7"
        />
        <rect
          x="38"
          y="38"
          width={W - 76}
          height={H - 76}
          rx="8"
          fill="none"
          stroke={INK}
          strokeWidth="2"
          strokeDasharray="14 5 3 5"
        />
        {[
          [38, 38],
          [W - 38, 38],
          [38, H - 38],
          [W - 38, H - 38],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <circle r="17" fill={PAPER} stroke={INK} strokeWidth="3" />
            {[0, 45, 90, 135].map((a) => (
              <ellipse
                key={a}
                rx="13"
                ry="4"
                fill="none"
                stroke={INK}
                strokeWidth="1.6"
                transform={`rotate(${a})`}
              />
            ))}
            <circle r="3.5" fill={RED} />
          </g>
        ))}

        {/* heading */}
        <text
          x={W / 2}
          y="92"
          textAnchor="middle"
          fontFamily={MONO}
          fontSize="17"
          letterSpacing="5"
          fill={INK}
        >
          DEPARTMENT OF HUMAN VERIFICATION
        </text>
        <text
          x={W / 2}
          y="152"
          textAnchor="middle"
          fontFamily={COND}
          fontWeight="700"
          fontSize="60"
          letterSpacing="1"
          textLength="900"
          lengthAdjust="spacingAndGlyphs"
          fill={INK}
        >
          CERTIFICATE OF PROBABLE HUMANITY
        </text>
        <path
          d={`M200 172H${W - 200}M200 179H${W - 200}`}
          stroke={INK}
          strokeWidth="2.4"
        />
        <text
          x={W / 2}
          y="208"
          textAnchor="middle"
          fontFamily={MONO}
          fontSize="15"
          fill={INK}
        >
          {`Case #${c.id.slice(0, 8)}${c.place ? " · " + c.place : ""} · examined and stamped`}
        </text>

        {/* EXHIBIT A, pinned in an evidence frame with a string tag */}
        <g transform="translate(86 240)">
          <rect x="6" y="8" width="300" height="276" rx="10" fill={INK} />
          <rect
            width="300"
            height="276"
            rx="10"
            fill="#fffaf0"
            stroke={INK}
            strokeWidth="4"
          />
          <svg x="30" y="30" width="240" height="216">
            <Exhibit name={c.item} />
          </svg>
          <path
            d="M232 14q30-30 60-6"
            fill="none"
            stroke={INK}
            strokeWidth="2"
          />
          <g transform="translate(262 -14) rotate(14)">
            <rect
              width="78"
              height="34"
              rx="4"
              fill={PAPER}
              stroke={INK}
              strokeWidth="2.6"
            />
            <circle cx="10" cy="17" r="3.5" fill="none" stroke={INK} />
            <text
              x="44"
              y="23"
              textAnchor="middle"
              fontFamily={COND}
              fontWeight="700"
              fontSize="17"
              fill={RED}
            >
              EXHIBIT A
            </text>
          </g>
          <text
            x="150"
            y="310"
            textAnchor="middle"
            fontFamily={COND}
            fontWeight="700"
            fontSize="24"
            fill={INK}
          >
            {c.item.toUpperCase()}
          </text>
        </g>

        {/* the finding */}
        {verdictLines.map((line, i) => (
          <text
            key={i}
            x="446"
            y={vy + i * 50}
            fontFamily={COND}
            fontWeight="700"
            fontSize="50"
            fill={RED}
          >
            {line}
            {i === verdictLines.length - 1 ? ` · ${c.score}%` : ""}
          </text>
        ))}
        {body.map((line, i) => (
          <text
            key={i}
            x="448"
            y={by + i * leading}
            fontFamily={MONO}
            fontSize="19"
            fill={INK}
          >
            {line}
          </text>
        ))}

        {/* signed by Gary, with a footprint for good measure */}
        <g transform={`translate(448 ${H - 150})`}>
          <text
            x="8"
            y="0"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontSize="38"
            fill={INK}
            transform="rotate(-4)"
          >
            G. Pigeon
          </text>
          <path d="M0 16H230" stroke={INK} strokeWidth="2" />
          <text
            x="0"
            y="38"
            fontFamily={MONO}
            fontSize="13"
            letterSpacing="2"
            fill={INK}
          >
            AUTHORIZED HUMAN · HR
          </text>
          <g
            transform="translate(282 -6) rotate(18)"
            fill="none"
            stroke={INK}
            strokeWidth="4.5"
            strokeLinecap="round"
          >
            <path d="M0 16V-18M0 16l-18-24M0 16l18-24M0 16v14" />
            <g fill={INK} stroke="none">
              <circle cx="0" cy="-20" r="4" />
              <circle cx="-19" cy="-10" r="4" />
              <circle cx="19" cy="-10" r="4" />
              <circle cx="0" cy="16" r="6" />
            </g>
          </g>
        </g>

        {/* hurry slips, stapled to the corner: one per press */}
        {Array.from({ length: slips }, (_, i) => {
          const x = 66 + jitter(i, 1) * 150 + i * 5,
            y = H - 124 + jitter(i, 2) * 22 - i * 1.5,
            a = (jitter(i, 3) - 0.5) * 50;
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
              <rect
                width="72"
                height="44"
                rx="3"
                fill="#fffaf0"
                stroke={INK}
                strokeWidth="2.6"
              />
              <text
                x="36"
                y="20"
                textAnchor="middle"
                fontFamily={COND}
                fontWeight="700"
                fontSize="15"
                fill={RED}
              >
                HURRY
              </text>
              <path d="M14 30h44M14 36h30" stroke={INK} strokeWidth="1.6" />
            </g>
          );
        })}

        {/* the stamp's impression, red and a little worn, over the corner of the text */}
        <g
          transform={`translate(${W - 196} ${H - 178}) rotate(-14)`}
          filter="url(#worn)"
          fill="none"
          stroke={RED}
        >
          <circle r="118" strokeWidth="7" />
          <circle r="108" strokeWidth="2" />
          <circle r="70" strokeWidth="3" />
          <g
            fill={RED}
            stroke="none"
            fontFamily={COND}
            fontWeight="700"
            fontSize="21"
            letterSpacing="2.5"
            textAnchor="middle"
          >
            <text>
              <textPath href="#ring-top" startOffset="50%">
                DEPARTMENT OF HUMAN
              </textPath>
            </text>
            <text dy="17">
              <textPath href="#ring-base" startOffset="50%">
                ★ VERIFICATION ★
              </textPath>
            </text>
            <text y="-14" fontSize="30" letterSpacing="1">
              PROBABLY
            </text>
            <text y="20" fontSize="30" letterSpacing="1">
              HUMAN
            </text>
          </g>
          <path d="M-56 34H56M-56 -40H56" strokeWidth="3" />
        </g>

        {/* and the stamp itself, bouncing away: THWUMP */}
        <g transform={`translate(${W - 128} 300) rotate(16) scale(0.78)`}>
          <path
            d="M-60 70l-16 16M0 74v22M60 70l16 16"
            stroke={INK}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect
            x="-58"
            y="30"
            width="116"
            height="30"
            rx="6"
            fill={RED}
            stroke={INK}
            strokeWidth="4"
          />
          <rect
            x="-46"
            y="4"
            width="92"
            height="28"
            rx="5"
            fill="#cbc5b8"
            stroke={INK}
            strokeWidth="4"
          />
          <path
            d="M-12 4V-40h24V4"
            fill="#e2ddd1"
            stroke={INK}
            strokeWidth="4"
          />
          <ellipse
            cx="0"
            cy="-62"
            rx="30"
            ry="26"
            fill="#e2ddd1"
            stroke={INK}
            strokeWidth="4"
          />
          <path
            d="M-14 -72q8-8 18-6"
            fill="none"
            stroke={PAPER}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
        <text
          x={W - 120}
          y="412"
          textAnchor="middle"
          fontFamily={COND}
          fontWeight="700"
          fontSize="34"
          fill={INK}
          transform={`rotate(-8 ${W - 120} 412)`}
        >
          THWUMP!
        </text>

        {/* fine print */}
        <text fontFamily={MONO} fontSize="13" fill={INK}>
          <tspan x="448" y={H - 76}>
            Valid for 24 hours or until suspicious behavior resumes.
          </tspan>
          <tspan x="448" y={H - 58}>
            {`Fictional score · ${c.simulated ? "Simulated case" : "Inngest case"}`}
          </tspan>
        </text>
      </svg>
    );
  },
);
