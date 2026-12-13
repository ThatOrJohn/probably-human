// The office painter, off the main thread. The page hands over its canvas once, then sends a size
// whenever the stage resizes and a Shot for every drawing. `draw` is the same pure function the page
// would run itself; here a frame costs the page nothing but a postMessage.
// Replies with how long each drawing took, so the page can drop to half rate on a slow device.
import { draw, H, W, type Shot } from "./scene";
import type { Ctx, Env, Layer } from "./vendor/core";

export type PaintMsg =
  | { canvas: OffscreenCanvas }
  | { size: [w: number, h: number, scale: number] }
  | { shot: Shot };

let ctx: Ctx | null = null;
const env: Env = {
  W,
  H,
  scale: 1,
  cache: new Map(),
  canvas: (w, h): Layer => {
    const c = new OffscreenCanvas(w, h);
    return { canvas: c, ctx: c.getContext("2d") as unknown as Ctx };
  },
};

self.onmessage = ({ data }: MessageEvent<PaintMsg>) => {
  if ("canvas" in data) {
    ctx = data.canvas.getContext("2d") as unknown as Ctx;
  } else if ("size" in data) {
    const [w, h, scale] = data.size,
      c = ctx?.canvas;
    if (c && (c.width !== w || c.height !== h)) {
      c.width = w;
      c.height = h;
    }
    env.scale = scale;
  } else if (ctx && ctx.canvas.width && ctx.canvas.height) {
    const t0 = performance.now();
    draw(ctx, env, data.shot);
    self.postMessage({ ms: performance.now() - t0 });
    return;
  }
  if ("shot" in data) self.postMessage({ ms: 0 });
};
