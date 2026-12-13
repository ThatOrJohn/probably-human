import { useEffect, useRef, useState } from "react";
import type { Case } from "../case";

// Two beats per bar. Melody slots are swung sixteenths, zero is a rest.
const rag = [
  [48, 43, [60, 64, 67], [76, 0, 79, 81, 0, 79, 76, 72]],
  [45, 40, [61, 64, 67], [73, 76, 0, 79, 81, 0, 79, 76]],
  [50, 45, [62, 65, 69], [77, 0, 81, 84, 0, 81, 77, 74]],
  [43, 38, [59, 65, 67], [71, 74, 0, 77, 79, 0, 74, 75]],
  [48, 43, [60, 64, 67], [76, 0, 79, 81, 0, 79, 76, 72]],
  [41, 48, [60, 65, 69], [77, 81, 0, 84, 83, 0, 81, 77]],
  [43, 38, [59, 65, 67], [79, 0, 76, 74, 0, 71, 74, 77]],
  [48, 43, [60, 64, 67], [76, 0, 72, 0, 0, 67, 72, 75]],
  [41, 48, [60, 65, 69], [77, 0, 0, 76, 77, 81, 0, 84]],
  [42, 48, [60, 63, 69], [0, 81, 78, 75, 72, 0, 0, 75]],
  [43, 48, [60, 64, 67], [76, 79, 0, 84, 0, 79, 76, 72]],
  [45, 40, [61, 64, 67], [73, 0, 76, 79, 0, 81, 82, 81]],
  [50, 45, [60, 62, 66], [78, 0, 81, 84, 0, 81, 78, 74]],
  [43, 38, [59, 65, 67], [79, 0, 0, 77, 74, 0, 71, 74]],
  [48, 43, [60, 64, 67], [72, 76, 0, 79, 84, 0, 79, 76]],
  [48, 43, [60, 64, 67], [72, 0, 0, 0, 0, 67, 71, 74]],
] as const;

function tone(ctx: AudioContext, at: number, hz: number, duration: number,
              level: number, wave?: PeriodicWave) {
  const source = ctx.createOscillator();
  if (wave) source.setPeriodicWave(wave);
  source.frequency.value = hz;
  const volume = ctx.createGain();
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(volume).connect(ctx.destination);
  source.start(at);
  source.stop(at + duration);
}

function playRag(ctx: AudioContext) {
  const keys = ctx.createPeriodicWave(new Float32Array(7), [0, 1, .48, .23, .08, .11, .04]);
  function strike(at: number, midi: number, level: number) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    tone(ctx, at, hz, .54, level, keys);
    // A slightly sharp second string gives the treble its saloon wobble.
    if (midi >= 70) tone(ctx, at, hz * 1.005, .41, level * .55, keys);
  }
  const beat = 60 / 106;
  let next = ctx.currentTime + .03;
  let bar = 0;
  function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime + .03;
    while (next < ctx.currentTime + .25) {
      const [bass, fifth, chord, tune] = rag[bar];
      for (const i of [0, 1]) {
        strike(next + i * beat, i ? fifth : bass, .075);
        for (const key of chord) strike(next + (i + .5) * beat, key, .032);
      }
      tune.forEach((key, i) => {
        if (key) strike(next + (i + (i % 2) * .18) * beat / 4, key, .068);
      });
      next += beat * 2;
      bar = (bar + 1) % rag.length;
    }
  }
  schedule();
  return window.setInterval(schedule, 100);
}

function clack(ctx: AudioContext, delay = 0, stamp = false) {
  const at = ctx.currentTime + delay;
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .065), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] = (Math.random() - .5) * .35 * Math.exp(-7 * i / data.length);
  const hit = ctx.createBufferSource();
  hit.buffer = noise;
  hit.playbackRate.value = stamp ? .42 : 1;
  hit.connect(ctx.destination);
  hit.start(at);
  tone(ctx, at, stamp ? 97 : 440, stamp ? .24 : .045, stamp ? .32 : .09);
  tone(ctx, at + .028, stamp ? 180 : 1240, .06, .055);
}

function bell(ctx: AudioContext, delay = 0) {
  tone(ctx, ctx.currentTime + delay, 986, .95, .1);
  tone(ctx, ctx.currentTime + delay, 2610, .49, .035);
}

export function Sound({ file }: { file: Case }) {
  const [music, setMusic] = useState<AudioContext>();
  const [effects, setEffects] = useState<AudioContext>();
  const previous = useRef(file);
  const [unavailable, setUnavailable] = useState(false);

  function toggle(channel: "music" | "effects") {
    const set = channel === "music" ? setMusic : setEffects;
    if (channel === "music" ? music : effects) return set(undefined);
    try {
      const ctx = new AudioContext();
      set(ctx);
      void ctx.resume().catch(() => {
        if (ctx.state !== "closed") {
          set(undefined);
          setUnavailable(true);
        }
      });
      if (channel === "effects") bell(ctx);
    } catch {
      setUnavailable(true);
    }
  }

  useEffect(() => {
    if (!music) return;
    const timer = playRag(music);
    return () => {
      clearInterval(timer);
      void music.close();
    };
  }, [music]);

  useEffect(() => () => { void effects?.close(); }, [effects]);

  useEffect(() => {
    function visibility() {
      for (const ctx of [music, effects]) {
        if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume());
      }
    }
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [music, effects]);

  useEffect(() => {
    const last = previous.current;
    previous.current = file;
    if (!effects || document.hidden) return;
    if (file.phase !== last.phase) {
      switch (file.phase) {
        case "verified":
          clack(effects, 0, true);
          bell(effects, .16);
          break;
        case "withdrawn":
        case "expired":
        case "robot":
          clack(effects, 0, true);
          break;
        case "question":
        case "countdown":
          bell(effects);
          break;
        default:
          for (const delay of [0, .085, .19]) clack(effects, delay);
      }
    } else if (file.count !== last.count || file.moved !== last.moved || file.sample !== last.sample) {
      clack(effects);
    }
  }, [file, effects]);

  return (
    <span className="sound" role="group" aria-label="Office audio">
      <button aria-pressed={!!music} onClick={() => toggle("music")}>Music</button>
      <button aria-pressed={!!effects} onClick={() => toggle("effects")}>Effects</button>
      {unavailable && <span role="status">Audio unavailable</span>}
    </span>
  );
}
