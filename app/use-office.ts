import { useState, useRef, useEffect, useCallback } from "react";
import { fresh, reduce, type Case, type Command } from "./case";

export const connected = process.env.NEXT_PUBLIC_OFFICE === "1";
const storageKey = "dhv.case";
type Session = { id: string; token: string };
type Action = Command & { at: number };

export function useOffice() {
  const [file, setFile] = useState(fresh());
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const active = useRef<Session | null>(null);
  const queue = useRef(Promise.resolve());
  const send = useCallback(
    (session: Session, command: Action | { type: "poll" }) => {
      const body = JSON.stringify({
        ...command,
        ...session,
        key: crypto.randomUUID(),
        sample: file.townKey ?? file.sample,
        live,
      });
      queue.current = queue.current.then(async () => {
        if (active.current !== session) return;
        try {
          const res = await fetch("/api/cases", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            signal: AbortSignal.timeout(8000),
          });
          if (res.status === 429 && active.current === session) {
            active.current = null;
            sessionStorage.removeItem(storageKey);
            setFile(fresh(file.sample));
            setError(
              "The office is at capacity. Try again in " +
                Math.ceil(Number(res.headers.get("Retry-After")) / 60) +
                " min.",
            );
            return;
          }
          if (!res.ok)
            throw Error(
              res.status === 404
                ? "This file is no longer available."
                : "Office unavailable. Please retry.",
            );
          const next: Case = await res.json();
          if (active.current !== session) return;
          if (next.townKey) setLive(true);
          setFile(next);
          setError("");
        } catch (err) {
          if (active.current === session)
            setError(
              err instanceof Error ? err.message : "Office unavailable.",
            );
        }
      });
      return queue.current;
    },
    [file.sample, file.townKey, live],
  );

  useEffect(() => {
    if (!connected) return;
    const stored = sessionStorage.getItem(storageKey);
    if (stored && !active.current) {
      const session: Session = JSON.parse(stored);
      active.current = session;
      send(session, { type: "poll" });
    }
  }, [send]);

  useEffect(() => {
    const session = active.current;
    if (
      !session ||
      !["opening", "question", "review", "countdown"].includes(file.phase)
    )
      return;
    let stopped = false;
    let timer: number;
    function poll() {
      if (!session || stopped) return;
      send(session, { type: "poll" }).then(() => {
        if (!stopped) timer = window.setTimeout(poll, 500);
      });
    }
    timer = window.setTimeout(poll, 500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [file.phase, send]);

  function dispatch(action: Action) {
    if (!connected) {
      setFile((old) => reduce(old, action));
      return;
    }
    if (action.type === "tick") return;
    if (action.type === "reset") {
      sessionStorage.removeItem(storageKey);
      active.current = null;
      setFile(fresh(file.townKey ?? file.sample));
      setError("");
      return;
    }
    if (action.type === "sample") {
      setFile(fresh(action.sample));
      return;
    }
    if (action.type === "start" || action.type === "robot") {
      if (active.current) return;
      active.current = { id: crypto.randomUUID(), token: crypto.randomUUID() };
      sessionStorage.setItem(storageKey, JSON.stringify(active.current));
      setFile(reduce(file, { ...action, id: active.current.id }));
    }
    if (active.current) send(active.current, action);
  }
  return { file, dispatch, error, live, setLive };
}
