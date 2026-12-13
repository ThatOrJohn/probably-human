"use client";

import { useEffect, useRef, useState } from "react";
import { useOffice, connected } from "./use-office";
import { RobotSupport, Testimony } from "./testimony";
import { Monitor } from "./monitor";
import { Inspector } from "./inspector";
import { useNarrator } from "./narrator";
import { Exhibit, Robot, Seal, Weather } from "./art";
import { Stage } from "./office/stage";
import { CertificateArt } from "./certificate";
import { samples, findings, type Case, type Sample } from "./case";

const objections = {
  Cloud: [
    "That’s a cloud. No bones. Try again.",
    "It does look a bit like a pigeon.",
    "We asked it to come down. It’s raining now.",
    "Please stop. The ceiling tiles are getting soft.",
  ],
  Envelope: [
    "That’s an envelope. It only flies first class.",
    "Fine. We’ll open it.",
    "It’s a letter from the pigeon.",
    "“Stop opening my mail.”",
  ],
};

const weatherOffice = "Pueblo, CO";

function Certificate({ file }: { file: Case }) {
  const { item, gag, score, verdict, patience } = findings(file);
  const art = useRef<SVGSVGElement>(null);
  return (
    <section>
      <h2 className="verdict">
        {verdict} · {score}%
      </h2>
      <p>
        Exhibit A · {item}. {gag}
      </p>
      <p>{patience}</p>
      <div className="signature">
        G. Pigeon <small>Authorized human</small>
      </div>
      <small>
        Fictional score · Valid for 24 hours or until suspicious behavior
        resumes.
      </small>
      <a
        download={`certificate-${file.id}.svg`}
        href="#certificate"
        onClick={(e) => {
          // serialize the drawn certificate at the moment of download
          const node = art.current;
          if (!node) return e.preventDefault();
          e.currentTarget.href =
            "data:image/svg+xml;charset=utf-8," +
            encodeURIComponent(
              '<?xml version="1.0" encoding="UTF-8"?>\n' + node.outerHTML,
            );
        }}
      >
        Download certificate
      </a>
      <div className="certificate-art" aria-hidden>
        <CertificateArt
          ref={art}
          id={file.id}
          verdict={verdict}
          score={score}
          item={item}
          gag={gag}
          patience={patience}
          count={file.count}
          simulated={!connected}
        />
      </div>
    </section>
  );
}

export default function Home() {
  const { file, dispatch, error } = useOffice();
  useNarrator(file, connected);
  const [now, setNow] = useState(0);
  const [monitor, setMonitor] = useState(false);
  const [editing, edit] = useState(false);
  const [objection, objectTo] = useState<{
    tile: number;
    step: number;
    line: string;
  } | null>(null);
  const mistakes = useRef({ Cloud: 0, Envelope: 0 });
  const { phase, id, count, sample, deadline, moved, answer } = file;
  const weather = samples[sample];
  const start = (type: "robot" | "start") => {
    edit(false);
    objectTo(null);
    mistakes.current = { Cloud: 0, Envelope: 0 };
    dispatch({
      type,
      id: crypto.randomUUID().slice(0, 8).toUpperCase(),
      at: Date.now(),
    });
  };
  useEffect(() => {
    if (!deadline) return;
    function tick() {
      const at = Date.now();
      setNow(at);
      if (!connected && at >= deadline) dispatch({ type: "tick", at });
    }
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [deadline]);
  const finished = ["verified", "withdrawn", "robot", "expired"].includes(
    phase,
  );
  const reviewing = phase === "review" || phase === "countdown";
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const pigeon = moved ? 5 : 1;
  const item = weather.choices[answer]?.[0];
  return (
    <main className={monitor ? "office monitoring" : "office"}>
      <div className="theatre">
        <div className="view-switch">
          <button aria-pressed={!monitor} onClick={() => setMonitor(false)}>
            Department
          </button>
          <button aria-pressed={monitor} onClick={() => setMonitor(true)}>
            <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
              <path
                d="M0 8h4l3-6 4 10 3-6h4"
                stroke="currentColor"
                strokeWidth="1.6"
                fill="none"
              />
            </svg>
            Under the Hood
          </button>
        </div>
        {monitor ? (
          <Monitor
            file={file}
            connected={connected}
            finished={finished}
          />
        ) : (
          <>
            <div className="marquee">
              <span>Probably Human</span>
            </div>
            <Stage file={file} connected={connected} now={now} />
            <Inspector
              key={phase + "-" + count + moved + sample}
              file={file}
              seconds={seconds}
            />
          </>
        )}
      </div>
      <div className="panel">
        <article className="form">
          <header>
            <div>
              <small>Form DHV–01</small>
              <h1>
                Department of <br />
                Human Verification
              </h1>
            </div>
            <Seal />
          </header>
          <div className="content">
            {["ready", "opening", "verified"].includes(phase) && (
              <>
                <button
                  className={"check " + phase}
                  role="checkbox"
                  aria-checked={phase !== "ready"}
                  disabled={phase !== "ready"}
                  onClick={() => start("start")}
                >
                  <span className="box" aria-hidden>
                    {phase !== "ready" && <b>✓</b>}
                  </span>
                  I'm not a robot
                  <Robot />
                  {phase === "opening" && (
                    <span className="arm" aria-hidden>
                      <svg
                        width="88"
                        height="60"
                        viewBox="0 0 88 60"
                        stroke="currentColor"
                        strokeWidth="3"
                        fill="var(--paper)"
                      >
                        <path d="M0 12h38v37H0" fill="var(--ink)" />
                        <path d="M31 10h12v41H31z" />
                        <path d="M43 15Q48 2 61 6l18 4q9 4 1 10L65 18l14 9q9 6 0 10 4 7-5 9-5 10-31 0Z" />
                        <path d="M79 37l-15-8m10 17-14-8" />
                      </svg>
                    </span>
                  )}
                </button>
                {phase === "ready" && (
                  <>
                    <button
                      className="link confession"
                      onClick={() => start("robot")}
                    >
                      Actually, I am a robot.
                    </button>
                    <div className="weather">
                      <Weather />
                      <div>
                        <small>Weather office</small>
                        {connected
                          ? weatherOffice
                          : `Sample · ${weather.label} · ${weather.temp}°F`}
                      </div>
                      {!connected && (
                        <button
                          className="link"
                          aria-expanded={editing}
                          onClick={() => edit(!editing)}
                        >
                          {editing ? "Close" : "Change"}
                        </button>
                      )}
                    </div>
                    {!connected && editing && (
                      <section aria-label="Weather samples">
                        {(Object.keys(samples) as Sample[]).map((key) => (
                          <button
                            key={key}
                            className="option"
                            onClick={() => {
                              dispatch({
                                type: "sample",
                                sample: key,
                                at: Date.now(),
                              });
                              edit(false);
                            }}
                          >
                            {samples[key].label} · {samples[key].temp}°F
                          </button>
                        ))}
                      </section>
                    )}
                  </>
                )}
              </>
            )}
            {error && (
              <p role="alert">
                {error}{" "}
                <button
                  className="link"
                  onClick={() => dispatch({ type: "reset", at: Date.now() })}
                >
                  Start over
                </button>
              </p>
            )}
            <div role="status">
              {phase === "expired" && <h2>This case has closed.</h2>}
              {phase === "opening" && <h2>We’ll be the judge of that.</h2>}
              {phase === "robot" && (
                <>
                  <div className="receipt">
                    <Robot />
                    <h2>Honest robot receipt</h2>
                    <small>
                      Humanity ........ 0.00
                      <br />
                      Honesty ........ 100.00
                      <br />
                      Tax ............. 0.00
                    </small>
                    <strong>NO REFUNDS</strong>
                  </div>
                  <RobotSupport />
                </>
              )}
              {phase === "withdrawn" && (
                <>
                  <div className="shreds" aria-hidden>
                    {Array.from({ length: 12 }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                  <h2>Application shredded.</h2>
                  <p>
                    Your request to be forgotten has been saved indefinitely.
                  </p>
                </>
              )}
              {phase === "question" && (
                <>
                  <small>
                    {file.conditions ? (
                      <>
                        {weatherOffice} ·{" "}
                        {file.conditions.source === "Unavailable" ? (
                          "Weather unavailable · Indoor test"
                        ) : (
                          <>
                            {file.conditions.temp}°F ·{" "}
                            <a href="https://open-meteo.com/">Open-Meteo</a>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        Sample · {weather.label} · {weather.temp}°F
                      </>
                    )}
                  </small>
                  <h2>{weather.prompt}</h2>
                </>
              )}
              {reviewing && (
                <>
                  <Testimony item={item} />
                  {connected && (
                    <small>
                      {file.reportCount ?? 0} of 4 reports filed
                      {file.expedited ? " · Expedited" : ""}
                    </small>
                  )}
                  <h2>
                    {phase === "review"
                      ? "Examining the evidence…"
                      : "Stamping in " +
                        Math.max(0, Math.min(6, seconds)) +
                        " s"}
                  </h2>
                </>
              )}
              {phase === "verified" && <Certificate file={file} />}
            </div>
            {phase === "question" && (
              <>
                <div className="choices">
                  {(sample === "mild"
                    ? Array.from({ length: 6 }, (_, i) =>
                        i === pigeon ? "Pigeon" : i % 2 ? "Cloud" : "Envelope",
                      )
                    : weather.choices.map((c) => c[0])
                  ).map((name, i) => (
                    <button
                      key={i}
                      onClick={(e) => {
                        if (sample === "mild" && i !== pigeon) {
                          const object =
                            name === "Cloud" ? "Cloud" : "Envelope";
                          const lines = objections[object];
                          const step =
                            mistakes.current[object]++ % lines.length;
                          objectTo({ tile: i, step, line: lines[step] });
                          return;
                        }
                        objectTo(null);
                        dispatch({
                          type: "answer",
                          index: sample === "mild" ? 0 : i,
                          at: Date.now(),
                          stationary:
                            e.detail === 0 ||
                            matchMedia("(prefers-reduced-motion: reduce)")
                              .matches,
                        });
                      }}
                    >
                      <Exhibit
                        name={name}
                        reaction={
                          objection?.tile === i ? objection.step + 1 : 0
                        }
                        disguised={moved && name === "Pigeon"}
                      />
                      {name}
                    </button>
                  ))}
                </div>
                <div className="objection" role="status">
                  {objection?.line ||
                    (moved
                      ? "The witness has fled. Select the pigeon again."
                      : "")}
                </div>
              </>
            )}
            {phase !== "ready" && !finished && (
              <div className="actions">
                {phase !== "countdown" && (
                  <button
                    className="primary"
                    disabled={
                      connected &&
                      (count >= 100 || (phase === "review" && now >= deadline))
                    }
                    onClick={() => dispatch({ type: "hurry", at: Date.now() })}
                  >
                    Hurry up{count > 0 && " · " + count}
                  </button>
                )}
                {reviewing && (
                  <button
                    className="link"
                    disabled={
                      connected && phase === "countdown" && now >= deadline
                    }
                    onClick={() =>
                      dispatch({ type: "withdraw", at: Date.now() })
                    }
                  >
                    Withdraw application
                  </button>
                )}
              </div>
            )}
            {finished && (
              <>
                <button
                  className="primary"
                  onClick={() => dispatch({ type: "reset", at: Date.now() })}
                >
                  Try again
                </button>
                <details>
                  <summary>Inspect the paperwork</summary>
                  <p>
                    {connected
                      ? "Inngest case · Recorded activity"
                      : "Simulated case · Local activity"}
                  </p>
                  <ol className="ledger">
                    {[...file.log]
                      .sort((a, b) => a.at - b.at)
                      .map(({ at, action, primitive, attempt, outcome }, i) => (
                        <li key={i}>
                          <time dateTime={new Date(at).toISOString()}>
                            {new Date(at).toLocaleTimeString("en-GB")}
                          </time>
                          <span>
                            {action}
                            {primitive && (
                              <small>
                                {primitive} · Attempt {attempt} ·{" "}
                                {outcome ?? "Done"}
                              </small>
                            )}
                          </span>
                        </li>
                      ))}
                  </ol>
                </details>
              </>
            )}
          </div>
          <footer>
            <span className="barcode" />
            <small>
              {id
                ? "Case " +
                  id.slice(0, 8) +
                  (connected ? " · Inngest" : " · Simulated")
                : "Innocent until proven automated."}
            </small>
          </footer>
        </article>
      </div>
    </main>
  );
}
