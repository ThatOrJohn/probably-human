"use client";

// The office stage: the rubber-hose cutaway, redrawn on a canvas 12 times a second from the case.
// The canvas is decoration (aria-hidden); every control, status and verdict stays in HTML.
// Wide screens see the whole building. Narrow screens follow the active desk.
// Reduced motion holds each pose: one drawing per change of state, no line boil, no grain.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Case } from "../case";
import { Sound } from "./sound";
import type { Env, Layer } from "./vendor/core";
import { draw, H, roster, W, type Desk, type Shot, type Tag } from "./scene";

const FPS = 12;
const desks: Desk[] = ["answer", "weather", "patience", "paperwork"];
// where the camera looks on a narrow screen, by phase (building coordinates)
const focus = (phase: Case["phase"]): [number, number] =>
  phase === "opening"
    ? [700, 150]
    : phase === "review"
      ? [1060, 380]
      : phase === "countdown" || phase === "verified"
        ? [1000, 900]
        : phase === "withdrawn"
          ? [1380, 900]
          : [440, 640];
const ZOOM = 2.5;

function reportsOf(file: Case, connected: boolean, t: number): Desk[] {
  if (connected)
    return desks.filter((d) =>
      file.log.some((e) => e.primitive === "Inspection · " + d),
    );
  // Simulated office: inspectors finish on a timer. The page labels the whole case as simulated.
  if (file.phase === "review") return desks.filter((_, i) => t > 2 + i * 2);
  return file.phase === "countdown" || file.phase === "verified" ? desks : [];
}

export function Stage({
  file,
  connected,
  now,
  children,
}: {
  file: Case;
  connected: boolean;
  now: number;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ file, connected, now, still: false });
  const phaseAt = useRef({ phase: file.phase, at: 0 });
  const hurry = useRef({ count: 0, at: -Infinity });
  const [narrow, setNarrow] = useState(false);
  // the labels follow the clock even after the case ends and the page stops ticking
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const [still, setStill] = useState(false);

  // timestamps for the animation: when the phase began, when the last hurry slip arrived
  const at = typeof performance === "undefined" ? 0 : performance.now();
  if (phaseAt.current.phase !== file.phase)
    phaseAt.current = { phase: file.phase, at };
  if (file.count > hurry.current.count)
    hurry.current = { count: file.count, at };
  if (file.count < hurry.current.count)
    hurry.current = { count: file.count, at: -Infinity };

  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const upd = () => setStill(m.matches);
    upd();
    m.addEventListener("change", upd);
    return () => m.removeEventListener("change", upd);
  }, []);

  latest.current = { file, connected, now, still };
  // the shot to draw: reads the latest props through a ref, so the loop never holds a stale case
  const shotFor = (frame: number, ms: number): Shot => {
    const { file, connected, now, still } = latest.current;
    const t = (ms - phaseAt.current.at) / 1000;
    return {
      phase: file.phase,
      t,
      frame,
      still,
      count: file.count,
      hurryAge: (ms - hurry.current.at) / 1000,
      reports: reportsOf(file, connected, t),
      expedited: connected
        ? !!file.expedited
        : file.count >= 3 && file.phase === "review",
      left: file.deadline ? Math.max(0, (file.deadline - now) / 1000) : 0,
    };
  };

  useEffect(() => {
    const el = canvas.current,
      wrap = box.current;
    if (!el || !wrap) return;
    const cache = new Map<string, unknown>();
    const env: Env = {
      W,
      H,
      scale: 1,
      cache,
      canvas: (w, h): Layer => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return { canvas: c, ctx: c.getContext("2d")! };
      },
    };
    let frame = 0,
      timer = 0,
      slow = 0,
      stopped = false;
    const fit = () => {
      const r = wrap.getBoundingClientRect(),
        isNarrow = r.width < 720,
        cssW = isNarrow ? r.width * ZOOM : r.width;
      setNarrow(isNarrow);
      const scale = Math.min(
        1,
        (cssW * Math.min(devicePixelRatio || 1, 2)) / W,
      );
      const w = Math.round(W * scale),
        h = Math.round(H * scale);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      env.scale = scale;
    };
    const paint = () => {
      const ctx = el.getContext("2d");
      if (!ctx || !el.width || !el.height) return;
      const t0 = performance.now();
      draw(ctx, env, shotFor(frame, t0));
      // a slow device drops to six drawings a second rather than stutter
      slow = performance.now() - t0 > 70 ? slow + 1 : Math.max(0, slow - 1);
    };
    const tick = () => {
      if (stopped) return;
      if (!document.hidden) {
        frame++;
        paint();
      }
      timer = window.setTimeout(tick, 1000 / (slow > 3 ? FPS / 2 : FPS));
    };
    const ro = new ResizeObserver(() => {
      fit();
      paint();
    });
    ro.observe(wrap);
    fit();
    paint();
    if (!still) tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ro.disconnect();
    };
    // the loop reads the latest case through `shot`; it restarts only when motion is toggled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // reduced motion: draw once per change instead of looping
  useEffect(() => {
    if (!still) return;
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx || !el.width || !el.height) return;
    const env: Env = {
      W,
      H,
      scale: el.width / W,
      cache: new Map(),
      canvas: (w, h) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return { canvas: c, ctx: c.getContext("2d")! };
      },
    };
    draw(ctx, env, { ...shotFor(0, performance.now()), still: true, t: 99 });
  });

  const [fx, fy] = focus(file.phase);
  // translate percentages are of the zoomed camera itself; keep the view inside the building
  const off = (c: number, size: number) =>
    Math.max(-(1 - 1 / ZOOM), Math.min(0, -c / size + 1 / (2 * ZOOM))) * 100;
  const pan = narrow
    ? {
        transform: `translate(${off(fx, W).toFixed(2)}%, ${off(fy, H).toFixed(2)}%)`,
        width: ZOOM * 100 + "%",
      }
    : undefined;
  const tags = roster(shotFor(0, at));
  return (
    <>
      <div className={"stage" + (narrow ? " narrow" : "")} ref={box}>
        <div className="camera" style={pan}>
          <canvas ref={canvas} aria-hidden />
          <ul className="tags" aria-hidden>
            {tags.map((g) => (
              <li
                key={g.id}
                className={"tag " + g.state}
                style={{
                  left: ((g.x / W) * 100).toFixed(2) + "%",
                  top: ((g.y / H) * 100).toFixed(2) + "%",
                }}
              >
                <b>{g.state === "done" ? "✓ " + g.name : g.name}</b>
                <span>{g.note}</span>
                {g.via && <i>{g.via}</i>}
              </li>
            ))}
          </ul>
          {children}
        </div>
      </div>
      <p className="now">
        <span><b>Now</b> {caption(file.phase, tags)}</span>
        <Sound file={file} />
      </p>
    </>
  );
}

// One sentence on what the office is doing, from the same roster as the labels.
function caption(phase: Case["phase"], tags: Tag[]) {
  if (tags.some((g) => g.state === "party"))
    return "Stamped. The whole office is celebrating.";
  if (phase === "expired") return "The office has closed for the day.";
  const busy = tags.filter((g) => g.state === "working");
  if (busy.length)
    return busy.map((g) => g.name + ": " + g.note).join(" · ") + ".";
  if (phase === "review")
    return "Every report is filed. Everyone is waiting for the evidence window to close.";
  return "Nobody is working. As usual.";
}
