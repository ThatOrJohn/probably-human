import { useEffect, useRef, useState } from "react";
import { samples, type Case } from "./case";
import { StepDetails } from "./step-details";
import {
  trace,
  snapshot,
  stages,
  desks,
  type Entry,
  type Stage,
} from "./trace";
import "./monitor.css";

const seconds = (ms: number) => (ms / 1000).toFixed(2) + "s";
const speeds = [1, 2, 4];
const isSlip = (e: Entry) => e.action.startsWith("Hurry slip");
const symbols = { idle: "○", pending: "…", active: "◉", done: "✓", halt: "×" };
const labels = {
  idle: "Idle",
  pending: "Awaiting report",
  active: "Active",
  done: "Complete",
  halt: "Stopped",
};
export function Monitor({
  file,
  connected,
  finished,
}: {
  file: Case;
  connected: boolean;
  finished: boolean;
}) {
  const [clock, setClock] = useState(Date.now);
  const [cursor, seek] = useState<number | null>(null);
  const [playing, play] = useState(false);
  const [filter, select] = useState<Stage | null>(null);
  const [query, search] = useState("");
  const [speed, setSpeed] = useState(1);
  const [localRuns, setLocalRuns] = useState(false);
  const stream = useRef<HTMLDivElement>(null);
  // The Inngest dev server only exists beside a local office.
  useEffect(() => {
    setLocalRuns(
      connected && ["localhost", "127.0.0.1"].includes(location.hostname),
    );
  }, [connected]);
  // Return to the newest events when the filter changes, without closing open rows.
  useEffect(() => {
    stream.current?.scrollTo({ top: 0 });
  }, [filter, query]);
  // Keep the selected desk open through intake. Clear it when the case is reset.
  useEffect(() => {
    if (!file.id) {
      select(null);
      search("");
      play(false);
      seek(null);
    }
  }, [file.id]);
  const start = file.log[0]?.at ?? 0;
  const end = finished
    ? file.log.at(-1)!.at
    : start
      ? Math.max(clock, file.log.at(-1)!.at)
      : 0;
  useEffect(() => {
    if (!start || finished) return;
    const timer = setInterval(() => setClock(Date.now()), 100);
    return () => clearInterval(timer);
  }, [start, finished]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => seek((old) => Math.min(end, (old ?? start) + 100 * speed)),
      100,
    );
    return () => clearInterval(timer);
  }, [playing, start, end, speed]);
  useEffect(() => {
    if (cursor === end) play(false);
  }, [cursor, end]);
  const at = cursor ?? end;
  const rows = trace(file, connected, end);
  const { seen, status, stopped, stamped } = snapshot(rows, at);
  const next = rows.find((e) => e.at > at);
  const slips = seen.filter(isSlip).length;
  const reviews =
    status("hurry") === "done" ? "1" : status("hurry") === "active" ? "…" : "0";
  const count = desks.filter((d) => status(d) === "done").length;
  const events = seen
    .filter(
      (e) =>
        (!filter || filter === e.stage) &&
        [
          e.action,
          e.primitive,
          e.outcome,
          stages[e.stage][0],
          e.stage === "forecast" ? "Open-Meteo GET /v1/forecast" : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .reverse();
  // Collapse back-to-back hurry slips into one row, the way the debounce collapses them into one review.
  const groups: Entry[][] = [];
  for (const e of events) {
    const last = groups.at(-1);
    if (last && isSlip(e) && isSlip(last[0])) last.push(e);
    else groups.push([e]);
  }
  const stamp = seen.find((e) =>
    [
      "One expedited review filed",
      "Impatience recorded",
      "Suspiciously patient",
    ].includes(e.action),
  );
  const remaining = stamp ? Math.ceil((stamp.at + 6000 - at) / 1000) : 0;
  const message = stopped
    ? seen.at(-1)?.action
    : stamped
      ? "Stamp issued"
      : stamp
        ? remaining > 0
          ? "Stamp in " + remaining + "s"
          : "Awaiting stamp"
        : count === 4
          ? "Dossier review"
          : !start
            ? "Awaiting intake"
            : status("exhibit") === "active"
              ? "Waiting for answer"
              : status("forecast") === "active"
                ? "Checking weather"
                : "Collecting reports";
  // Announce stage changes, not every tick of the stamp countdown.
  const announcement = message?.startsWith("Stamp in ")
    ? "Stamp scheduled"
    : message;
  const forecast = seen.find((e) => e.stage === "forecast");
  const weatherSummary =
    status("forecast") === "done"
      ? file.conditions?.source === "Unavailable"
        ? "Unavailable → indoor test"
        : file.conditions?.temp != null
          ? [
              file.conditions.httpStatus &&
                "HTTP " + file.conditions.httpStatus,
              file.conditions.temp + "°F",
              forecast?.durationMs != null && forecast.durationMs + " ms",
            ]
              .filter(Boolean)
              .join(" · ")
          : samples[file.sample].temp + "°F sample"
      : !connected || file.useSample
        ? "Sample mode"
        : "Pueblo, CO";
  const bins = Array<number>(36).fill(0);
  for (const row of seen)
    bins[
      Math.min(
        35,
        Math.floor(((row.at - start) * 36) / Math.max(1, at - start)),
      )
    ]++;
  function node(id: Stage) {
    const state = status(id);
    return (
      <button
        key={id}
        className={"step " + state + (id === "hurry" ? " side" : "")}
        title={stages[id][1]}
        aria-pressed={filter === id}
        onClick={() => {
          select(filter === id ? null : id);
          search("");
        }}
      >
        <span aria-hidden>{symbols[state]}</span>{" "}
        {id === "hurry" ? "Hurry" : stages[id][0]}
        <span className="sr-monitor"> {labels[state]}</span>
      </button>
    );
  }
  return (
    <div className="monitor">
      <div className="scope-title">
        <div>
          <b>
            DHV <em>//</em> Mission Control
          </b>
          <div>
            {connected ? "Inngest" : "Simulation"} ·{" "}
            {file.id ? "#" + file.id.slice(0, 8) : "No case"}
            {localRuns && (
              <>
                {" · "}
                <a
                  href="http://127.0.0.1:8288/runs"
                  target="_blank"
                  rel="noreferrer"
                >
                  Local Inngest runs ↗
                </a>
              </>
            )}
          </div>
        </div>
        <div className="scope-status">
          {!connected && (
            <span
              className="sim-badge"
              title="No Inngest runs. Inspection and batch rows are illustrative."
            >
              Simulated
            </span>
          )}
          <strong className={stopped ? "halt" : ""}>
            ● {cursor !== null && cursor < end ? "Replay" : file.phase}
          </strong>
        </div>
      </div>
      <div className="meters">
        <div>
          Events<b>{seen.length}</b>
          <svg viewBox="0 0 108 24" aria-label="Event frequency">
            {bins.map((v, i) => (
              <rect
                key={i}
                x={i * 3}
                y={23 - (v * 22) / Math.max(...bins, 1)}
                width="2"
                height={1 + (v * 22) / Math.max(...bins, 1)}
              />
            ))}
          </svg>
        </div>
        <div>
          Inspections<b>{count} / 4</b>
          <div className="segments">
            {desks.map((d) => (
              <i key={d} className={status(d)} />
            ))}
          </div>
        </div>
        <button
          aria-pressed={filter === "hurry"}
          onClick={() => {
            select(filter === "hurry" ? null : "hurry");
            search("");
          }}
        >
          Slips → reviews
          <b>
            {slips} → {reviews}
          </b>
        </button>
        <div>
          Elapsed<b>{seconds(Math.max(0, at - start))}</b>
        </div>
      </div>
      <div className="scope-box">
        <div className="scope-bar">
          <b>Workflow</b>
          <span>{message}</span>
          <span className="sr-monitor" aria-live="polite">
            {announcement}
          </span>
        </div>
        <div className="map-pad">
          <div className="topology">
            <svg viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden>
              <path className={status("forecast")} d="M167 22H500" />
              <path className={status("exhibit")} d="M500 22H833" />
              <path className={status("clerk")} d="M167 158H500" />
              <path className={status("stamp")} d="M500 158H833" />
              <path
                className={
                  status("hurry") === "done" &&
                  status("batch") === "idle" &&
                  !stopped
                    ? "pending"
                    : status("hurry") === "done"
                      ? status("batch")
                      : status("hurry")
                }
                d="M900 90V124H167V158"
              />
              {desks.map((d, i) => (
                <g key={d}>
                  <path
                    className={status(d)}
                    d={`M833 22V56H${100 + i * 200}V90`}
                  />
                  <path
                    className={
                      status(d) === "done" &&
                      status("batch") === "idle" &&
                      !stopped
                        ? "pending"
                        : status("batch")
                    }
                    d={`M${100 + i * 200} 90V124H167V158`}
                  />
                </g>
              ))}
            </svg>
            <div>
              {node("intake")}
              {node("forecast")}
              {node("exhibit")}
            </div>
            <div>
              {desks.map(node)}
              {node("hurry")}
            </div>
            <div>
              {node("batch")}
              {node("clerk")}
              {node("stamp")}
            </div>
          </div>
        </div>
        {!filter && (
          <button
            className="weather-call"
            onClick={() => {
              select("forecast");
              search("");
            }}
          >
            <span>
              Open-Meteo <em>/v1/forecast</em>
            </span>
            <span>
              {weatherSummary} <b>Details ›</b>
            </span>
          </button>
        )}
        <div className="scope-info">
          {filter ? (
            <>
              <button onClick={() => select(null)}>
                × {stages[filter][0]}
              </button>{" "}
              {labels[status(filter)]} · {stages[filter][1]}
            </>
          ) : (
            <>
              <span>Choose a step to inspect</span>
              <span className="done">✓ Complete</span>
              <span className="active">◉ Active</span>
              <span className="pending">… Pending</span>
              <span>○ Idle</span>
              <span className="halt">× Stopped</span>
            </>
          )}
        </div>
        {filter && (
          <StepDetails
            stage={filter}
            file={file}
            connected={connected}
            seen={seen}
            at={at}
          />
        )}
      </div>
      {finished && end > start && (
        <div className="playback">
          <button
            onClick={() => {
              if (at === end) seek(start);
              play(!playing);
            }}
          >
            {playing ? "Ⅱ Pause" : at === end ? "↻ Replay" : "▶ Play"}
          </button>
          <input
            type="range"
            aria-label="Replay position"
            min={0}
            max={end - start}
            value={at - start}
            onChange={(e) => {
              play(false);
              seek(start + Number(e.target.value));
            }}
          />
          <button
            title="Replay speed"
            aria-label={"Replay speed " + speed + "×"}
            onClick={() =>
              setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length])
            }
          >
            {speed}×
          </button>
          <button
            disabled={!next}
            onClick={() => {
              play(false);
              if (next) seek(next.at);
            }}
          >
            Next ⇥
          </button>
          <button
            onClick={() => {
              play(false);
              seek(null);
            }}
          >
            End ↗
          </button>
        </div>
      )}
      <div className="scope-box">
        <div className="scope-bar">
          <b>Event stream · {events.length}</b>
          <input
            type="search"
            aria-label="Filter events"
            value={query}
            placeholder="Filter events…"
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="stream" ref={stream}>
          {!events.length && (
            <div className="empty">
              {filter || query
                ? "No matching events yet."
                : "Check the box or declare a robot to start a trace."}
            </div>
          )}
          {groups.map((group) => {
            const e = group[0];
            if (group.length > 1) {
              const first = group.at(-1)!;
              return (
                <details key={"slips" + first.at}>
                  <summary>
                    <time>+{seconds(e.at - start)}</time>
                    <b>{stages.hurry[0]}</b>
                    <span>
                      {first.action}–#{e.action.split("#")[1]}
                      <small>×{group.length} · Debounce</small>
                    </span>
                  </summary>
                  <div>
                    {group.length} slips in {seconds(e.at - first.at)}. The
                    Inngest debounce waits for 2s of quiet, at most 6s, then
                    files one priority review.
                    <ul className="slip-list">
                      {[...group].reverse().map((slip) => (
                        <li key={slip.at}>
                          +{seconds(slip.at - start)} · {slip.action}
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              );
            }
            return (
              <details
                key={e.at + e.action + (e.primitive ?? "")}
                className={e.illustrative ? "illustrative" : undefined}
              >
                <summary>
                  <time>+{seconds(e.at - start)}</time>
                  <b>{stages[e.stage][0]}</b>
                  <span>
                    {e.action}
                    {e.primitive && <small>{e.primitive}</small>}
                    {e.illustrative && (
                      <em className="sim-tag">Illustrative</em>
                    )}
                  </span>
                </summary>
                <div>
                  {new Date(e.at).toISOString()} ·{" "}
                  {e.primitive ?? "Case record"}
                  {e.illustrative
                    ? " · Illustrative: drawn by the simulation, not recorded by a run"
                    : [
                        e.attempt && " · Attempt " + e.attempt,
                        e.outcome && " · " + e.outcome,
                        e.durationMs != null &&
                          " · Work " + e.durationMs + "ms",
                        e.dispatchAt != null &&
                          " · Dispatch to start " +
                            (e.at - e.dispatchAt) +
                            "ms",
                      ]
                        .filter(Boolean)
                        .join("")}
                  {!filter && (
                    <button
                      className="inspect-event"
                      onClick={() => {
                        select(e.stage);
                        search("");
                      }}
                    >
                      Inspect {stages[e.stage][0]} ↑
                    </button>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}
