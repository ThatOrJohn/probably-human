export function Seal() {
  return (
    <svg
      aria-hidden
      className="seal"
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
    >
      <defs>
        <path id="top" d="M15 60a45 45 0 0 1 90 0" />
        <path id="base" d="M9 60a51 51 0 0 0 102 0" />
      </defs>
      <circle cx="60" cy="60" r="56" strokeWidth="3" />
      <circle cx="60" cy="60" r="52.5" />
      <circle cx="60" cy="60" r="39" strokeWidth="2" />
      <g
        fill="currentColor"
        stroke="none"
        textAnchor="middle"
        fontFamily="Barlow Condensed"
        fontSize="12"
        letterSpacing="1.6"
      >
        <text>
          <textPath href="#top" startOffset="50%">
            DEPARTMENT OF
          </textPath>
        </text>
        <text>
          <textPath href="#base" startOffset="50%">
            HUMAN VERIFICATION
          </textPath>
        </text>
        <text x="14" y="61">
          ★
        </text>
        <text x="107" y="61">
          ★
        </text>
      </g>
      <g strokeWidth="3">
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} transform={`rotate(${15 * i} 60 60)`} d="M60 25v8" />
        ))}
      </g>
      <path
        d="M30 60Q60 25 90 60Q60 95 30 60Z"
        fill="var(--paper)"
        strokeWidth="3"
      />
      <circle cx="60" cy="60" r="13" fill="currentColor" />
      <circle cx="56" cy="55" r="4" fill="var(--paper)" />
    </svg>
  );
}

export function Robot() {
  return (
    <svg
      aria-hidden
      className="robot"
      viewBox="0 0 108 98"
      fill="var(--paper)"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g transform="rotate(8 54 51)">
        <path d="M49 25L43 10M36 7l-7-2M55 9l6-6M32 16l-5 2" fill="none" />
        <circle cx="43" cy="8" r="5" fill="var(--red)" />
        <rect x="8" y="42" width="90" height="23" rx="6" fill="var(--wall)" />
        <path d="M42 76v12h21V76M43 82h19M30 93l5-6h34l6 6" />
        <rect x="16" y="24" width="74" height="54" rx="10" fill="var(--wall)" />
        <rect x="16" y="24" width="67" height="54" rx="10" />
        <path
          d="M84 36l5-4m-5 10 5-4m-5 10 5-4m-5 10 5-4m-5 10 5-4m-5 10 5-4"
          strokeWidth="1.5"
        />
        {[35, 64].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="45" rx="9" ry="11" />
            <ellipse cx={x - 2} cy="46" rx="4.5" ry="7" fill="currentColor" />
            <path
              d={`M${x - 2} 46l-1-6 4 1Z`}
              fill="var(--paper)"
              stroke="none"
            />
          </g>
        ))}
        <rect x="35" y="61" width="29" height="9" rx="3" />
        <path d="M42 62v7m7-7v7m7-7v7" strokeWidth="2" />
      </g>
    </svg>
  );
}

export function Weather() {
  return (
    <svg
      aria-hidden
      width="32"
      height="30"
      viewBox="0 0 34 30"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="13" cy="13" r="6" fill="#fffaf0" />
      <path d="M13 1v3M1 13h3m1-8 2 2m14-2-2 2M5 21l2-2" />
      <path
        d="M12 26a5 5 0 0 1 0-10 8 8 0 0 1 15 1 4.5 4.5 0 0 1 0 9Z"
        fill="var(--paper)"
      />
    </svg>
  );
}

const drawings: Record<string, React.ReactNode> = {
  Pigeon: (
    <>
      <path d="M39 58v10h8m6-10v10h8M62 22l15 5-14 3" fill="var(--light)" />
      <path
        fill="var(--wall)"
        d="M6 52Q35 41 41 23a12 12 0 1 1 23 6Q76 78 17 56L4 60Z"
      />
      <circle cx="57" cy="22" r="3" fill="currentColor" />
      <path d="M48 36Q56 53 18 52ZM44 31q9 8 19 5M31 44l4 6M36 41l5 7" />
    </>
  ),
  "Library card": (
    <>
      <rect x="6" y="17" width="68" height="44" rx="4" fill="var(--light)" />
      <path d="M7 29h66M15 38h24m-24 7h17m15 8V38m5 15V38m8 15V38m5 15V38" />
    </>
  ),
  Mitten: (
    <path
      d="M25 65V54Q-2 27 17 29l8 9V17Q41-4 57 17Q64 33 53 55v10ZM26 54h27M29 33l6-5 7 5 7-5 7 5"
      fill="var(--red)"
    />
  ),
  "Hot breath": (
    <path d="M5 5l12 19-8 3q20 6 0 11l8 6-8 19M30 24Q65 26 60 11q-5-8-11 0M27 33h43M30 43Q72 41 62 59q-7 6-11-2" />
  ),
  "Seat belt buckle": (
    <g transform="rotate(20 40 36)">
      <path d="M32 45h16v25H32Z" fill="currentColor" />
      <rect x="18" y="9" width="44" height="46" rx="6" fill="var(--wall)" />
      <path d="M24 16h32v21H24Z" fill="var(--red)" />
      <path d="M30 44h20" />
    </g>
  ),
  "Ice cube": (
    <path
      fill="#fffaf0"
      d="M12 23L38 7l30 10v35L42 66 12 57ZM12 23l30 9 26-15M42 32v34M20 34v11m5-8v4"
    />
  ),
  "Steering wheel": (
    <>
      <circle cx="40" cy="36" r="30" strokeWidth="8" />
      <path d="M12 30h56L49 43l-9 21-8-21Z" fill="var(--wall)" />
      <circle cx="40" cy="36" r="8" fill="var(--paper)" />
    </>
  ),
  Cloud: (
    <path d="M19 50a11 11 0 0 1 1-22 17 17 0 0 1 33-1 12 12 0 1 1 3 23Z" />
  ),
  Envelope: <path d="M9 16h62v42H9ZM9 16l31 25 31-25" />,
  Water: <path fill="var(--wall)" d="M12 40q9-6 18 0t18 0 18 0l-5 21H17Z" />,
};
// The same four beats as each clerk objection, even if a different tile is tapped.
function Decoy({ name, step }: { name: string; step: number }) {
  if (name === "Envelope" && step >= 2)
    return (
      <>
        <path fill="var(--wall)" d="M9 30L40 6L71 30V63H9Z" />
        {step >= 3 && (
          <g transform="rotate(-6 40 35)">
            <path fill="var(--paper)" d="M16 7H64V54H16Z" />
            {step === 3 ? (
              <path d="M23 16h21m-21 7h33m-33 7h30m-30 7h18" />
            ) : (
              <text x="40" y="31" textAnchor="middle" fontFamily="Barlow Condensed"
                fontSize="21" fontWeight="700" stroke="none" fill="var(--red)">COO!</text>
            )}
          </g>
        )}
        <path fill="var(--light)" d="M9 30L40 48L71 30V63H9Z" />
        <path fill="var(--paper)" d="M9 63L40 43L71 63Z" />
      </>
    );
  if (name === "Cloud" && step >= 2)
    return (
      <g transform={step >= 3 ? "translate(0 -10)" : undefined}>
        {drawings.Cloud}
        <path d="M56 35l17 4-17 4Z" fill="#e9bb6d" />
        <circle cx="49" cy="32" r="2" fill="currentColor" />
        <path d="M18 41q10-9 19-6q-4 11-19 6Z" fill="var(--wall)" />
        {step >= 3 && <path className="rain" d="M15 55l-3 6m14-6-3 6m14-6-3 6m14-6-3 6m14-6-3 6" />}
        {step === 4 && <path fill="var(--red)" d="M23 63h34l-4 16H27ZM20 63h40" />}
      </g>
    );
  return (
    <>
      {drawings[name]}
      <path stroke="var(--red)" strokeWidth="6" d="M50 12l20 20m0-20L50 32" />
    </>
  );
}

export function Exhibit({
  name,
  disguised = false,
  reaction = 0,
}: {
  name: string;
  disguised?: boolean;
  reaction?: number;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 80 72"
      stroke="currentColor"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {reaction ? (
        <g className="decoy" key={reaction}>
          <Decoy name={name} step={reaction} />
        </g>
      ) : drawings[name]}
      {disguised && (
        <g fill="currentColor" strokeWidth="1.8">
          <path d="M35 16l36-5-1 3-34 5Zm7-2 1-10 18-2 3 10Z" />
          <path fill="var(--red)" d="M43 10l19-2 1 4-21 3Z" />
          <path d="M41 22l29-4q2 11-7 8l-3-5q0 10-10 7l-3-6Z" />
          <path d="M63 31q-4-4-9 1l-5 1q6 6 14 0 7 6 13-1-5 2-8-1t-5 0" />
        </g>
      )}
    </svg>
  );
}

export function Clerk({ item, count }: { item: string; count: number }) {
  return (
    <div className="desk" aria-hidden>
      <svg
        viewBox="0 0 320 140"
        fill="var(--paper)"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M2 134H318M5 129h310M36 128v-12h71v12M46 115l9-21h33l9 21Z"
          fill="var(--wall)"
        />
        <g className="stamp">
          <path d="M63 94V72Q36 44 71 44t9 28v22Z" fill="var(--red)" />
        </g>
        <path d="M113 129Q115 85 163 87T213 129Z" fill="var(--wall)" />
        <path d="M145 92l16 33 16-34M158 97l6 13 5-14" />
        <g className="head">
          <path d="M136 44q-17-40 27-37t32 58Z" fill="currentColor" />
          <path d="M132 42q-6 57 31 55 22-2 22-22 21 0 13-16-4-6-14 1V37Z" />
          <path d="M123 43l8-19 57 2 4 18Z" fill="var(--wall)" />
          <path d="M108 44h84" />
          <circle cx="132" cy="60" r="13" />
          <circle cx="162" cy="60" r="13" />
          <path d="M145 59h4m26-2 13-4M144 64q-18 14 3 12m1 9 14-4" />
          <path d="M128 61v3m30-3v3" strokeWidth="5" />
        </g>
        <path d="M122 102l-23 10 15 14h26M196 103l20 11-13 14h-25" />
        {Array.from({ length: Math.min(20, count) }, (_, i) => (
          <path
            key={i}
            d={`M${228 + (i % 3) * 3} ${122 - i * 4}h54v6h-54Z`}
            fill="var(--light)"
          />
        ))}
      </svg>
      <div className="evidence">
        <Exhibit name={item} />
      </div>
    </div>
  );
}
