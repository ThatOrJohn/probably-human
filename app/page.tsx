"use client";

import { useEffect, useState } from "react";
import { useOffice, connected } from "./use-office";
import { Clerk, Exhibit, Robot, Seal, Weather } from "./art";
import { samples, findings, type Case, type Sample } from "./case";

function Certificate({ file }: { file: Case }) {
  const [omit, setOmit] = useState(false);
  const { item, gag, score, verdict, patience } = findings(file);
  const town = samples[file.townKey ?? file.sample].town;
  const lines = [
    "Department of Human Verification",
    "Certificate #" + file.id,
    verdict.toUpperCase() + " · " + score + "%",
    ...(omit
      ? []
      : [
          (file.conditions ? file.conditions.source : "Sample town") +
            " · " +
            town,
        ]),
    "Exhibit A · " + item,
    gag,
    patience,
    "Valid for 24 hours or until suspicious behavior resumes.",
    connected
      ? "Fictional score · Inngest case"
      : "Fictional score · Simulated case",
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="940" height="550">
    <rect width="100%" height="100%" fill="#fff6de"/><rect x="16" y="16" width="908" height="518" fill="none" stroke="#20463a" stroke-width="4"/>
    ${lines.map((line, i) => `<text x="470" y="${82 + i * 51}" text-anchor="middle" font-family="monospace" font-size="${i === 2 ? 34 : 19}" fill="${i === 2 ? "#ae3825" : "#20463a"}">${line}</text>`).join("")}</svg>`;
  return (
    <section>
      <h2 className="verdict">
        {verdict} · {score}%
      </h2>
      <p>
        Exhibit A · {item}. {gag}
      </p>
      <p>{patience}</p>
      <small>
        Fictional score · Valid for 24 hours or until suspicious behavior
        resumes.
      </small>
      <p>
        <label>
          <input
            type="checkbox"
            checked={omit}
            onChange={(e) => setOmit(e.target.checked)}
          />{" "}
          Omit town from certificate
        </label>
      </p>
      <a
        download={`certificate-${file.id}.svg`}
        href={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)}
      >
        Download certificate
      </a>
    </section>
  );
}

export default function Home() {
  const { file, dispatch, error, live, setLive } = useOffice();
  const [now, setNow] = useState(0);
  const [editing, edit] = useState(false);
  const [notice, tell] = useState("");
  const { phase, id, count, sample, deadline, moved, answer } = file;
  const weather = samples[sample];
  const start = (type: "robot" | "start") => {
    edit(false);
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
  const pigeon = moved ? 5 : 1;
  const item = weather.choices[answer]?.[0];
  return (
    <main>
      <article>
        <div className="clip" aria-hidden />
        <header>
          <div>
            <small>Form DHV–01</small>
            <h1>
              Department of
              <br />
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
                      <path d="M0 12h38v37H0" fill="var(--green)" />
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
                      <small>
                        Weather office · {live ? "Current" : "Sample"}
                      </small>
                      {weather.town}
                    </div>
                    <button
                      className="link"
                      aria-expanded={editing}
                      onClick={() => edit(!editing)}
                    >
                      {editing ? "Close" : "Change"}
                    </button>
                  </div>
                  {editing && (
                    <section aria-label="Weather cases">
                      {connected && (
                        <label>
                          <input
                            type="checkbox"
                            checked={live}
                            onChange={(e) => setLive(e.target.checked)}
                          />{" "}
                          Use current weather from Open-Meteo
                        </label>
                      )}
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
                          {live
                            ? samples[key].town
                            : samples[key].label +
                              " · " +
                              samples[key].town +
                              " · " +
                              samples[key].temp +
                              "°F"}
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
                <Robot />
                <h2>Honest robot receipt</h2>
                <p>
                  Thank you for your candor. We’ve saved a considerable amount
                  of paper.
                </p>
              </>
            )}
            {phase === "withdrawn" && (
              <>
                <h2>Application shredded.</h2>
                <p>We have no recollection of this conversation.</p>
              </>
            )}
            {phase === "question" && (
              <>
                <small>
                  {file.conditions ? (
                    <>
                      {samples[file.townKey ?? sample].town} ·{" "}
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
                      Sample · {weather.town} · {weather.temp}°F
                    </>
                  )}
                </small>
                <h2>{weather.prompt}</h2>
              </>
            )}
            {reviewing && (
              <>
                <small>Exhibit A · {item}</small>
                <Clerk
                  item={item === "Ice cube" ? "Water" : item}
                  count={count}
                />
                <p>{findings(file).gag}</p>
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
                      Math.max(
                        0,
                        Math.min(6, Math.ceil((deadline - now) / 1000)),
                      ) +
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
                        tell(
                          "That’s a very convincing " +
                            name.toLowerCase() +
                            ". Try again.",
                        );
                        return;
                      }
                      tell("");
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
                    <Exhibit name={name} />
                    {name}
                  </button>
                ))}
              </div>
              <div role="status">
                {notice ||
                  (moved ? "The witness has moved. Select it again." : "")}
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
                  onClick={() => dispatch({ type: "withdraw", at: Date.now() })}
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
    </main>
  );
}
