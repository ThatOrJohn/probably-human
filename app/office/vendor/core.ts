// Vendored from anidoodle 0.10.2 (Apache-2.0, see LICENSE and NOTICE in this folder).
// MODIFIED: trimmed to the types and noise helpers the rubber-hose kit uses; clamp from
// gallery.ts and cut from koiDrawKit.ts copied in; Env reduced to the fields this game supplies.
export type P = [number, number];
export type Ctx = CanvasRenderingContext2D;
export type Layer = { canvas: CanvasImageSource & { width: number; height: number }; ctx: Ctx };
export type Env = { W: number; H: number; scale: number; canvas(w: number, h: number): Layer; cache: Map<string, unknown> };
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const noiseCache = new Map<number, { perm: Uint16Array; gx: Float32Array; gy: Float32Array }>();
const table = (seed: number) => {
  let t = noiseCache.get(seed);
  if (!t) { const r = rng(seed * 7919 + 13), perm = new Uint16Array(512), gx = new Float32Array(256), gy = new Float32Array(256); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); } t = { perm, gx, gy }; noiseCache.set(seed, t); }
  return t;
};
const noise2 = (seed: number, x: number, y: number, px = 0, py = 0): number => {
  const { perm, gx, gy } = table(seed);
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const w = (v: number, p: number) => (p > 0 ? ((v % p) + p) % p : v) & 255;
  const g = (ix: number, iy: number, dx: number, dy: number) => { const h = perm[perm[w(ix, px)] + w(iy, py)]; return gx[h] * dx + gy[h] * dy; };
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = g(x0, y0, fx, fy), b = g(x0 + 1, y0, fx - 1, fy), c = g(x0, y0 + 1, fx, fy - 1), d = g(x0 + 1, y0 + 1, fx - 1, fy - 1);
  return a + sx * (b - a) + sy * (c + sx * (d - c) - (a + sx * (b - a)));
};
export const fractal = (seed: number, x: number, y: number, fx: number, fy: number, oct: number, tile = 0): number => {
  let sum = 0, amp = 1, px = tile ? Math.max(1, Math.round(fx * tile)) : 0, py = tile ? Math.max(1, Math.round(fy * tile)) : 0;
  let kx = tile ? px / tile : fx, ky = tile ? py / tile : fy;
  for (let o = 0; o < oct; o++) { sum += noise2(seed + o * 101, x * kx, y * ky, px, py) * amp; amp *= 0.5; kx *= 2; ky *= 2; px *= 2; py *= 2; }
  return (sum + 1) / 2;
};
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const cut = (s: P[], q: number): P[] => {
  if (q >= 1) return s;
  const cum = [0]; for (let i = 1; i < s.length; i++) cum.push(cum[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
  const want = cum[cum.length - 1] * Math.max(0, q), out: P[] = [s[0]];
  for (let i = 1; i < s.length; i++) {
    if (cum[i] <= want) { out.push(s[i]); continue; }
    const f = (want - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); out.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f]); break;
  }
  return out.length > 1 ? out : [s[0], s[0]];
};
