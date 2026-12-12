// Department of Human Verification · rubber-hose character and prop kit.
// Every function returns Parts for rubberHoseKit's paint + ink passes, back to front. Characters are
// authored in local coordinates (origin between the feet, y up negative) and placed with o + scale,
// so a pose is data and the same clerk can be redrawn every frame of an animation.
//
// The 1930s conventions: one-weight ink; pie-cut pupils; solid black noodle limbs, no elbow; white
// four-digit gloves with stitch lines; big oval shoes with one shine; flat greys, no modelling.
// One spot colour beyond the greys: stamp red, for the things the Department cares about.
import type { P } from "./vendor/core";
import { wob, INK, type Part } from "./vendor/rubberHoseKit";

export const RED = "#b8392c";
export const G = {
  paper: "#f6f3ea",
  white: "#f6f3ea",
  light: "#e2ddd1",
  wall: "#cbc5b8",
  mid: "#a8a296",
  dark: "#7c776e",
  deep: "#56524b",
  night: "#3a3631",
  skin: "#ebe6da",
  sky: "#dcd6c9",
  earth: "#6a655c",
  brass: "#b3ad9f",
  red: RED,
};

// ---------------------------------------------------------------- geometry helpers
export const sm = (pts: P[], closed = true, per = 6): P[] => {
  const n = pts.length,
    out: P[] = [],
    at = (i: number) =>
      closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1),
      p1 = at(i),
      p2 = at(i + 1),
      p3 = at(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per,
        t2 = t * t,
        t3 = t2 * t;
      out.push([
        0.5 *
          (2 * p1[0] +
            (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 *
          (2 * p1[1] +
            (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
};
export const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
export const ell = (
  cx: number,
  cy: number,
  rx: number,
  ry = rx,
  rot = 0,
  n = 30,
): P[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2,
      x = Math.cos(a) * rx,
      y = Math.sin(a) * ry;
    return [
      cx + x * Math.cos(rot) - y * Math.sin(rot),
      cy + x * Math.sin(rot) + y * Math.cos(rot),
    ] as P;
  });
export const qb = (a: P, c: P, b: P, n = 16): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      u = 1 - t;
    return [
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    ] as P;
  });
export const place = (pts: P[], o: P, s = 1, ang = 0, mirror = false): P[] => {
  const c = Math.cos(ang),
    si = Math.sin(ang);
  return pts.map(([x0, y0]) => {
    const x = (mirror ? -x0 : x0) * s,
      y = y0 * s;
    return [o[0] + x * c - y * si, o[1] + x * si + y * c] as P;
  });
};
export const sleeve = (c: P[], r0: number, r1 = r0): P[] => {
  const L: P[] = [],
    R: P[] = [];
  c.forEach((p, i) => {
    const q = c[Math.min(c.length - 1, i + 1)],
      o = c[Math.max(0, i - 1)],
      dx = q[0] - o[0],
      dy = q[1] - o[1],
      l = Math.hypot(dx, dy) || 1,
      r = r0 + (r1 - r0) * (i / (c.length - 1));
    L.push([p[0] - (dy / l) * r, p[1] + (dx / l) * r]);
    R.push([p[0] + (dy / l) * r, p[1] - (dx / l) * r]);
  });
  return [...L, ...R.reverse()];
};
const noodleC = (a: P, b: P, bend: number, n = 16): P[] => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy) || 1;
  return qb(
    a,
    [(a[0] + b[0]) / 2 - (dy / l) * bend, (a[1] + b[1]) / 2 + (dx / l) * bend],
    b,
    n,
  );
};

let seedN = 1;
export const reseed = (n: number) => {
  seedN = n;
};
const w = (pts: P[], amp = 2): P[] => wob(pts, amp, seedN++);

// a Part with one call: fills as [pts, colour, alpha?], an outline made of the fills' own shapes
export const solid = (
  fills: [P[], string, number?][],
  ow = 3.5,
  details: { pts: P[]; w: number; closed?: boolean; col?: string }[] = [],
  o: { outline?: P[][]; knock?: boolean } = {},
): Part => ({
  fills: fills.map(([pts, col, alpha]) => ({ pts, col, alpha, rank: 3 })),
  outline:
    o.outline ??
    (ow > 0
      ? fills.filter(([, , a]) => (a ?? 1) >= 1).map(([pts]) => w(pts))
      : []),
  ow,
  orank: 3,
  details: details.map((d) => ({ ...d, rank: 3 })),
  knock: o.knock,
});
export const lines = (
  ls: { pts: P[]; w: number; closed?: boolean; col?: string }[],
): Part => ({
  fills: [],
  outline: [],
  ow: 0,
  orank: 3,
  details: ls.map((d) => ({ ...d, pts: w(d.pts, 1.6), rank: 3 })),
});
export const flat = (pts: P[], col: string, alpha = 1): Part => ({
  fills: [{ pts, col, alpha, rank: 3 }],
  outline: [],
  ow: 0,
  orank: 3,
  details: [],
  knock: false,
});

// ---------------------------------------------------------------- the glove
export const glove = (o: P, ang: number, s: number, mirror = false): Part => {
  const palm = sm(
    [
      [-16, -14],
      [12, -18],
      [24, -6],
      [24, 10],
      [10, 18],
      [-16, 14],
    ],
    true,
    4,
  );
  const f = (y: number, l: number) =>
    sm(
      [
        [14, y - 6],
        [14 + l, y - 6],
        [20 + l, y],
        [14 + l, y + 6],
        [14, y + 6],
      ],
      true,
      3,
    );
  const thumb = sm(
    [
      [-2, -16],
      [8, -34],
      [18, -30],
      [12, -14],
    ],
    true,
    3,
  );
  const cuff = sm(
    [
      [-24, -16],
      [-12, -17],
      [-12, 17],
      [-24, 16],
      [-27, 0],
    ],
    true,
    3,
  );
  const shapes = [palm, f(-10, 22), f(2, 26), f(13, 20), thumb, cuff].map((p) =>
    place(p, o, s, ang, mirror),
  );
  const stitch = [
    [-4, -8],
    [-4, 0],
    [-4, 8],
  ].map(([x, y]) =>
    place(
      [
        [x, y],
        [x + 10, y],
      ],
      o,
      s,
      ang,
      mirror,
    ),
  );
  return solid(
    shapes.map((p) => [p, G.white] as [P[], string]),
    3 * Math.max(0.7, s),
    stitch.map((pts) => ({ pts, w: 2.2 * s })),
    { outline: shapes.map((p) => w(p, 1.2)) },
  );
};

// ---------------------------------------------------------------- the clerk
// hands are given in local coords relative to the feet. `behind`: hidden below `cut` (a desk top),
// in which case no legs or shoes are drawn.
export type ClerkPose = {
  hands: [P, P];
  handAng?: [number, number];
  look?: number;
  mouth?: "o" | "grin" | "flat" | "yell";
  brows?: "up" | "cross" | "flat";
  vest?: string;
  lean?: number;
  hat?: "visor" | "bowler" | "none";
  sweat?: boolean;
  hair?: "bald" | "tuft";
  glasses?: boolean;
  eyes?: "open" | "shut";
  tilt?: number; // head tilt about the neck, radians: a doze, a shrug
  // holding something by its edges: the world direction the fingers point, per hand (null: along the arm)
  grip?: [number | null, number | null];
};
export const clerk = (
  o: P,
  s: number,
  pose: ClerkPose,
  behind = false,
): Part[] => {
  const T = (pts: P[]) => place(pts, o, s, pose.lean ?? 0);
  const out: Part[] = [];
  if (!behind) {
    // shoes and noodle legs
    [-1, 1].forEach((side) => {
      out.push(
        lines([
          {
            pts: T(noodleC([side * 12, -60], [side * 16, -10], side * 6)),
            w: 10 * s,
          },
        ]),
      );
      const shoe = T(
        sm(
          [
            [side * 4, -12],
            [side * 30, -14],
            [side * 42, -4],
            [side * 36, 6],
            [side * 2, 6],
            [side * -4, -2],
          ],
          true,
          4,
        ),
      );
      out.push(
        solid(
          [
            [shoe, INK],
            [T(ell(side * 26, -6, 5, 3, 0, 10)), G.white],
          ],
          3 * s,
        ),
      );
    });
  }
  // torso: a pear of shirt with a waistcoat over it
  const torso = T(
    sm(
      [
        [-30, -56],
        [-38, -96],
        [-30, -128],
        [0, -136],
        [30, -128],
        [38, -96],
        [30, -56],
        [0, -50],
      ],
      true,
      5,
    ),
  );
  const vest = T(
    sm(
      [
        [-28, -58],
        [-34, -96],
        [-24, -124],
        [-10, -126],
        [0, -96],
        [10, -126],
        [24, -124],
        [34, -96],
        [28, -58],
        [0, -54],
      ],
      true,
      4,
    ),
  );
  const tie = T([
    [-4, -126],
    [4, -126],
    [6, -104],
    [0, -96],
    [-6, -104],
  ]);
  const shoulders: [P, P] = [T([[-28, -120]])[0], T([[28, -120]])[0]];
  const hands = pose.hands.map((h) => T([h])[0]) as [P, P];
  // arms go behind the torso when they hang, in front when they reach up; draw them first and again
  out.push(
    lines(
      shoulders.map((sh, i) => ({
        pts: noodleC(sh, hands[i], (i ? -1 : 1) * 14 * s),
        w: 9 * s,
      })),
    ),
  );
  out.push(
    solid(
      [
        [torso, G.white],
        [vest, pose.vest ?? G.dark],
        [tie, RED],
      ],
      3.2 * s,
      [
        {
          pts: T([
            [0, -96],
            [0, -60],
          ]),
          w: 2 * s,
        },
        ...[-80, -70].map((y) => ({
          pts: T(ell(-8, y, 2.4, 2.4, 0, 8)),
          w: 2 * s,
          closed: true,
        })),
      ],
      { outline: [w(torso)] },
    ),
  );
  // the head tilts about the neck; everything above the collar goes through TH
  const tl = pose.tilt ?? 0,
    tc = Math.cos(tl),
    ts = Math.sin(tl);
  const TH = (pts: P[]) =>
    T(
      pts.map(([x, y]) => {
        const dx = x,
          dy = y + 136;
        return [dx * tc - dy * ts, -136 + dx * ts + dy * tc] as P;
      }),
    );
  // the head: big, round-ish, hand placed
  const hx = (pose.look ?? 0) * 4;
  const head = TH(
    sm(
      [
        [-32, -150],
        [-34, -184],
        [-20, -206],
        [4, -212],
        [28, -204],
        [38, -180],
        [36, -150],
        [18, -134],
        [-14, -134],
      ],
      true,
      6,
    ),
  );
  const ears = [
    TH(ell(-36, -168, 7, 11, 0.15, 14)),
    TH(ell(38, -168, 7, 11, -0.15, 14)),
  ];
  ears.forEach((e) => out.push(solid([[e, G.skin]], 3 * s)));
  out.push(solid([[head, G.skin]], 3.4 * s));
  if (pose.hair === "tuft")
    out.push(
      lines([
        { pts: TH(qb([-2, -210], [-8, -228], [6, -232])), w: 3 * s },
        { pts: TH(qb([4, -210], [6, -226], [18, -226])), w: 3 * s },
      ]),
    );
  // eyes: tall white ovals, pie-cut pupils looking `look`
  if (pose.eyes === "shut")
    out.push(
      lines(
        [-13, 13].map((x) => ({
          pts: TH(qb([x - 9, -172], [x, -164], [x + 9, -172])),
          w: 3 * s,
        })),
      ),
    );
  else
    [-13, 13].forEach((x) => {
      const eye = TH(ell(x + hx * 0.3, -174, 10, 14, 0, 22));
      const cx = x + hx,
        cy = -170,
        pie: P[] = [[cx, cy]];
      for (let i = 0; i <= 16; i++) {
        const a = -1.9 + (i / 16) * (Math.PI * 2 - 0.8);
        pie.push([cx + Math.cos(a) * 5.5, cy + Math.sin(a) * 8]);
      }
      out.push(
        solid(
          [
            [eye, G.white],
            [TH(pie), INK],
          ],
          2.6 * s,
          [],
          { outline: [w(eye, 1)] },
        ),
      );
    });
  if (pose.glasses)
    out.push(
      lines([
        {
          pts: TH(ell(-13 + hx * 0.3, -174, 14, 17, 0, 20)),
          w: 2.4 * s,
          closed: true,
        },
        {
          pts: TH(ell(13 + hx * 0.3, -174, 14, 17, 0, 20)),
          w: 2.4 * s,
          closed: true,
        },
        {
          pts: TH([
            [-1, -176],
            [1, -176],
          ]),
          w: 2.4 * s,
        },
      ]),
    );
  const brows = pose.brows ?? "flat";
  const by = brows === "up" ? -198 : -192,
    tilt = brows === "cross" ? 6 : 0;
  out.push(
    lines([
      {
        pts: TH(qb([-22, by + tilt], [-14, by - 6], [-4, by - tilt])),
        w: 3.2 * s,
      },
      {
        pts: TH(qb([4, by - tilt], [14, by - 6], [22, by + tilt])),
        w: 3.2 * s,
      },
    ]),
  );
  // nose and mouth
  out.push(
    lines([
      {
        pts: TH(qb([2 + hx, -164], [10 + hx, -156], [0 + hx, -152])),
        w: 2.6 * s,
      },
    ]),
  );
  const m = pose.mouth ?? "flat";
  if (m === "o")
    out.push(solid([[TH(ell(hx * 0.5, -143, 6, 7, 0, 16)), INK]], 2.4 * s));
  else if (m === "yell")
    out.push(
      solid(
        [
          [
            TH(
              sm(
                [
                  [-12, -148],
                  [12, -148],
                  [8, -134],
                  [-8, -134],
                ],
                true,
                4,
              ),
            ),
            INK,
          ],
          [TH(ell(0, -137, 5, 2.5, 0, 10)), G.mid],
        ],
        2.4 * s,
      ),
    );
  else if (m === "grin")
    out.push(
      solid(
        [
          [
            TH(
              sm(
                [
                  [-14, -148],
                  [14, -148],
                  [8, -138],
                  [-8, -138],
                ],
                true,
                4,
              ),
            ),
            G.white,
          ],
        ],
        2.4 * s,
        [
          {
            pts: TH([
              [-12, -146],
              [12, -146],
            ]),
            w: 1.6 * s,
          },
        ],
      ),
    );
  else
    out.push(
      lines([{ pts: TH(qb([-9, -144], [0, -146], [9, -144])), w: 3 * s }]),
    );
  // hat
  const hat = pose.hat ?? "visor";
  if (hat === "visor")
    out.push(
      solid(
        [
          [
            TH(
              sm(
                [
                  [-40, -194],
                  [-10, -202],
                  [24, -200],
                  [44, -192],
                  [30, -184],
                  [-4, -188],
                  [-32, -184],
                ],
                true,
                4,
              ),
            ),
            G.mid,
            0.92,
          ],
        ],
        3 * s,
        [{ pts: TH(qb([-32, -196], [0, -212], [34, -196])), w: 3.6 * s }],
      ),
    );
  if (hat === "bowler")
    out.push(
      solid(
        [
          [
            TH(
              sm(
                [
                  [-26, -204],
                  [-22, -226],
                  [0, -236],
                  [22, -226],
                  [26, -204],
                ],
                true,
                4,
              ),
            ),
            INK,
          ],
          [
            TH(
              sm(
                [
                  [-40, -204],
                  [40, -204],
                  [36, -198],
                  [-36, -198],
                ],
                true,
                3,
              ),
            ),
            INK,
          ],
        ],
        3 * s,
      ),
    );
  if (pose.sweat)
    out.push(
      solid(
        [
          [
            TH(
              sm(
                [
                  [40, -196],
                  [46, -184],
                  [40, -178],
                  [34, -184],
                ],
                true,
                4,
              ),
            ),
            G.white,
          ],
          [
            TH(
              sm(
                [
                  [46, -170],
                  [50, -162],
                  [46, -158],
                  [42, -162],
                ],
                true,
                4,
              ),
            ),
            G.white,
          ],
        ],
        2.2 * s,
      ),
    );
  // gloves last, nearest. The fingers carry on along the arm, from shoulder to hand, and the
  // thumb goes on whichever side faces in toward the body (or up, when the arm points sideways),
  // the way a hand hangs or reaches. Choosing the mirror per hand keeps the thumb from flipping out.
  hands.forEach((h, i) => {
    const sh = shoulders[i],
      a = pose.grip?.[i] ?? Math.atan2(h[1] - sh[1], h[0] - sh[0]),
      inward = i === 0 ? 1 : -1,
      // thumb of an unmirrored glove rotated by a; the mirrored one is its opposite
      thumbOut = Math.sin(a) * inward + -Math.cos(a) * -0.6 < 0;
    out.push(glove(h, thumbOut ? a - Math.PI : a, 0.85 * s, thumbOut));
  });
  return out;
};

// ---------------------------------------------------------------- Gary from HR
// a rock pigeon in side view, facing left (mirror to face right); origin between the feet
export type GaryMood = "glare" | "yell" | "calm" | "salute";
export const gary = (
  o: P,
  s: number,
  mood: GaryMood = "glare",
  mirror = false,
): Part[] => {
  const glare = mood === "glare" || mood === "yell";
  // the wing lifts round its shoulder when Gary yells or salutes
  const lift = mood === "yell" ? -0.7 : mood === "salute" ? -1.1 : 0;
  const W = (pts: P[]) =>
    pts.map(([x, y]) => {
      const dx = x + 30,
        dy = y + 120,
        c = Math.cos(lift),
        si = Math.sin(lift);
      return [-30 + dx * c - dy * si, -120 + dx * si + dy * c] as P;
    });
  const T = (pts: P[]) => place(pts, o, s, 0, mirror),
    out: Part[] = [];
  out.push(
    solid(
      [
        [
          T(
            sm(
              [
                [120, -66],
                [176, -70],
                [186, -54],
                [150, -44],
                [114, -48],
              ],
              true,
              4,
            ),
          ),
          G.dark,
        ],
      ],
      3.2 * s,
    ),
  );
  [
    [-24, -14, -26, 0],
    [10, -14, 10, 0],
  ].forEach(([x0, y0, x1, y1]) =>
    out.push(
      lines([
        {
          pts: T([
            [x0, y0],
            [x1, y1],
          ]),
          w: 7 * s,
        },
        {
          pts: T([
            [x1, y1],
            [x1 - 20, y1 + 2],
          ]),
          w: 5 * s,
        },
        {
          pts: T([
            [x1, y1],
            [x1 + 16, y1 + 2],
          ]),
          w: 5 * s,
        },
      ]),
    ),
  );
  const body = T(
    sm(
      [
        [-60, -150],
        [-82, -120],
        [-90, -84],
        [-78, -46],
        [-48, -20],
        [0, -12],
        [44, -22],
        [88, -42],
        [138, -52],
        [160, -58],
        [140, -72],
        [98, -88],
        [62, -116],
        [20, -142],
        [-24, -154],
      ],
      true,
      5,
    ),
  );
  out.push(
    solid(
      [
        [body, G.mid],
        [
          T(
            sm(
              [
                [-58, -150],
                [-84, -122],
                [-88, -96],
                [-60, -104],
                [-34, -128],
                [-22, -152],
              ],
              true,
              4,
            ),
          ),
          G.dark,
        ],
      ],
      3.4 * s,
      [],
      { outline: [w(body)] },
    ),
  );
  out.push(
    solid(
      [
        [
          T(
            W(
              sm(
                [
                  [-34, -122],
                  [16, -128],
                  [70, -100],
                  [130, -62],
                  [64, -58],
                  [6, -70],
                  [-34, -94],
                ],
                true,
                5,
              ),
            ),
          ),
          G.deep,
        ],
      ],
      3.2 * s,
      [
        { pts: T(W(qb([10, -104], [40, -96], [70, -80]))), w: 5 * s },
        { pts: T(W(qb([24, -86], [52, -80], [84, -68]))), w: 5 * s },
      ],
    ),
  );
  // the HR lanyard badge and the tie
  out.push(
    solid([[T(rect(-58, -108, -30, -78)), G.white]], 2.6 * s, [
      {
        pts: T([
          [-52, -96],
          [-36, -96],
        ]),
        w: 2 * s,
      },
      {
        pts: T([
          [-52, -88],
          [-40, -88],
        ]),
        w: 2 * s,
      },
    ]),
  );
  out.push(
    solid(
      [
        [
          T([
            [-78, -152],
            [-66, -152],
            [-64, -112],
            [-72, -98],
            [-80, -112],
          ]),
          RED,
        ],
      ],
      2.6 * s,
    ),
  );
  const head = T(
    sm(
      [
        [-84, -170],
        [-80, -196],
        [-58, -212],
        [-32, -208],
        [-16, -188],
        [-20, -164],
        [-44, -152],
        [-72, -152],
      ],
      true,
      5,
    ),
  );
  out.push(solid([[head, G.light]], 3.4 * s));
  if (mood === "yell")
    out.push(
      solid(
        [
          [
            T([
              [-82, -188],
              [-116, -190],
              [-84, -178],
            ]),
            INK,
          ],
          [
            T([
              [-82, -174],
              [-112, -160],
              [-82, -166],
            ]),
            INK,
          ],
        ],
        2.6 * s,
      ),
    );
  else
    out.push(
      solid(
        [
          [
            T([
              [-82, -184],
              [-114, -175],
              [-82, -168],
            ]),
            INK,
          ],
        ],
        2.6 * s,
      ),
    );
  out.push(solid([[T(ell(-84, -183, 7, 5, 0, 12)), G.white]], 2.2 * s));
  const eye = T(ell(-58, -186, 11, 11, 0, 18));
  out.push(
    solid(
      [
        [eye, G.white],
        [T(ell(-62, -184, 5, 6, 0, 12)), INK],
      ],
      2.6 * s,
      glare
        ? [{ pts: T(qb([-72, -194], [-58, -198], [-44, -190])), w: 6 * s }]
        : [],
    ),
  );
  out.push(
    solid(
      [
        [
          T(
            sm(
              [
                [-86, -204],
                [-80, -226],
                [-52, -236],
                [-24, -226],
                [-18, -206],
                [-50, -212],
              ],
              true,
              5,
            ),
          ),
          G.deep,
        ],
        [
          T(
            sm(
              [
                [-86, -208],
                [-124, -206],
                [-126, -200],
                [-84, -200],
              ],
              true,
              3,
            ),
          ),
          G.deep,
        ],
      ],
      3 * s,
    ),
  );
  return out;
};

// ---------------------------------------------------------------- props
export const desk = (x: number, y: number, wd: number, h = 96): Part[] => [
  solid([[rect(x + 10, y + 18, x + wd - 10, y + h), G.dark]], 3.4, [
    {
      pts: rect(x + 26, y + 34, x + wd / 2 - 8, y + h - 14),
      w: 3,
      closed: true,
    },
    {
      pts: rect(x + wd / 2 + 8, y + 34, x + wd - 26, y + h - 14),
      w: 3,
      closed: true,
    },
    {
      pts: ell(x + wd / 4 + 9, y + (h + 20) / 2, 5, 5, 0, 10),
      w: 3,
      closed: true,
    },
    {
      pts: ell(x + (3 * wd) / 4 - 9, y + (h + 20) / 2, 5, 5, 0, 10),
      w: 3,
      closed: true,
    },
  ]),
  solid([[rect(x, y, x + wd, y + 18), G.deep]], 3.4),
];
export const paperStack = (x: number, y: number, n: number, wd = 70): Part[] =>
  Array.from({ length: n }, (_, i) => {
    const dx = ((i * 37) % 9) - 4,
      yy = y - (i + 1) * 12;
    return solid([[rect(x + dx, yy, x + dx + wd, yy + 12), G.white]], 2.4);
  });
export const slipShape = (c: P, a: number, s = 1): P[] =>
  place(rect(-20, -13, 20, 13), c, s, a);
export const slip = (c: P, a: number, s = 1): Part => {
  const sh = slipShape(c, a, s);
  return solid([[sh, G.white]], 2.6, [
    {
      pts: place(
        [
          [-12, -2],
          [12, -2],
        ],
        c,
        s,
        a,
      ),
      w: 2,
    },
    {
      pts: place(
        [
          [-12, 5],
          [6, 5],
        ],
        c,
        s,
        a,
      ),
      w: 2,
    },
  ]);
};
// a pneumatic tube: a brass sleeve round a centreline, with joint bands
export const tube = (c: P[], r: number, bandsAt: number[] = []): Part[] => {
  const body = sleeve(c, r, r);
  return [
    solid([[body, G.brass]], 3.6, [
      {
        pts: c.map(([x, y], i) => {
          const q = c[Math.min(c.length - 1, i + 1)],
            o = c[Math.max(0, i - 1)],
            dx = q[0] - o[0],
            dy = q[1] - o[1],
            l = Math.hypot(dx, dy) || 1;
          return [x - (dy / l) * r * 0.45, y + (dx / l) * r * 0.45] as P;
        }),
        w: 3,
        col: G.light,
      },
      ...bandsAt.map((t) => {
        const i = Math.round(t * (c.length - 1)),
          q = c[Math.min(c.length - 1, i + 1)],
          o = c[Math.max(0, i - 1)],
          dx = q[0] - o[0],
          dy = q[1] - o[1],
          l = Math.hypot(dx, dy) || 1;
        return {
          pts: [
            [c[i][0] - (dy / l) * (r + 3), c[i][1] + (dx / l) * (r + 3)],
            [c[i][0] + (dy / l) * (r + 3), c[i][1] - (dx / l) * (r + 3)],
          ] as P[],
          w: 6,
        };
      }),
    ]),
  ];
};
// a flared receiver mouth at the end of a tube, opening toward `ang`
export const mouth = (o: P, ang: number, s = 1): Part => {
  const outer = place(
    sm(
      [
        [0, -26],
        [30, -40],
        [44, -40],
        [44, 40],
        [30, 40],
        [0, 26],
      ],
      true,
      4,
    ),
    o,
    s,
    ang,
  );
  const hole = place(ell(44, 0, 10, 36, 0, 22), o, s, ang);
  return solid(
    [
      [outer, G.mid],
      [hole, INK],
    ],
    3.4,
    [],
    { outline: [w(outer)] },
  );
};
// the applicant's form, flying: a sheet with lines, a box and the red checkmark
export const form = (o: P, a: number, s = 1): Part[] => {
  const T = (pts: P[]) => place(pts, o, s, a);
  const sheet = T(
    sm(
      [
        [-60, -42],
        [-10, -50],
        [56, -44],
        [64, 6],
        [54, 46],
        [-8, 38],
        [-58, 46],
        [-64, 0],
      ],
      true,
      5,
    ),
  );
  return [
    solid([[sheet, G.white]], 3.6, [
      ...[-18, -2, 14, 28].map((y) => ({
        pts: T([
          [-30, y],
          [34, y],
        ]),
        w: 2.4,
      })),
      { pts: T(rect(-52, -34, -30, -12)), w: 3, closed: true },
      {
        pts: T([
          [-54, -24],
          [-44, -12],
          [-22, -46],
        ]),
        w: 7,
        col: RED,
      },
    ]),
  ];
};
export const speed = (from: P, to: P, n = 3, spread = 22): Part => {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    l = Math.hypot(dx, dy) || 1,
    nx = -dy / l,
    ny = dx / l;
  return lines(
    Array.from({ length: n }, (_, i) => {
      const k = (i - (n - 1) / 2) * spread;
      return {
        pts: [
          [from[0] + nx * k, from[1] + ny * k],
          [
            from[0] + dx * (0.55 + 0.1 * (i % 2)) + nx * k,
            from[1] + dy * (0.55 + 0.1 * (i % 2)) + ny * k,
          ],
        ] as P[],
        w: 3.4,
      };
    }),
  );
};
