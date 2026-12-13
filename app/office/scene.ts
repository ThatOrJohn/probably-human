// The Department of Human Verification, cut away from the side, drawn as a 1930s rubber-hose
// cartoon and driven by the case. Each floor is a stage of the real workflow:
//   roof     · weather desk: the balloon goes up while the weather is fetched
//   floor 2  · four inspectors (Exhibits, Meteorology, Patience, Stapling) and Gary from HR
//   floor 1  · reception slot, filing (the batched dossier), sweeping up hurry slips (debounce)
//   basement · the stamp vault: the stamp drops through the countdown; the shredder takes withdrawals
// The drawing is pure: the same Shot gives the same picture. Motion comes from `frame` (on twos,
// with line boil) and `t`, the seconds since the phase began.
import type { Ctx, Env, Layer, P } from "./vendor/core";
import {
  filmPrint,
  inkCel,
  INK,
  paintFills,
  schedule,
  type Part,
} from "./vendor/rubberHoseKit";
import {
  clerk,
  desk,
  ell,
  flat,
  form,
  G,
  gary,
  lines,
  mouth,
  paperStack,
  place,
  qb,
  rect,
  RED,
  reseed,
  slip,
  sm,
  solid,
  speed,
  tube,
  type ClerkPose,
} from "./kit";
import type { Phase } from "../case";

export const W = 1920,
  H = 1080;
const ROOF = 230,
  F2 = 500,
  F1 = 770,
  GROUND = 792,
  B0 = 1040;
const XL = 110,
  XR = 1644;

export type Desk = "answer" | "weather" | "patience" | "paperwork";
// a pool of light on whoever is on the clock: an ellipse in building coordinates
export type Spot = { x: number; y: number; rx: number; ry: number };
type Who =
  | "weather"
  | "balloon"
  | "exhibits"
  | "meteorology"
  | "patience"
  | "stapling"
  | "reception"
  | "filing"
  | "sweeper"
  | "winchA"
  | "winchB"
  | "holder";
// what each clerk does when nobody needs them
type Gag = "coffee" | "doze" | "paper" | "sleep" | "yoyo" | "plane" | "whistle";
const gags: Record<Who, Gag> = {
  weather: "coffee",
  balloon: "doze",
  exhibits: "paper",
  meteorology: "sleep",
  patience: "yoyo",
  stapling: "plane",
  reception: "whistle",
  filing: "doze",
  sweeper: "whistle",
  winchA: "paper",
  winchB: "doze",
  holder: "coffee",
};
export type Shot = {
  phase: Phase;
  t: number; // seconds since this phase began
  frame: number; // animation frame, 12 per second; boil and fidgets key off it
  still: boolean; // reduced motion: hold every pose, no boil, no grain change
  count: number; // hurry slips
  hurryAge: number; // seconds since the last hurry press (Infinity if none)
  reports: Desk[]; // inspections that have filed
  expedited: boolean;
  left: number; // stamp countdown, seconds remaining
};

// where each stage happens, for following the active floor on narrow screens
export const floors = {
  roof: [0, 0, W, ROOF + 22],
  inspectors: [0, ROOF, W, F2 + 22],
  reception: [0, F2 + 10, W, GROUND],
  vault: [0, GROUND - 10, W, H],
} as const;
export const focusFor = (phase: Phase): keyof typeof floors =>
  phase === "opening"
    ? "roof"
    : phase === "review"
      ? "inspectors"
      : phase === "countdown" || phase === "verified" || phase === "withdrawn"
        ? "vault"
        : "reception";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const atDesk = (p: Part[], cl: Part[], front: Part[]) => {
  p.push(...cl.slice(0, -2), ...front, ...cl.slice(-2));
};
// a deterministic scatter for piles of slips
const hash = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// Who the workflow is waiting on right now. Shared by the drawing and the station labels.
export const shift = (s: Shot): Record<Who, boolean> => {
  const { phase, t } = s,
    reviewing = phase === "review",
    counting = phase === "countdown",
    done = (d: Desk) => s.reports.includes(d);
  return {
    weather: phase === "opening",
    balloon: phase === "opening",
    exhibits: reviewing && !done("answer"),
    meteorology: reviewing && !done("weather"),
    patience: reviewing && (!done("patience") || s.hurryAge < 1.5),
    stapling: reviewing && !done("paperwork"),
    reception:
      phase === "ready" ||
      phase === "question" ||
      phase === "robot" ||
      (phase === "opening" && t < 1.6),
    filing: (reviewing && s.reports.length > 0) || (counting && t < 1.5),
    sweeper: phase !== "expired" && s.hurryAge < 3,
    winchA: counting || (phase === "verified" && t < 0.9),
    winchB: counting || (phase === "verified" && t < 0.9),
    holder: counting || (phase === "verified" && t <= 0.9),
  };
};

export type Tag = {
  id: string;
  name: string;
  x: number; // building coordinates of the label's top centre
  y: number;
  state: "working" | "done" | "idle" | "party";
  note: string; // what they are doing, in words
  via?: string; // the Inngest feature behind the work
};
// The station labels drawn over the picture, so you can read who is doing what.
export const roster = (s: Shot): Tag[] => {
  const on = shift(s),
    { phase, t } = s,
    done = (d: Desk) => s.reports.includes(d),
    party = phase === "verified" && t > 0.9,
    closed = phase === "expired";
  const tag = (
    id: string,
    name: string,
    x: number,
    y: number,
    working: boolean,
    busy: string,
    idle: string,
    via?: string,
    filed?: boolean,
  ): Tag =>
    party
      ? { id, name, x, y, state: "party", note: "celebrating" }
      : closed
        ? { id, name, x, y, state: "idle", note: "gone home" }
        : working
          ? { id, name, x, y, state: "working", note: busy, via }
          : filed
            ? { id, name, x, y, state: "done", note: "report filed · " + idle }
            : { id, name, x, y, state: "idle", note: idle };
  const desk = (d: Desk) => phase === "review" && done(d);
  const reception =
    phase === "ready"
      ? "waiting for your tick"
      : phase === "opening"
        ? "confiscating your checkmark"
        : phase === "question"
          ? "waiting for your answer"
          : "issuing a robot receipt";
  return [
    tag(
      "weather",
      "Weather desk",
      330,
      6,
      on.weather,
      "fetching the weather",
      "coffee break",
      "invoke · throttle",
    ),
    tag(
      "exhibits",
      "Exhibits",
      290,
      414,
      on.exhibits,
      "examining Exhibit A",
      "reading the paper",
      "fan-out · concurrency",
      desk("answer"),
    ),
    tag(
      "meteorology",
      "Meteorology",
      610,
      414,
      on.meteorology,
      "checking the weather",
      "asleep",
      "fan-out · concurrency",
      desk("weather"),
    ),
    tag(
      "patience",
      "Patience",
      950,
      414,
      on.patience,
      s.count ? "counting your hurry slips" : "measuring your patience",
      "yo-yo practice",
      "fan-out · concurrency",
      desk("patience"),
    ),
    tag(
      "stapling",
      "Stapling",
      1320,
      414,
      on.stapling,
      "stapling your paperwork",
      "paper planes",
      "fan-out · concurrency",
      desk("paperwork"),
    ),
    tag(
      "reception",
      "Reception",
      330,
      530,
      on.reception,
      reception,
      "whistling",
      phase === "question" ? "wait for event" : undefined,
    ),
    tag(
      "filing",
      "Filing",
      740,
      530,
      on.filing,
      "filing reports together",
      "dozing on the ladder",
      "batch",
    ),
    tag(
      "sweeper",
      "Hurry slips",
      1360,
      530,
      on.sweeper,
      s.count >= 18
        ? "buried in your hurry slips"
        : s.count >= 10
          ? "losing to your hurry slips"
          : s.count >= 5
            ? "sweeping, under formal complaint"
            : "sweeping up your hurry slips",
      "whistling",
      "debounce · priority",
    ),
    tag(
      "vault",
      "Stamp vault",
      760,
      806,
      on.winchA,
      phase === "countdown" ? "lowering the stamp" : "THWUMP",
      "on break",
      "sleep · cancel",
    ),
    tag(
      "shredder",
      "Shredder",
      1450,
      806,
      phase === "withdrawn",
      "shredding your application",
      "idle",
      "cancel",
    ),
  ];
};

export const scene = (s: Shot): { parts: Part[]; spots: Spot[] } => {
  const f = s.still ? 0 : s.frame,
    wig = (k: number) => (s.still ? 0 : Math.sin(f * 1.7 + k)),
    alt = (k = 0) => (s.still ? 0 : (Math.floor(f / 2) + k) % 2);
  reseed(1 + (s.still ? 0 : (f % 3) * 977)); // line boil: three drawings, cycled
  const { phase, t } = s;
  const live = phase !== "ready" && phase !== "expired";
  const reviewing = phase === "review";
  const done = (d: Desk) => s.reports.includes(d);
  const p: Part[] = [];
  const spots: Spot[] = [];

  // ------------------------------------------------ who is on the clock
  // Whoever the workflow is waiting on works flat out under a light. Everyone else goofs off.
  const counting = phase === "countdown";
  const cheering = phase === "verified" && t > 0.9;
  const on = shift(s);
  const papers: Partial<Record<Who, boolean>> = {
    exhibits: true,
    meteorology: true,
    patience: true,
    stapling: true,
    filing: true,
    weather: true,
  };
  const beat = (k: number) => (s.still ? 0 : (f + k) % 2 ? 1 : -1);
  // Z's rising off a sleeper; music notes off a whistler; steam off a cup
  const zzz = (at: P, sc: number) => {
    for (let k = 0; k < 3; k++) {
      const ph = (((s.still ? 0 : f) / 24 + k / 3) % 1) as number,
        z = (8 + ph * 12) * sc * 1.6,
        x = at[0] + ph * 50 * sc,
        y = at[1] - ph * 90 * sc;
      p.push(
        lines([
          {
            pts: [
              [x, y],
              [x + z, y],
              [x, y + z],
              [x + z, y + z],
            ],
            w: 3,
          },
        ]),
      );
    }
  };
  const notes = (at: P, sc: number) => {
    for (let k = 0; k < 2; k++) {
      const ph = ((s.still ? 0 : f) / 18 + k / 2) % 1,
        x = at[0] + (30 + ph * 40) * sc + Math.sin(ph * 9) * 6,
        y = at[1] - ph * 80 * sc;
      p.push(
        solid([[ell(x, y, 6, 5, -0.4, 10), INK]], 2, [
          {
            pts: [
              [x + 5, y],
              [x + 5, y - 20],
              [x + 13, y - 14],
            ],
            w: 2.6,
          },
        ]),
      );
    }
  };
  const steam = (at: P) => {
    const ph = s.still ? 0 : (f % 12) / 12;
    p.push(
      lines(
        [0, 12].map((dx) => ({
          pts: qb(
            [at[0] + dx, at[1]],
            [at[0] + dx + (ph > 0.5 ? 8 : -8), at[1] - 14],
            [at[0] + dx, at[1] - 28],
          ),
          w: 2.2,
        })),
      ),
    );
  };
  // the paper plane: one stapler's worth of boredom, looping round floor 2
  const plane = (c: P, rx: number, ry: number) => {
    const a = (s.still ? 0.8 : f * 0.11) % (Math.PI * 2),
      x = c[0] + Math.cos(a) * rx,
      y = c[1] + Math.sin(a) * ry,
      dir = -Math.sin(a) * rx >= 0 ? 1 : -1;
    const pts: P[] = [
      [x + dir * 34, y],
      [x - dir * 26, y - 14],
      [x - dir * 14, y],
      [x - dir * 26, y + 10],
    ];
    p.push(
      solid([[pts, G.white]], 2.4, [
        {
          pts: [
            [x + dir * 34, y],
            [x - dir * 14, y],
          ],
          w: 1.8,
        },
      ]),
    );
  };
  // A clerk: their working pose when on the clock, a gag when not, a cheer on a verdict.
  const act = (
    who: Who,
    o: P,
    sc: number,
    pose: ClerkPose,
    behind = false,
  ): Part[] => {
    const lean = pose.lean ?? 0;
    const L = (pts: P[]) => place(pts, o, sc, lean);
    const head = L([[4, -176]])[0];
    // after the verdict the holder is busy holding up your certificate
    if (who === "holder" && phase === "verified")
      return clerk(o, sc, pose, behind);
    if (on[who] && who !== "holder") {
      // frantic: hands on ones, sweat, papers flying off the desk, effort lines by the head
      const hands = pose.hands.map(([x, y], i) => [
        x + beat(i) * 6,
        y + beat(i + 1) * 12,
      ]) as [P, P];
      const parts = clerk(o, sc, { ...pose, hands, sweat: true }, behind);
      const extra: Part[] = [];
      if (papers[who])
        for (let k = 0; k < 2; k++) {
          const ph = s.still ? 0.4 : ((f + k * 6) % 12) / 12,
            side = k ? 1 : -1;
          extra.push(
            slip(
              [
                o[0] + side * (50 + ph * 60) * sc,
                o[1] - (150 + ph * 130 - ph * ph * 100) * sc,
              ],
              ph * 7 * side,
              0.7,
            ),
          );
        }
      extra.push(
        lines(
          [-1, 1].map((side) => ({
            pts: [
              [head[0] + side * 52 * sc, head[1] - 20 * sc - beat(0) * 4],
              [head[0] + side * 66 * sc, head[1] - 34 * sc - beat(0) * 4],
            ] as P[],
            w: 3,
          })),
        ),
      );
      spots.push({
        x: o[0],
        y: o[1] - 120 * sc,
        rx: 120 * sc + 70,
        ry: 150 * sc + 50,
      });
      return [...parts.slice(0, -2), ...extra, ...parts.slice(-2)];
    }
    if (on[who]) {
      spots.push({ x: o[0], y: o[1] - 120 * sc, rx: 150, ry: 150 });
      return clerk(o, sc, pose, behind);
    }
    if (cheering && who !== "holder")
      return clerk(
        o,
        sc,
        {
          ...pose,
          hands: [
            [-56 + beat(0) * 6, -236],
            [56 - beat(0) * 6, -236],
          ],
          handAng: [-2, -1.1],
          mouth: "grin",
          brows: "up",
          eyes: "open",
          tilt: 0,
          sweat: false,
        },
        behind,
      );
    const gag: Gag = phase === "expired" ? "sleep" : gags[who];
    const breathe = s.still ? 0 : Math.sin(f * 0.26) * 0.04;
    if (gag === "sleep" || gag === "doze") {
      const parts = clerk(
        o,
        sc,
        {
          ...pose,
          ...(gag === "sleep"
            ? {
                hands: [
                  [-40, -98],
                  [36, -96],
                ] as [P, P],
              }
            : {}),
          eyes: "shut",
          mouth: "o",
          brows: "flat",
          tilt: (gag === "sleep" ? 0.42 : 0.26) + breathe,
          sweat: false,
        },
        behind,
      );
      zzz([head[0] + 30 * sc, head[1] - 40 * sc], sc);
      return parts;
    }
    if (gag === "whistle") {
      notes([head[0] + 10 * sc, head[1] - 30 * sc], sc);
      return clerk(
        o,
        sc,
        { ...pose, mouth: "o", brows: "up", eyes: "shut", sweat: false },
        behind,
      );
    }
    if (gag === "coffee") {
      const parts = clerk(
        o,
        sc,
        {
          ...pose,
          hands: [
            [-14, -146],
            [36, -96],
          ],
          handAng: [-0.3, 0.3],
          eyes: "shut",
          mouth: "flat",
          brows: "up",
          sweat: false,
        },
        behind,
      );
      const cup = L(rect(-34, -172, -6, -142));
      steam(L([[-26, -180]])[0]);
      return [
        ...parts.slice(0, -2),
        solid([[cup, G.white]], 2.6, [
          { pts: L(ell(-36, -158, 8, 8, 0, 12)), w: 2.4, closed: true },
        ]),
        ...parts.slice(-2),
      ];
    }
    if (gag === "paper") {
      // the morning paper, held up over the face; every few seconds it dips so he can check on us
      const peek = !s.still && f % 60 < 12 ? 30 : 0;
      const parts = clerk(
        o,
        sc,
        {
          ...pose,
          hands: [
            [-66, -158 + peek],
            [70, -158 + peek],
          ],
          grip: [0, Math.PI],
          look: 1,
          sweat: false,
        },
        behind,
      );
      const y0 = -216 + peek,
        y1 = -126 + peek;
      const sheet = solid([[L(rect(-62, y0, 66, y1)), G.white]], 3, [
        {
          pts: L([
            [2, y0],
            [2, y1],
          ]),
          w: 1.6,
        },
        {
          pts: L([
            [-52, y0 + 14],
            [-8, y0 + 14],
          ]),
          w: 6,
        },
        {
          pts: L([
            [12, y0 + 14],
            [56, y0 + 14],
          ]),
          w: 6,
        },
        ...[0, 1, 2, 3].flatMap((k) => [
          {
            pts: L([
              [-52, y0 + 34 + k * 12],
              [-10, y0 + 34 + k * 12],
            ]),
            w: 2,
          },
          {
            pts: L([
              [12, y0 + 34 + k * 12],
              [56, y0 + 34 + k * 12],
            ]),
            w: 2,
          },
        ]),
      ]);
      return [...parts.slice(0, -2), sheet, ...parts.slice(-2)];
    }
    if (gag === "yoyo") {
      const hand: P = [48, -112],
        drop = s.still ? 50 : 40 + Math.abs(Math.sin(f * 0.35)) * 60;
      const parts = clerk(
        o,
        sc,
        {
          ...pose,
          hands: [[-40, -100], hand],
          handAng: [Math.PI * 0.9, 0.2],
          look: 1,
          mouth: "flat",
          brows: "flat",
          sweat: false,
        },
        behind,
      );
      const [h, b] = L([hand, [hand[0] + 4, hand[1] + drop]]);
      return [
        ...parts,
        lines([{ pts: [h, b], w: 1.8 }]),
        solid([[ell(b[0], b[1], 9, 9, 0, 14), RED]], 2.4, [
          {
            pts: [
              [b[0] - 6, b[1]],
              [b[0] + 6, b[1]],
            ],
            w: 1.6,
          },
        ]),
      ];
    }
    // plane: he throws them; the plane loops the room
    plane([o[0] - 90, o[1] - 205 * sc], 200, 26);
    return clerk(
      o,
      sc,
      {
        ...pose,
        hands: [
          [-40, -100],
          [50, -210 + beat(0) * 6],
        ],
        handAng: [Math.PI * 0.9, -1.2],
        look: -1,
        mouth: "grin",
        brows: "up",
        sweat: false,
      },
      behind,
    );
  };

  // ------------------------------------------------ sky, sun, street, earth
  p.push(flat(rect(0, 0, W, GROUND), G.sky));
  // a distant city on both sides of the cutaway: pale and thin-lined, so the cutaway stays in front
  (
    [
      [0, 52, 610],
      [44, 96, 680],
      [1672, 1736, 640],
      [1730, 1800, 560],
      [1796, 1858, 610],
      [1852, 1920, 520],
    ] as [number, number, number][]
  ).forEach(([x0, x1, top], i) =>
    p.push(
      solid([[rect(x0, top, x1, GROUND), i % 2 ? G.wall : G.light]], 2.4, [
        ...Array.from(
          { length: Math.floor((GROUND - top - 30) / 34) },
          (_, r) =>
            [0, 1].map((c) => ({
              pts: rect(
                x0 + 12 + c * ((x1 - x0) / 2 - 4),
                top + 20 + r * 34,
                x0 + 4 + (c + 1) * ((x1 - x0) / 2 - 4),
                top + 36 + r * 34,
              ),
              w: 1.8,
              closed: true,
              col: G.dark,
            })),
        ).flat(),
      ]),
    ),
  );
  // three clouds drifting right on the wind that blows the hurry slips
  const cloud = (cx: number, cy: number, sc: number): Part => {
    const pts: P[] = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2,
        top = Math.sin(a) < 0,
        bump = top ? 0.28 * Math.abs(Math.sin(a * 3.5)) : 0,
        r = 1 + bump;
      return [
        cx + Math.cos(a) * 90 * sc * r,
        cy + Math.min(Math.sin(a) * 34 * sc * r, 16 * sc),
      ];
    });
    return solid([[sm(pts, true, 2), G.white]], 3.2, [
      {
        pts: qb(
          [cx - 40 * sc, cy + 4 * sc],
          [cx - 20 * sc, cy - 10 * sc],
          [cx, cy + 2 * sc],
        ),
        w: 2.2,
      },
    ]);
  };
  (
    [
      [380, 70, 0.8],
      [980, 96, 0.5],
      [1500, 48, 0.9],
    ] as [number, number, number][]
  ).forEach(([x, y, sc], i) => {
    const span = W + 400,
      cx = ((x + (s.still ? 0 : f * (0.5 + i * 0.2))) % span) - 200;
    p.push(cloud(cx, y, sc));
  });
  const sun: P = [120, 96],
    spin = s.still ? 0 : f * 0.03;
  p.push(
    lines(
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.13 + spin;
        return {
          pts: [
            [sun[0] + Math.cos(a) * 70, sun[1] + Math.sin(a) * 70],
            [sun[0] + Math.cos(a) * 90, sun[1] + Math.sin(a) * 90],
          ] as P[],
          w: 5,
        };
      }),
    ),
  );
  const sunGrin =
    phase === "verified"
      ? 38
      : phase === "withdrawn" || phase === "expired"
        ? 4
        : 30;
  p.push(
    solid([[ell(sun[0], sun[1], 62, 62), G.white]], 4, [
      { pts: ell(sun[0] - 18, sun[1] - 8, 5, 8, 0, 12), w: 4, closed: true },
      { pts: ell(sun[0] + 18, sun[1] - 8, 5, 8, 0, 12), w: 4, closed: true },
      {
        pts: qb(
          [sun[0] - 24, sun[1] + 18],
          [sun[0], sun[1] + sunGrin],
          [sun[0] + 24, sun[1] + 18],
        ),
        w: 4,
      },
    ]),
  );
  p.push(flat(rect(0, GROUND, W, H), G.earth));
  p.push(
    solid(
      [
        [rect(0, GROUND - 8, XL, GROUND + 8), G.mid],
        [rect(XR, GROUND - 8, W, GROUND + 8), G.mid],
      ],
      3,
    ),
  );
  [
    [40, 880],
    [70, 990],
    [1700, 900],
    [1820, 1010],
    [1760, 1060],
    [30, 1050],
  ].forEach(([x, y], i) =>
    p.push(
      solid(
        [[ell(x, y, 10 + (i % 3) * 3, 6 + (i % 2) * 2, 0.3 * i, 14), G.deep]],
        2.4,
      ),
    ),
  );
  // ------------------------------------------------ walls, floors, slabs
  (
    [
      [ROOF + 22, F2, G.wall],
      [F2 + 22, F1, G.light],
      [GROUND, B0, G.mid],
    ] as [number, number, string][]
  ).forEach(([y0, y1, col]) => p.push(flat(rect(XL, y0, XR, y1), col)));
  (
    [
      [F2, G.mid],
      [F1, G.wall],
    ] as [number, string][]
  ).forEach(([y, col]) =>
    p.push(
      solid([[rect(XL, y - 70, XR, y), col]], 0, [
        {
          pts: [
            [XL, y - 70],
            [XR, y - 70],
          ],
          w: 3.4,
        },
      ]),
    ),
  );
  p.push(
    lines(
      Array.from({ length: 9 }, (_, i) => ({
        pts: [
          [XL, GROUND + 28 * (i + 1)],
          [XR, GROUND + 28 * (i + 1)],
        ] as P[],
        w: 1.8,
        col: G.dark,
      })),
    ),
  );
  [ROOF, F2, F1, B0].forEach((y) => {
    const th = y === B0 ? 40 : 22;
    p.push(
      solid(
        [[rect(XL - 16, y, XR + 16, y + th), G.deep]],
        3.6,
        Array.from({ length: 42 }, (_, i) => ({
          pts: [
            [XL - 6 + i * 38, y + th - 2],
            [XL + 12 + i * 38, y + 2],
          ] as P[],
          w: 2,
          col: G.dark,
        })),
      ),
    );
  });
  [
    [XL - 16, XL + 6],
    [XR - 6, XR + 16],
  ].forEach(([x0, x1]) =>
    p.push(solid([[rect(x0, ROOF, x1, B0 + 40), G.deep]], 3.6)),
  );
  p.push(
    solid(
      [
        [rect(XL - 16, ROOF - 26, XL + 10, ROOF), G.deep],
        [rect(XR - 10, ROOF - 26, XR + 16, ROOF), G.deep],
      ],
      3.4,
    ),
  );
  // ------------------------------------------------ the lamps and the walls
  // Every pool of light hangs from a lamp. A lamp is lit while the clerk under it is on the clock.
  const lamp = (x: number, y0: number, len: number, lit: boolean) => {
    const sw = s.still ? 0 : Math.sin(f * 0.15 + x * 0.01) * 0.05,
      at = (dx: number, dy: number): P => [
        x + dx * Math.cos(sw) - dy * Math.sin(sw),
        y0 + dx * Math.sin(sw) + dy * Math.cos(sw),
      ];
    p.push(lines([{ pts: [at(0, 0), at(0, len)], w: 2.4 }]));
    const bulb = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 9) * Math.PI;
      return at(Math.cos(a) * 10, len + 22 + Math.sin(a) * 11);
    });
    p.push(
      solid(
        [
          [bulb, lit ? G.white : G.mid],
          [
            [at(-7, len), at(7, len), at(26, len + 24), at(-26, len + 24)],
            G.deep,
          ],
        ],
        3,
        lit
          ? [-1, -0.35, 0.35, 1].map((k) => ({
              pts: [at(k * 22, len + 42), at(k * 34, len + 56)] as P[],
              w: 2.6,
            }))
          : [],
      ),
    );
  };
  lamp(548, F2 + 22, 30, on.reception);
  lamp(1440, F2 + 22, 30, on.sweeper);
  lamp(220, GROUND, 24, counting || phase === "verified");
  // floor 2: the wall calendar, a red ring round the day the stamp comes down
  p.push(
    solid(
      [
        [rect(456, 300, 512, 372), G.white],
        [rect(456, 300, 512, 314), G.deep],
      ],
      3,
      [
        ...[0, 1, 2].map((r) => ({
          pts: [
            [462, 328 + r * 14],
            [506, 328 + r * 14],
          ] as P[],
          w: 1.6,
        })),
        ...[0, 1, 2].map((c) => ({
          pts: [
            [470 + c * 14, 322],
            [470 + c * 14, 364],
          ] as P[],
          w: 1.6,
        })),
        {
          pts: ell(491, 349, 9, 7, -0.2, 12),
          w: 2.6,
          closed: true,
          col: RED,
        },
      ],
    ),
  );
  // Employee of the Month, every month: Gary, hung on a nail
  p.push(
    lines([
      {
        pts: [
          [784, 296],
          [820, 270],
          [856, 296],
        ],
        w: 1.8,
      },
    ]),
  );
  p.push(
    solid(
      [
        [rect(776, 294, 864, 394), G.deep],
        [rect(786, 304, 854, 384), G.light],
        [rect(804, 398, 836, 408), G.brass],
      ],
      3,
    ),
  );
  p.push(...gary([828, 380], 0.3, "salute"));
  p.push(solid([[ell(820, 270, 3.5, 3.5, 0, 8), INK]], 1.6));
  // ------------------------------------------------ the riser and its branches
  const riser: P[] = sm(
    [
      [440, ROOF - 16],
      [1640, ROOF - 16],
      [1740, ROOF - 16],
      [1760, ROOF + 10],
      [1760, 420],
      [1760, 760],
      [1760, 980],
      [1730, 1000],
      [1600, 1000],
    ],
    false,
    8,
  );
  p.push(...tube(riser, 13, [0.1, 0.3, 0.5, 0.7, 0.9]));
  // the inspection window: a capsule shows while the form is in transit
  p.push(
    solid([[rect(1738, 640, 1782, 720), G.white, 0.9]], 3.4, [
      { pts: rect(1748, 652, 1772, 708), w: 3, closed: true },
    ]),
  );
  // ------------------------------------------------ the post: what the tubes are carrying right now
  // Every hand-off in the workflow goes by tube. A capsule shoots along the real route as a bulge
  // in the pipe (the cartoon lump), then pops out of the receiver at the far end.
  const recTube: P[] = sm(
    [
      [428, F1 - 186],
      [428, ROOF + 40],
      [434, ROOF + 2],
      [460, ROOF - 16],
      [520, ROOF - 16],
    ],
    false,
    8,
  );
  p.push(...tube(recTube, 13, [0.25, 0.55]));
  p.push(mouth([428, F1 - 214], Math.PI / 2, 0.66));
  const branchF2: P[] = [
      [1760, 272],
      [1400, 272],
      [1130, 276],
    ],
    branchF1: P[] = [
      [1760, 570],
      [1540, 572],
    ];
  const down = (y0: number, y1: number): P[] => [
    [1760, y0],
    [1760, y1],
  ];
  const routes = {
    // reception posts your answer up, over the roof and down to the inspectors
    toInspectors: [
      ...recTube,
      [1700, ROOF - 16],
      [1748, ROOF - 10],
      ...down(240, 272).slice(1),
      ...branchF2.slice(1),
    ] as P[],
    // the inspected file goes down to the vault
    toVault: [
      ...[...branchF2].reverse(),
      ...down(272, 990),
      [1730, 1000],
      [1600, 1000],
    ] as P[],
    // every hurry slip is posted down to the sweeper
    toSweeper: [...down(ROOF - 8, 570), ...branchF1.slice(1)] as P[],
  };
  const travel = (path: P[], k: number): { at: P; dir: P } => {
    const lens = path
        .slice(1)
        .map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1])),
      total = lens.reduce((a, b) => a + b, 0);
    let d = clamp(k) * total;
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i] || i === lens.length - 1) {
        const a = path[i],
          b = path[i + 1],
          u = lens[i] ? Math.min(1, d / lens[i]) : 0,
          l = lens[i] || 1;
        return {
          at: [lerp(a[0], b[0], u), lerp(a[1], b[1], u)],
          dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        };
      }
      d -= lens[i];
    }
    return { at: path[0], dir: [1, 0] };
  };
  const capsule = (c: P, a: number, sc = 1): Part =>
    solid(
      [
        [place(sm(rect(-20, -9, 20, 9), true, 2), c, sc, a), G.brass],
        [place(rect(-4, -9.5, 6, 9.5), c, sc, a), RED],
      ],
      2.6,
    );
  const posts: { path: P[]; k: number; small?: boolean }[] = [];
  if (reviewing && t < 1) posts.push({ path: routes.toInspectors, k: ease(t) });
  if ((counting && t < 1) || (phase === "withdrawn" && t < 0.6))
    posts.push({
      path: routes.toVault,
      k: ease(counting ? t : t / 0.6),
    });
  if (live && s.hurryAge < 0.6)
    posts.push({
      path: routes.toSweeper,
      k: ease(s.hurryAge / 0.6),
      small: true,
    });
  let windowed = false;
  for (const { path, k, small } of posts) {
    const { at, dir } = travel(path, k),
      a = Math.atan2(dir[1], dir[0]),
      r = small ? 16 : 20;
    if (at[0] === 1760 && at[1] > 640 && at[1] < 720) windowed = true;
    p.push(speed([at[0] - dir[0] * 110, at[1] - dir[1] * 110], at, 3, 9));
    p.push(
      solid([[ell(at[0], at[1], r + 6, r, a, 20), G.brass]], 3.4, [
        ...[-1, 1].map((side) => ({
          pts: [
            [
              at[0] + dir[0] * side * (r + 12) - dir[1] * 16,
              at[1] + dir[1] * side * (r + 12) + dir[0] * 16,
            ],
            [
              at[0] + dir[0] * side * (r + 12) + dir[1] * 16,
              at[1] + dir[1] * side * (r + 12) - dir[0] * 16,
            ],
          ] as P[],
          w: 2.2,
        })),
      ]),
    );
  }
  // what pops out of the receivers: drawn last, over the floor it lands on
  const pops: Part[] = [];
  const toss = (from: P, to: P, k: number, lift: number): P => [
    lerp(from[0], to[0], k),
    lerp(from[1], to[1], k) - Math.sin(Math.PI * k) * lift,
  ];
  if (counting && t >= 1 && t < 1.6) {
    const k = (t - 1) / 0.6;
    pops.push(
      capsule(toss([1555, 1007], [1000, B0 - 74], k, 40), -k * 9, 1.1),
    );
  }
  if (phase === "withdrawn" && t >= 0.6 && t < 1) {
    const k = (t - 0.6) / 0.4;
    pops.push(
      capsule(toss([1555, 1007], [1450, B0 - 140], k, 60), -k * 6, 1.1),
    );
  }
  if (live && s.hurryAge >= 0.6 && s.hurryAge < 1.1) {
    const k = (s.hurryAge - 0.6) / 0.5;
    pops.push(slip(toss([1500, 589], [1300, F1 - 20], k, 50), k * 5, 0.9));
  }
  if (windowed)
    p.push(
      solid(
        [
          [
            sm(
              [
                [1752, 660],
                [1768, 660],
                [1770, 700],
                [1750, 700],
              ],
              true,
              3,
            ),
            RED,
          ],
        ],
        2.6,
      ),
    );
  p.push(
    ...tube(
      sm(
        [
          [1760, 272],
          [1400, 272],
          [1160, 272],
          [1130, 276],
        ],
        false,
        6,
      ),
      13,
      [0.3, 0.6],
    ),
  );
  p.push(mouth([1124, 278], Math.PI * 0.86, 0.7));
  p.push(
    ...tube(
      sm(
        [
          [1760, 570],
          [1600, 570],
          [1540, 572],
        ],
        false,
        6,
      ),
      15,
      [0.5],
    ),
  );
  p.push(mouth([1530, 574], Math.PI * 0.85, 0.75));
  p.push(mouth([1590, 1002], Math.PI * 0.95, 0.8));

  // ================================================ ROOF · the weather desk
  const fetching = phase === "opening";
  // a brass spyglass: eyepiece at his eye, stepped draw tubes, banded barrel, glass at the far end.
  // Built along its own axis (u from the eyepiece toward the sky, v across) and swung about the eye.
  const tele = -2.62 + (fetching ? wig(1) * 0.06 : 0),
    eye: P = [322, 88],
    ax: P = [Math.cos(tele), Math.sin(tele)],
    along = (u: number, v: number): P => [
      eye[0] + ax[0] * u - ax[1] * v,
      eye[1] + ax[1] * u + ax[0] * v,
    ],
    seg = (u0: number, u1: number, h0: number, h1 = h0): P[] => [
      along(u0, -h0),
      along(u1, -h1),
      along(u1, h1),
      along(u0, h0),
    ];
  const glass = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return along(98 + Math.cos(a) * 3.5, Math.sin(a) * 12);
  });
  const spyglass = solid(
    [
      [seg(50, 92, 10, 13), G.brass],
      [seg(18, 52, 8), G.brass],
      [seg(0, 20, 5), G.brass],
      [seg(14, 19, 7), G.dark],
      [seg(46, 52, 11), G.dark],
      [seg(90, 98, 15), G.dark],
      [glass, G.white],
    ],
    3,
    [
      { pts: [along(56, -6), along(86, -8)], w: 2.4, col: G.white },
      { pts: [along(22, -4.5), along(42, -4.5)], w: 2, col: G.white },
    ],
  );
  // its tripod: three legs planted on the desk, the head cradling the barrel wherever it swings
  const head = along(44, -12),
    tripod = solid(
      [
        ...([240, 292, 266] as number[]).map(
          (x, i) =>
            [
              [
                [head[0] - 3, head[1]],
                [head[0] + 3, head[1]],
                [x + 3, ROOF - 86],
                [x - 3, ROOF - 86],
              ],
              i === 2 ? G.deep : G.dark,
            ] as [P[], string],
        ),
        [ell(head[0], head[1], 7, 7, 0, 12), G.deep],
      ],
      2.6,
    );
  atDesk(
    p,
    act(
      "weather",
      [330, ROOF - 34],
      0.62,
      {
        hands: [
          [-81, -213],
          [-44, -192],
        ],
        handAng: [-2.5, -2.3],
        look: -1,
        mouth: fetching ? "o" : "flat",
        brows: fetching ? "up" : "cross",
        hat: "bowler",
        vest: G.deep,
      },
      true,
    ),
    [...desk(220, ROOF - 86, 200, 86), tripod, spyglass],
  );
  // the balloon: tethered low until the case opens, then it goes up on its string
  const rise =
    phase === "ready" || phase === "robot" ? 0 : fetching ? ease(t / 2.4) : 1;
  const bc: P = [
    760 + (s.still ? 0 : Math.sin(f * 0.4) * 6),
    lerp(ROOF - 162, -140, rise),
  ];
  const hand: P = [764, ROOF - 92];
  p.push(
    lines([
      {
        pts: qb(
          hand,
          [hand[0] - 30, lerp(hand[1], bc[1] + 120, 0.5)],
          [bc[0] - 2, bc[1] + 66],
        ),
        w: 2.4,
      },
    ]),
  );
  p.push(
    solid(
      [
        [
          sm(
            [
              [bc[0] - 58, bc[1]],
              [bc[0] - 40, bc[1] - 48],
              [bc[0], bc[1] - 62],
              [bc[0] + 44, bc[1] - 46],
              [bc[0] + 60, bc[1]],
              [bc[0] + 30, bc[1] + 44],
              [bc[0], bc[1] + 62],
              [bc[0] - 30, bc[1] + 44],
            ],
            true,
            5,
          ),
          RED,
        ],
        [ell(bc[0] - 26, bc[1] - 28, 9, 15, -0.6, 14), G.white],
      ],
      4,
    ),
  );
  p.push(
    solid(
      [
        [
          sm(
            [
              [bc[0] - 8, bc[1] + 60],
              [bc[0] + 8, bc[1] + 60],
              [bc[0], bc[1] + 70],
            ],
            true,
            2,
          ),
          INK,
        ],
      ],
      2.4,
    ),
  );
  // the junior clerk holding the string: lifted onto his toes as it rises
  p.push(
    ...act(
      "balloon",
      [
        764,
        ROOF - 4 - (fetching ? Math.sin(Math.PI * clamp(t / 2.4)) * 30 : 0),
      ],
      0.34,
      {
        hands: [
          [-6, -230],
          [12, -234],
        ],
        handAng: [-1.7, -1.4],
        mouth: fetching ? "yell" : "flat",
        brows: "up",
        hat: "visor",
        sweat: fetching,
      },
    ),
  );
  // the anemometer: its cups swap sides every other frame while it spins
  const cupFlip = live ? alt() : 0;
  p.push(
    lines([
      {
        pts: [
          [1460, ROOF],
          [1460, ROOF - 120],
        ],
        w: 7,
      },
      {
        pts: [
          [1410, ROOF - 120],
          [1510, ROOF - 120],
        ],
        w: 5,
      },
    ]),
  );
  [1404, 1516].forEach((x, i) =>
    p.push(
      solid(
        [
          [
            ell(x, ROOF - 118 + ((i + cupFlip) % 2 ? -6 : 6), 14, 10, 0, 14),
            INK,
          ],
        ],
        2.4,
      ),
    ),
  );
  if (live)
    p.push(
      lines([
        {
          pts: qb([1400, ROOF - 150], [1460, ROOF - 170], [1520, ROOF - 150]),
          w: 2.4,
        },
        {
          pts: qb([1410, ROOF - 92], [1460, ROOF - 76], [1510, ROOF - 92]),
          w: 2.4,
        },
      ]),
    );
  // hurry slips blowing off the roof, drifting with the wind
  const blown = Math.min(s.count, 8);
  for (let i = 0; i < blown; i++) {
    const x = 980 + ((hash(i, 1) * 640 + (s.still ? 0 : f * (6 + i))) % 660),
      y = 40 + hash(i, 2) * 120 + wig(i) * 8;
    p.push(slip([x, y], hash(i, 3) * 3 + wig(i + 2) * 0.3, 0.9));
  }

  // ================================================ FLOOR 2 · the four inspectors
  const dTop = F2 - 96,
    back = dTop + 52,
    work = (k: number): number => (reviewing ? wig(k) * 8 : 0);
  // EXHIBITS
  const exhibitPose: ClerkPose = {
    hands: [
      [60, -150 + work(1)],
      [-50, -110],
    ],
    handAng: [-0.4, 0.2],
    look: 1,
    mouth: done("answer") ? "grin" : "flat",
    brows: reviewing ? "cross" : "flat",
    glasses: true,
  };
  const mag = reviewing ? work(1) : 0;
  atDesk(p, act("exhibits", [290, back], 0.8, exhibitPose), [
    ...desk(170, dTop, 250),
    solid(
      [
        [
          sm(
            [
              [352, dTop],
              [348, dTop - 52],
              [370, dTop - 64],
              [396, dTop - 64],
              [414, dTop - 52],
              [410, dTop],
            ],
            true,
            4,
          ),
          G.white,
          0.85,
        ],
      ],
      3.2,
      [
        {
          pts: [
            [358, dTop - 46],
            [404, dTop - 46],
          ],
          w: 4,
          col: RED,
        },
      ],
    ),
    // the magnifier stands on a weighted foot, so it waits on the desk when nobody is looking
    solid(
      [
        [
          sm(
            [
              [314, dTop],
              [318, dTop - 10],
              [342, dTop - 10],
              [346, dTop],
            ],
            true,
            3,
          ),
          G.deep,
        ],
      ],
      3,
    ),
    lines([
      {
        pts: [
          [330, dTop - 8],
          [340, dTop - 40 + mag],
        ],
        w: 6,
      },
      {
        pts: [
          [340, dTop - 40 + mag],
          [356, dTop - 70 + mag],
        ],
        w: 10,
      },
    ]),
    solid([[ell(372, dTop - 108 + mag, 38, 38, 0, 28), G.white, 0.55]], 4.5, [
      { pts: ell(372, dTop - 108 + mag, 44, 44, 0, 30), w: 8, closed: true },
      {
        pts: qb(
          [358, dTop - 136 + mag],
          [348, dTop - 126 + mag],
          [348, dTop - 112 + mag],
        ),
        w: 3,
        col: G.white,
      },
    ]),
  ]);
  // METEOROLOGY: the needle swings while he taps it
  const needle = reviewing && !done("weather") ? -0.45 + wig(2) * 0.5 : -0.45;
  atDesk(
    p,
    act(
      "meteorology",
      [610, back],
      0.8,
      {
        hands: [
          [60, -110 + work(3)],
          [-50, -100],
        ],
        handAng: [-0.6, 0.4],
        look: 1,
        mouth: done("weather") ? "grin" : reviewing ? "o" : "flat",
        brows: reviewing ? "up" : "flat",
        vest: G.deep,
      },
      true,
    ),
    [
      ...desk(520, dTop, 250),
      solid(
        [
          [ell(700, dTop - 58, 54, 54, 0, 30), G.white],
          [rect(674, dTop - 8, 726, dTop), G.dark],
        ],
        4,
        [
          ...Array.from({ length: 9 }, (_, i) => {
            const a = Math.PI * (1.1 + i * 0.1);
            return {
              pts: [
                [700 + Math.cos(a) * 46, dTop - 58 + Math.sin(a) * 46],
                [700 + Math.cos(a) * 36, dTop - 58 + Math.sin(a) * 36],
              ] as P[],
              w: 3,
            };
          }),
          {
            pts: [
              [700, dTop - 58],
              [700 + Math.cos(needle) * 54, dTop - 58 + Math.sin(needle) * 54],
            ],
            w: 5,
            col: RED,
          },
          { pts: ell(700, dTop - 58, 5, 5, 0, 10), w: 4, closed: true },
        ],
      ),
    ],
  );
  // PATIENCE: the form arrives here. Startled while it flies in, then counting your hurry slips.
  const arriving = reviewing && t >= 1 && t < 1.9,
    landed = reviewing || phase === "countdown";
  const ab: Part[] = [],
    ax0 = 1004,
    ax1 = 1104,
    ay0 = dTop - 80,
    counted = Math.min(6, s.count);
  ab.push(
    solid(
      [
        [rect(ax0, ay0, ax0 + 9, dTop), G.deep],
        [rect(ax1 - 9, ay0, ax1, dTop), G.deep],
        [rect(ax0 - 4, ay0 - 8, ax1 + 4, ay0 + 4), G.deep],
      ],
      3,
    ),
  );
  [0, 1, 2].forEach((r) => {
    const y = ay0 + 20 + r * 20,
      n =
        r === 0
          ? counted
          : r === 1
            ? Math.max(0, Math.min(6, s.count - 6))
            : Math.max(0, Math.min(6, s.count - 12));
    ab.push(
      lines([
        {
          pts: [
            [ax0 + 9, y],
            [ax1 - 9, y],
          ],
          w: 2.4,
        },
      ]),
    );
    for (let k = 0; k < 6; k++) {
      const isDone = k < n,
        x = isDone ? ax0 + 17 + k * 11 : ax1 - 17 - (5 - k) * 11;
      ab.push(solid([[ell(x, y, 6, 8, 0, 12), isDone ? RED : INK]], 2));
    }
  });
  const startled = arriving || (s.hurryAge < 0.8 && live);
  atDesk(
    p,
    act(
      "patience",
      [950, back],
      0.74,
      startled
        ? {
            hands: [
              [-76, -170],
              [66, -196],
            ],
            handAng: [-2.2, -0.9],
            look: 1,
            mouth: "o",
            brows: "up",
            sweat: true,
            hair: "tuft",
          }
        : {
            hands: [
              [-56, -100],
              [60, -104 + (reviewing ? alt() * 8 : 0)],
            ],
            handAng: [Math.PI * 0.9, -0.2],
            look: 1,
            mouth: done("patience") ? "grin" : "flat",
            brows: s.count > 4 ? "cross" : "flat",
            sweat: s.count > 4,
            hair: "tuft",
          },
      true,
    ),
    [
      ...desk(870, dTop, 250),
      ...ab,
      ...paperStack(884, dTop, 5, 60),
      ...(landed && !arriving ? form([950, dTop - 6], 0.04, 0.42) : []),
    ],
  );
  // the hurry slips on the floor in front of the desk: one per press, piling up
  for (let i = 0; i < Math.min(s.count, 24); i++)
    p.push(
      slip(
        [
          880 + hash(i, 4) * 300,
          F2 - 8 - Math.floor(i / 8) * 9 - hash(i, 5) * 6,
        ],
        (hash(i, 6) - 0.5) * 1.4,
        0.8,
      ),
    );
  if (arriving) {
    const k = ease((t - 1) / 0.8),
      at: P = [lerp(1110, 1020, k), lerp(290, 306, k)];
    p.push(speed([at[0] + 70, at[1] - 8], [at[0] + 10, at[1]], 3, 12));
    p.push(...form(at, lerp(-0.6, -0.3, k), 0.6));
  }
  // STAPLING: pumping the stapler while the paperwork check runs
  const pump = reviewing && !done("paperwork") ? alt() * 14 : 0;
  atDesk(
    p,
    act(
      "stapling",
      [1320, back + pump * 0.3],
      0.8,
      {
        hands: [
          [-50, -120 + pump],
          [44, -126 + pump],
        ],
        handAng: [Math.PI / 2, Math.PI / 2],
        mouth: done("paperwork") ? "grin" : reviewing ? "yell" : "flat",
        brows: "cross",
        vest: G.deep,
        lean: 0.06,
      },
      true,
    ),
    [
      ...desk(1220, dTop, 250),
      solid(
        [
          [
            sm(
              [
                [1232, dTop],
                [1232, dTop - 18],
                [1460, dTop - 18],
                [1460, dTop],
              ],
              true,
              2,
            ),
            G.dark,
          ],
          [
            sm(
              [
                [1240, dTop - 18],
                [1250, dTop - 46 + pump * 0.6],
                [1440, dTop - 58 + pump],
                [1462, dTop - 46 + pump],
                [1456, dTop - 26],
                [1250, dTop - 18],
              ],
              true,
              4,
            ),
            G.deep,
          ],
        ],
        3.6,
        [
          {
            pts: [
              [1268, dTop - 30],
              [1430, dTop - 44 + pump],
            ],
            w: 2.4,
            col: G.light,
          },
        ],
      ),
    ],
  );
  // GARY on his stool. He yells when you are expedited and salutes the stamp.
  const mood =
    s.expedited && reviewing
      ? "yell"
      : phase === "verified"
        ? "salute"
        : phase === "robot"
          ? "calm"
          : "glare";
  const hop = mood === "yell" && !s.still ? alt() * 10 : 0;
  p.push(
    solid([[rect(1530, F2 - 64, 1600, F2 - 54), G.deep]], 3, [
      {
        pts: [
          [1540, F2 - 54],
          [1532, F2],
        ],
        w: 6,
      },
      {
        pts: [
          [1590, F2 - 54],
          [1598, F2],
        ],
        w: 6,
      },
    ]),
  );
  p.push(...gary([1566, F2 - 64 - hop], 0.6, mood));

  // ================================================ FLOOR 1 · reception, filing, sweeping
  const r0 = F2 + 22;
  p.push(
    solid([[rect(XL + 6, r0, 380, F1), G.mid]], 3.4, [
      { pts: rect(150, r0 + 40, 340, r0 + 150), w: 3, closed: true },
    ]),
  );
  // the window looks out on the same sky as the roof
  p.push(
    solid([[rect(150, r0 + 40, 340, r0 + 150), G.sky]], 3, [
      {
        pts: [
          [245, r0 + 40],
          [245, r0 + 150],
        ],
        w: 5,
      },
      {
        pts: [
          [150, r0 + 95],
          [340, r0 + 95],
        ],
        w: 5,
      },
      {
        pts: [
          [166, r0 + 58],
          [190, r0 + 82],
        ],
        w: 2.4,
        col: G.white,
      },
    ]),
  );
  p.push(solid([[rect(140, r0 + 150, 350, r0 + 162), G.deep]], 3));
  p.push(
    solid(
      [
        [
          sm(
            [
              [184, r0 + 150],
              [180, r0 + 122],
              [186, r0 + 104],
              [196, r0 + 104],
              [200, r0 + 122],
              [198, r0 + 150],
            ],
            true,
            3,
          ),
          G.dark,
        ],
        [
          [
            [176, r0 + 150],
            [206, r0 + 150],
            [202, r0 + 132],
            [180, r0 + 132],
          ],
          G.deep,
        ],
      ],
      2.6,
    ),
  );
  p.push(solid([[rect(380, r0, 404, F1), G.deep]], 3.4));
  p.push(solid([[rect(380, r0 + 90, 404, r0 + 124), INK]], 2.4));
  // the checkmark: drawn through the slot when the case opens, then held up as evidence
  const pulling = phase === "opening" && t < 1.2,
    kept = phase !== "ready" && phase !== "robot" && phase !== "verified";
  const robot = phase === "robot";
  p.push(
    ...act(
      "reception",
      [470, F1],
      0.8,
      pulling
        ? {
            hands: [
              [-96, -100],
              [34, -92],
            ],
            handAng: [Math.PI, 0.2],
            look: -1,
            mouth: "grin",
            brows: "cross",
            hat: "bowler",
            vest: G.deep,
          }
        : kept
          ? {
              hands: [
                [-30, -210],
                [34, -92],
              ],
              handAng: [-1.4, 0.2],
              look: 1,
              mouth: "grin",
              brows: "cross",
              hat: "bowler",
              vest: G.deep,
            }
          : {
              hands: [
                [-40, -90],
                [40, -90],
              ],
              handAng: [Math.PI * 0.6, 0.4],
              look: robot ? -1 : 0,
              mouth: robot ? "grin" : "flat",
              brows: "flat",
              hat: "bowler",
              vest: G.deep,
            },
    ),
  );
  if (pulling) {
    const k = ease(t / 1.2),
      x = lerp(320, 400, k);
    p.push(
      lines([
        {
          pts: [
            [x - 34, r0 + 98],
            [x - 8, r0 + 116],
            [x + 28, r0 + 70],
          ],
          w: 9,
          col: RED,
        },
      ]),
    );
  } else if (kept)
    p.push(
      lines([
        {
          pts: [
            [430, F1 - 190],
            [446, F1 - 172],
            [478, F1 - 218],
          ],
          w: 9,
          col: RED,
        },
      ]),
    );
  if (robot)
    p.push(
      solid([[rect(330, r0 + 86, 396, r0 + 134), G.white]], 2.6, [
        {
          pts: [
            [340, r0 + 100],
            [386, r0 + 100],
          ],
          w: 2.4,
        },
        {
          pts: [
            [340, r0 + 112],
            [376, r0 + 112],
          ],
          w: 2.4,
        },
        {
          pts: [
            [340, r0 + 124],
            [386, r0 + 124],
          ],
          w: 3,
          col: RED,
        },
      ]),
    );
  // FILING: three cabinets; the clerk on the ladder holds one sheet per filed report
  [590, 690, 790].forEach((x, i) =>
    p.push(
      solid(
        [[rect(x, F1 - 220, x + 96, F1), G.mid]],
        3.4,
        [0, 1, 2, 3]
          .flatMap(
            (k) =>
              [
                {
                  pts: rect(
                    x + 10,
                    F1 - 210 + k * 52,
                    x + 86,
                    F1 - 166 + k * 52,
                  ),
                  w: 2.6,
                  closed: true,
                },
                {
                  pts: [
                    [x + 36, F1 - 190 + k * 52],
                    [x + 60, F1 - 190 + k * 52],
                  ] as P[],
                  w: 4,
                },
              ] as { pts: P[]; w: number; closed?: boolean }[],
          )
          .concat(
            i === 1 && s.reports.length === 4
              ? [
                  {
                    pts: rect(x + 6, F1 - 214, x + 90, F1 - 170),
                    w: 3,
                    closed: true,
                  },
                ]
              : [],
          ),
      ),
    ),
  );
  p.push(
    lines([
      {
        pts: [
          [900, F1],
          [960, F1 - 200],
        ],
        w: 6,
      },
      {
        pts: [
          [940, F1],
          [1000, F1 - 200],
        ],
        w: 6,
      },
      ...[0, 1, 2, 3].map((k) => ({
        pts: [
          [905 + k * 14, F1 - 30 - k * 46],
          [945 + k * 14, F1 - 30 - k * 46],
        ] as P[],
        w: 4,
      })),
    ]),
  );
  const sheets = Math.min(4, s.reports.length);
  p.push(
    ...act("filing", [960, F1 - 120], 0.66, {
      hands: [
        [-120, -150],
        [-112, -128],
      ],
      handAng: [Math.PI * 0.95, Math.PI],
      look: -1,
      mouth: sheets === 4 ? "grin" : "flat",
      brows: "flat",
      hat: "visor",
    }),
  );
  for (let i = 0; i < sheets; i++)
    p.push(
      solid(
        [
          [
            rect(842 + i * 4, F1 - 232 - i * 4, 892 + i * 4, F1 - 196 - i * 4),
            G.white,
          ],
        ],
        2.6,
      ),
    );
  // SWEEPING: a slip shoots from the tube on every hurry press; the burst is swept into one pile
  if (s.hurryAge < 0.8 && live) {
    const k = s.hurryAge / 0.8;
    p.push(slip([lerp(1510, 1430, k), lerp(590, 700, k)], k * 4, 0.85));
  }
  const pileH = Math.min(70, 12 + s.count * 5);
  if (s.count > 0)
    p.push(
      solid(
        [
          [
            sm(
              [
                [1220, F1],
                [1250, F1 - pileH * 0.75],
                [1300, F1 - pileH],
                [1350, F1 - pileH * 0.7],
                [1380, F1],
              ],
              true,
              4,
            ),
            G.white,
          ],
        ],
        3.4,
        [
          {
            pts: [
              [1260, F1 - pileH * 0.45],
              [1300, F1 - pileH * 0.6],
            ],
            w: 2.4,
          },
          {
            pts: [
              [1300, F1 - pileH * 0.3],
              [1350, F1 - pileH * 0.45],
            ],
            w: 2.4,
          },
        ],
      ),
    );
  // COMPLAINTS: from the fifth slip a second clerk files complaints about the first, one form per slip
  if (s.count >= 5 && phase !== "expired") {
    const ranting = s.hurryAge < 1.2 && live;
    for (let i = 0; i < Math.min(s.count - 4, 12); i++)
      p.push(
        solid(
          [
            [
              rect(
                1046 + (i % 2) * 3,
                F1 - 9 - i * 7,
                1100 + (i % 2) * 3,
                F1 - 1 - i * 7,
              ),
              G.white,
            ],
          ],
          2.2,
        ),
      );
    const jab = ranting ? beat(0) * 10 : 0;
    p.push(
      ...clerk([1150, F1], 0.72, {
        hands: [
          [-46, -128],
          [74 + jab, -168 - jab],
        ],
        grip: [Math.PI * 0.5, null],
        look: 1,
        mouth: ranting ? "yell" : "flat",
        brows: "cross",
        hat: "bowler",
        glasses: true,
        vest: G.dark,
      }),
    );
    // the clipboard of grievances
    p.push(
      solid([[rect(1102, F1 - 126, 1136, F1 - 80), G.white]], 2.6, [
        {
          pts: [
            [1108, F1 - 112],
            [1130, F1 - 112],
          ],
          w: 1.8,
        },
        {
          pts: [
            [1108, F1 - 102],
            [1130, F1 - 102],
          ],
          w: 1.8,
        },
        {
          pts: [
            [1108, F1 - 92],
            [1124, F1 - 92],
          ],
          w: 1.8,
        },
      ]),
    );
    if (ranting)
      p.push(
        lines(
          [0, 1, 2].map((k) => ({
            pts: [
              [1150 + (k - 1) * 22, F1 - 172 - (k === 1 ? 14 : 0)],
              [1150 + (k - 1) * 34, F1 - 196 - (k === 1 ? 22 : 0)],
            ] as P[],
            w: 3,
          })),
        ),
      );
  }
  const buried = s.count >= 10 && phase !== "expired";
  const sweep = s.count > 0 && live && s.count < 18 ? alt() * 22 : 0;
  p.push(
    ...act("sweeper", [1440, F1], 0.8, {
      hands: [
        [-40 - sweep, -110],
        [-70 - sweep, -70],
      ],
      handAng: [Math.PI * 0.7, Math.PI * 0.8],
      look: -1,
      mouth: s.expedited ? "yell" : "flat",
      brows: "cross",
      vest: G.deep,
      lean: -0.08,
      ...(buried
        ? { mouth: "o" as const, brows: "up" as const, eyes: "open" as const }
        : {}),
    }),
  );
  p.push(
    lines([
      {
        pts: [
          [1400 - sweep * 0.8, F1 - 90],
          [1348 - sweep, F1 - 6],
        ],
        w: 6,
      },
    ]),
  );
  p.push(
    solid(
      [
        [
          sm(
            [
              [1320 - sweep, F1],
              [1336 - sweep, F1 - 24],
              [1370 - sweep, F1 - 18],
              [1376 - sweep, F1],
            ],
            true,
            3,
          ),
          G.dark,
        ],
      ],
      3,
    ),
  );

  // BURIED: from the tenth slip the pile swallows the sweeper; past eighteen only his hat shows
  if (buried) {
    const mh = Math.min(158, 46 + (s.count - 10) * 14);
    if (live && !s.still)
      for (let k = 0; k < 3; k++) {
        const ph = ((f + k * 4) % 12) / 12;
        p.push(
          slip(
            [lerp(1500, 1450 - k * 20, ph), lerp(590, F1 - mh + 10, ph)],
            ph * 5 + k,
            0.8,
          ),
        );
      }
    p.push(
      solid(
        [
          [
            sm(
              [
                [1340, F1],
                [1372, F1 - mh * 0.7],
                [1420, F1 - mh],
                [1468, F1 - mh * 0.92],
                [1516, F1 - mh * 0.5],
                [1540, F1],
              ],
              true,
              4,
            ),
            G.white,
          ],
        ],
        3.4,
      ),
    );
    for (let i = 0; i < 7; i++)
      p.push(
        slip(
          [1370 + hash(i, 8) * 150, F1 - 14 - hash(i, 9) * mh * 0.7],
          (hash(i, 10) - 0.5) * 2,
          0.7,
        ),
      );
    // a hand waving the broom from the top of the heap
    if (s.count >= 18) {
      const wave = s.still ? 0 : Math.sin(f * 0.9) * 12;
      p.push(
        lines([
          {
            pts: [
              [1474, F1 - mh + 6],
              [1490 + wave, F1 - mh - 44],
            ],
            w: 6,
          },
        ]),
        solid(
          [
            [
              sm(
                [
                  [1478 + wave, F1 - mh - 38],
                  [1494 + wave, F1 - mh - 64],
                  [1514 + wave, F1 - mh - 58],
                  [1504 + wave, F1 - mh - 34],
                ],
                true,
                3,
              ),
              G.dark,
            ],
          ],
          3,
        ),
      );
    }
  }

  // ================================================ BASEMENT · the stamp vault
  const cc: P = [1270, GROUND + 80];
  const handA = counting
    ? -Math.PI / 2 + ((6 - s.left) / 6) * Math.PI * 2
    : -Math.PI / 2 + (s.still ? 0 : f * 0.05);
  p.push(
    solid([[ell(cc[0], cc[1], 50, 50), G.white]], 4, [
      ...Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return {
          pts: [
            [cc[0] + Math.cos(a) * 42, cc[1] + Math.sin(a) * 42],
            [cc[0] + Math.cos(a) * 34, cc[1] + Math.sin(a) * 34],
          ] as P[],
          w: 3,
        };
      }),
      {
        pts: [cc, [cc[0] + Math.cos(handA) * 38, cc[1] + Math.sin(handA) * 38]],
        w: 5,
        col: RED,
      },
      { pts: [cc, [cc[0] + 20, cc[1] + 6]], w: 5 },
    ]),
  );
  // the stamp's height: up, lowering through the countdown, down on THWUMP, then back up
  const drop = counting
    ? ease(clamp(1 - s.left / 6)) * 0.78
    : phase === "verified"
      ? t < 0.6
        ? 1
        : 1 - ease((t - 0.6) / 0.7) * 0.7
      : 0;
  // bt: the top of the stamp block. It hangs high, and lands on the certificate.
  const bt = lerp(GROUND + 70, B0 - 64 - 46, drop);
  const strain = counting ? -0.3 - wig(5) * 0.05 : -0.22;
  p.push(
    solid(
      [
        [ell(560, GROUND + 70, 34, 34), G.dark],
        [rect(546, GROUND + 70, 574, B0), G.deep],
      ],
      3.6,
      [{ pts: ell(560, GROUND + 70, 12, 12, 0, 12), w: 3, closed: true }],
    ),
  );
  p.push(
    lines([
      {
        pts: [
          [560, GROUND + 36],
          [1000, GROUND + 30],
        ],
        w: 4,
      },
      {
        pts: [
          [594, GROUND + 70],
          [460, GROUND + 180],
        ],
        w: 4,
      },
    ]),
  );
  p.push(
    ...act("winchA", [440, B0], 0.74, {
      hands: [
        [30, -150],
        [52, -170],
      ],
      handAng: [-0.7, -0.7],
      look: 1,
      mouth: counting ? "yell" : phase === "verified" ? "grin" : "flat",
      brows: "cross",
      sweat: counting,
      lean: strain,
    }),
  );
  p.push(
    ...act("winchB", [350, B0], 0.74, {
      hands: [
        [60, -120],
        [80, -136],
      ],
      handAng: [-0.6, -0.6],
      look: 1,
      mouth: counting ? "yell" : phase === "verified" ? "grin" : "flat",
      brows: "up",
      vest: G.deep,
      lean: strain - 0.08,
    }),
  );
  p.push(
    lines([
      {
        pts: [
          [1000, GROUND + 30],
          [1000, bt - 64],
        ],
        w: 4,
      },
    ]),
  );
  p.push(solid([[ell(1000, bt - 50, 18, 15), G.deep]], 3.6));
  p.push(
    solid(
      [
        [
          sm(
            [
              [988, bt - 38],
              [1012, bt - 38],
              [1018, bt],
              [982, bt],
            ],
            true,
            3,
          ),
          G.dark,
        ],
      ],
      3.6,
    ),
  );
  // the table and what is on it: a certificate, unless it was shredded
  const shredded = phase === "withdrawn";
  p.push(
    solid([[rect(870, B0 - 60, 1130, B0 - 46), G.deep]], 3.4, [
      {
        pts: [
          [890, B0 - 46],
          [890, B0],
        ],
        w: 7,
      },
      {
        pts: [
          [1110, B0 - 46],
          [1110, B0],
        ],
        w: 7,
      },
    ]),
  );
  const held = phase === "verified" && t > 0.9;
  if (!shredded && !held)
    p.push(
      solid(
        [
          [
            sm(
              [
                [900, B0 - 62],
                [1100, B0 - 66],
                [1104, B0 - 60],
                [898, B0 - 58],
              ],
              true,
              3,
            ),
            G.white,
          ],
        ],
        2.6,
        [],
      ),
    );
  p.push(
    flat(
      ell(1000, B0 - 62, 100 - drop * 40, 6, 0, 20),
      "#000000",
      0.18 + drop * 0.3,
    ),
  );
  p.push(
    solid(
      [
        [rect(904, bt, 1096, bt + 22), G.deep],
        [rect(894, bt + 22, 1106, bt + 46), RED],
      ],
      3.8,
    ),
  );
  if (phase === "verified" && t < 0.9)
    p.push(
      lines(
        [
          [-1, -0.3],
          [1, -0.3],
          [-1, 0.4],
          [1, 0.4],
        ].map(([dx, dy2]) => ({
          pts: [
            [1000 + dx * 130, B0 - 80 + dy2 * 40],
            [1000 + dx * 190, B0 - 90 + dy2 * 80],
          ] as P[],
          w: 5,
        })),
      ),
    );
  // the certificate holder: terrified while it lowers, then he holds up the stamped result
  const holder = act(
    "holder",
    [1180, B0],
    0.7,
    held
      ? {
          hands: [
            [-104, -148],
            [104, -148],
          ],
          grip: [0, Math.PI],
          look: -1,
          mouth: "grin",
          brows: "up",
          hat: "none",
          hair: "bald",
        }
      : {
          hands: [
            [-60, -90],
            [-30, -110],
          ],
          handAng: [Math.PI, Math.PI * 1.1],
          look: -1,
          mouth: counting ? "o" : "flat",
          brows: counting ? "up" : "flat",
          sweat: counting,
          hat: "none",
          hair: "bald",
        },
  );
  if (held) {
    // the certificate faces us: paper, a border, and the red impression of the stamp
    const cx = 1180,
      cy = B0 - 102,
      k = s.still ? 0 : wig(9) * 2;
    atDesk(p, holder, [
      solid(
        [[rect(cx - 74, cy - 46 + k, cx + 74, cy + 46 + k), G.white]],
        3.4,
        [
          {
            pts: rect(cx - 64, cy - 36 + k, cx + 64, cy + 36 + k),
            w: 2,
            closed: true,
          },
          {
            pts: [
              [cx - 50, cy - 22 + k],
              [cx + 10, cy - 22 + k],
            ],
            w: 3,
          },
          {
            pts: [
              [cx - 50, cy - 12 + k],
              [cx - 4, cy - 12 + k],
            ],
            w: 2.4,
          },
        ],
      ),
      solid([[ell(cx + 24, cy + 10 + k, 34, 22, -0.18, 24), RED, 0.9]], 0, [
        {
          pts: ell(cx + 24, cy + 10 + k, 26, 15, -0.18, 20),
          w: 2.4,
          closed: true,
          col: G.white,
        },
      ]),
    ]);
  } else p.push(...holder);
  // the lights that are not on a clerk: the stamp, the shredder, Gary in a temper, the balloon
  if (counting || (phase === "verified" && t <= 0.9))
    spots.push({ x: 1000, y: GROUND + 120, rx: 260, ry: 190 });
  if (phase === "withdrawn")
    spots.push({ x: 1450, y: B0 - 90, rx: 180, ry: 150 });
  if (s.expedited && reviewing)
    spots.push({ x: 1566, y: F2 - 120, rx: 120, ry: 140 });
  if (phase === "opening")
    spots.push({ x: bc[0], y: Math.max(40, bc[1]), rx: 120, ry: 140 });
  // the shredder, and its confetti on a withdrawal
  p.push(
    solid(
      [
        [rect(1380, B0 - 120, 1520, B0), G.dark],
        [rect(1370, B0 - 136, 1530, B0 - 120), G.deep],
      ],
      3.6,
      [
        {
          pts: [
            [1400, B0 - 128],
            [1500, B0 - 128],
          ],
          w: 5,
        },
        ...Array.from({ length: 6 }, (_, i) => ({
          pts: [
            [1396 + i * 22, B0 - 100],
            [1396 + i * 22, B0 - 30],
          ] as P[],
          w: 2.4,
        })),
      ],
    ),
  );
  const bits = shredded ? 18 : 3;
  for (let i = 0; i < bits; i++) {
    const k = shredded ? clamp(t / 1.6 + hash(i, 7) * 0.3) : 1,
      x = 1450 + (hash(i, 8) - 0.5) * (shredded ? 380 * k : 200),
      y = shredded
        ? lerp(B0 - 140, B0 - 8, k) - Math.sin(Math.PI * k) * 120 * hash(i, 9)
        : B0 - 8 - hash(i, 10) * 20,
      a = hash(i, 11) * 6 + (s.still ? 0 : f * 0.3);
    p.push(
      solid(
        [
          [
            rect(-3, -12, 3, 12).map(
              ([px, py]) =>
                [
                  x + px * Math.cos(a) - py * Math.sin(a),
                  y + px * Math.sin(a) + py * Math.cos(a),
                ] as P,
            ),
            G.white,
          ],
        ],
        2,
      ),
    );
  }
  // closed for the day: the lights go down
  if (phase === "expired") p.push(flat(rect(0, 0, W, H), "#000000", 0.35));
  p.push(...pops);
  return { parts: p, spots };
};

// ---------------------------------------------------------------- the frame
const layerOf = (env: Env, key: string): Layer => {
  const w = Math.round(W * env.scale),
    h = Math.round(H * env.scale),
    k = `office:${key}:${w}x${h}`;
  let L = env.cache.get(k) as Layer | undefined;
  if (!L) {
    L = env.canvas(w, h);
    env.cache.set(k, L);
  }
  const c = L.ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  c.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  return L;
};
// Everything outside the pools of light goes down a stop, so you can see who is on the clock.
const dimOutside = (ctx: Ctx, env: Env, spots: Spot[], amount: number) => {
  const L = layerOf(env, "dim"),
    d = L.ctx;
  d.fillStyle = `rgba(10, 8, 6, ${amount})`;
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = "destination-out";
  for (const sp of spots) {
    d.save();
    d.translate(sp.x, sp.y);
    d.scale(sp.rx, sp.ry);
    const g = d.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.6, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = g;
    d.beginPath();
    d.arc(0, 0, 1, 0, Math.PI * 2);
    d.fill();
    d.restore();
  }
  d.globalCompositeOperation = "source-over";
  ctx.drawImage(L.canvas as CanvasImageSource, 0, 0);
};
export const draw = (ctx: Ctx, env: Env, shot: Shot) => {
  const { parts: ps, spots } = scene(shot),
    sch = schedule(ps),
    fill = layerOf(env, "fill"),
    ink = layerOf(env, "ink");
  paintFills(fill.ctx, ps, sch.fill, 1);
  inkCel(ink.ctx, ps, sch.ink, 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#f5f2e8";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(fill.canvas as CanvasImageSource, 0, 0);
  ctx.drawImage(ink.canvas as CanvasImageSource, 0, 0);
  if (spots.length) {
    // the lights come down over a third of a second when the phase changes
    const k = shot.still ? 1 : Math.min(1, shot.t / 0.35);
    dimOutside(ctx, env, spots, 0.29 * k);
  }
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  filmPrint(ctx, env, shot.still ? 0 : shot.frame % 24);
};
