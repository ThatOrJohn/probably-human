"use client";

// The office stage: the rubber-hose cutaway, redrawn on a canvas 12 times a second from the case.
// The drawing runs in a worker on an OffscreenCanvas, so the page stays free for input; browsers
// without one draw on the page as before. The loop pauses while the stage is scrolled away.
// The canvas is decoration (aria-hidden); every control, status and verdict stays in HTML.
// Wide screens see the whole building. Narrow screens follow the active desk.
// Reduced motion holds each pose: one drawing per change of state, no line boil, no grain.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Case } from "../case";
import { Sound } from "./sound";
import type { PaintMsg } from "./paint.worker";
import type { Env, Layer } from "./vendor/core";
import { draw, H, roster, W, type Desk, type Shot, type Tag } from "./scene";

const FPS = 12;
const desks: Desk[] = ["answer", "weather", "patience", "paperwork"];
// What the camera keeps in view on a narrow screen: the stations at work, in building coordinates
// [x0, y0, x1, y1]. It zooms in as far as that box allows, up to ZOOM, so nobody on the clock is
// cut off at the sides.
type Box = [number, number, number, number];
const ZOOM = 2.5;
const RECEPTION: Box = [110, 500, 800, 800];
const SWEEPER: Box = [1180, 500, 1560, 800];
const frameFor = (s: Shot): Box => {
  const p = s.phase;
  const boxes: Box[] =
    p === "opening"
      ? [
          [110, 0, 900, 500], // weather desk, the balloon going up
          ...(s.t < 1.6 ? [RECEPTION] : []), // reception confiscating the checkmark
        ]
      : p === "review"
        ? [
            [150, 220, 1490, 560], // the four inspectors
            ...(s.expedited ? [[1480, 300, 1660, 560] as Box] : []), // Gary in a temper
            ...(s.reports.length ? [[600, 500, 900, 790] as Box] : []), // filing
          ]
        : p === "countdown" || p === "verified"
          ? [[280, 780, 1320, 1080]] // the stamp vault: winch crew, stamp, holder
          : p === "withdrawn"
            ? [[1180, 800, 1660, 1080]] // the shredder
            : [RECEPTION];
  // a hurry slip brings the sweeper on, wherever the case is
  if (p !== "expired" && s.hurryAge < 3) boxes.push(SWEEPER);
  return boxes.reduce((a, b) => [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[2], b[2]),
    Math.max(a[3], b[3]),
  ]);
};

// Where a Shot gets drawn: in a worker when the browser can hand it the canvas, else on the page.
type Painter = {
  size(w: number, h: number, scale: number): void;
  paint(shot: Shot): void;
  slow(): boolean; // drawings have been taking too long: halve the rate
  stop(): void;
};
const SLOW_MS = 70;

function inWorker(el: HTMLCanvasElement): Painter {
  const worker = new Worker(new URL("./paint.worker.ts", import.meta.url), {
    type: "module",
  });
  const off = el.transferControlToOffscreen();
  worker.postMessage({ canvas: off } satisfies PaintMsg, [off]);
  // one drawing in flight at a time; if the worker falls behind, only the newest Shot waits
  let busy = false,
    next: Shot | null = null,
    slow = 0;
  const send = (shot: Shot) => {
    busy = true;
    worker.postMessage({ shot } satisfies PaintMsg);
  };
  worker.onmessage = ({ data }: MessageEvent<{ ms: number }>) => {
    slow = data.ms > SLOW_MS ? slow + 1 : Math.max(0, slow - 1);
    busy = false;
    if (next) {
      const s = next;
      next = null;
      send(s);
    }
  };
  return {
    size: (w, h, scale) =>
      worker.postMessage({ size: [w, h, scale] } satisfies PaintMsg),
    paint: (shot) => (busy ? (next = shot) : send(shot)),
    slow: () => slow > 3,
    stop: () => worker.terminate(),
  };
}

function onPage(el: HTMLCanvasElement): Painter {
  const env: Env = {
    W,
    H,
    scale: 1,
    cache: new Map(),
    canvas: (w, h): Layer => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return { canvas: c, ctx: c.getContext("2d")! };
    },
  };
  let slow = 0;
  return {
    size: (w, h, scale) => {
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      env.scale = scale;
    },
    paint: (shot) => {
      const ctx = el.getContext("2d");
      if (!ctx || !el.width || !el.height) return;
      const t0 = performance.now();
      draw(ctx, env, shot);
      slow = performance.now() - t0 > SLOW_MS ? slow + 1 : Math.max(0, slow - 1);
    },
    slow: () => slow > 3,
    stop: () => {},
  };
}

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
  const film = useRef<HTMLDivElement>(null);
  const painter = useRef<Painter | null>(null);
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
    const holder = film.current,
      wrap = box.current;
    if (!holder || !wrap) return;
    // a fresh canvas per run: a canvas can be handed to a worker only once
    const el = document.createElement("canvas");
    holder.replaceChildren(el);
    const p =
      "transferControlToOffscreen" in el ? inWorker(el) : onPage(el);
    painter.current = p;
    let frame = 0,
      timer = 0,
      onScreen = true,
      stopped = false;
    const fit = () => {
      // follow the action only on a phone-width screen (the same 720px breakpoint as style.css).
      // The canvas is drawn for the closest zoom, so zooming out to fit a wide scene never
      // needs a redraw at a new size.
      // A laptop window between 1101 and 1223px puts the stage under 720px beside the form, and
      // should still show the whole office.
      const r = wrap.getBoundingClientRect(),
        isNarrow = matchMedia("(max-width: 720px)").matches,
        cssW = isNarrow ? r.width * ZOOM : r.width;
      setNarrow(isNarrow);
      const scale = Math.min(
        1,
        (cssW * Math.min(devicePixelRatio || 1, 2)) / W,
      );
      p.size(Math.round(W * scale), Math.round(H * scale), scale);
    };
    const paint = () =>
      p.paint(
        still
          ? { ...shotFor(0, performance.now()), still: true, t: 99 }
          : shotFor(frame, performance.now()),
      );
    const tick = () => {
      if (stopped) return;
      if (!document.hidden && onScreen) {
        frame++;
        paint();
      }
      timer = window.setTimeout(tick, 1000 / (p.slow() ? FPS / 2 : FPS));
    };
    const ro = new ResizeObserver(() => {
      fit();
      paint();
    });
    ro.observe(wrap);
    // nobody is watching: stop drawing until the stage comes back into view
    const io = new IntersectionObserver(
      ([e]) => (onScreen = e.isIntersecting),
      { rootMargin: "200px" },
    );
    io.observe(wrap);
    fit();
    paint();
    if (!still) tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ro.disconnect();
      io.disconnect();
      p.stop();
      painter.current = null;
      el.remove();
    };
    // the loop reads the latest case through `shot`; it restarts only when motion is toggled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // reduced motion: draw once per change instead of looping
  useEffect(() => {
    if (still)
      painter.current?.paint({
        ...shotFor(0, performance.now()),
        still: true,
        t: 99,
      });
  });

  const shot = shotFor(0, at);
  const [x0, y0, x1, y1] = frameFor(shot);
  // the stage has the building's 16:9 shape, so one zoom fits the box both ways
  const zoom = Math.max(1, Math.min(ZOOM, W / (x1 - x0), H / (y1 - y0)));
  // translate percentages are of the zoomed camera itself; keep the view inside the building
  const off = (c: number, size: number) =>
    Math.max(-(1 - 1 / zoom), Math.min(0, -c / size + 1 / (2 * zoom))) * 100;
  const pan = narrow
    ? {
        transform: `translate(${off((x0 + x1) / 2, W).toFixed(2)}%, ${off((y0 + y1) / 2, H).toFixed(2)}%)`,
        width: (zoom * 100).toFixed(2) + "%",
      }
    : undefined;
  const tags = roster(shot);
  return (
    <>
      <div className={"stage" + (narrow ? " narrow" : "")} ref={box}>
        <div className="camera" style={pan}>
          <div className="film" ref={film} aria-hidden />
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
