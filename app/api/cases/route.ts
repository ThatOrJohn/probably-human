import { createHash } from "node:crypto";
import { samples, type Sample } from "../../case";
import { office } from "../../../server/client";
import { append, change, create } from "../../../server/store";

const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const invalid = () => new Response(null, { status: 400 });
export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_OFFICE !== "1")
    return new Response(null, { status: 404 });
  if (request.headers.get("content-type") !== "application/json")
    return invalid();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return invalid();
  const { id, token, key, type, index, stationary, live } = body;
  const sample: Sample = live === false ? body.sample : "mild";
  if (
    ![id, token, key].every((v) => typeof v === "string" && uuid.test(v)) ||
    !["start", "robot", "poll", "answer", "hurry", "withdraw"].includes(type)
  )
    return invalid();
  const owner = createHash("sha256").update(token).digest("hex");
  if (type === "start" || type === "robot") {
    if (typeof sample !== "string" || !Object.hasOwn(samples, sample))
      return invalid();
    const retry = await create(
      id,
      owner,
      sample,
      live !== false,
      type === "robot",
    );
    if (retry)
      return new Response(null, {
        status: 429,
        headers: { "Retry-After": String(retry) },
      });
  }
  if (
    type === "answer" &&
    (!Number.isInteger(index) || typeof stationary !== "boolean")
  )
    return invalid();
  const row = await change(
    id,
    owner,
    type === "poll"
      ? undefined
      : (r) => {
          const f = r.file;
          if (r.keys.includes(key)) return;
          const at = Date.now();
          if (
            type === "answer" &&
            f.phase === "question" &&
            samples[f.sample].choices[index]
          ) {
            if (f.sample === "mild" && !f.moved && !stationary)
              append(r, "Witness fled", { moved: true });
            else {
              append(r, "Exhibit A · " + samples[f.sample].choices[index][0], {
                phase: "review",
                answer: index,
                deadline: at + 11000,
              });
              r.pending.push("answered");
            }
          } else if (
            type === "withdraw" &&
            (f.phase === "review" ||
              (f.phase === "countdown" && at < f.deadline))
          ) {
            append(r, "Application shredded", {
              phase: "withdrawn",
              deadline: 0,
            });
            r.pending.push("withdrawn");
          } else if (
            type === "hurry" &&
            f.count < 100 &&
            (f.phase === "opening" ||
              f.phase === "question" ||
              (f.phase === "review" && at < f.deadline))
          ) {
            append(r, "Hurry slip #" + (f.count + 1), { count: f.count + 1 });
            r.pending.push("hurry:" + f.count);
          } else return;
          r.keys.push(key);
        },
  );
  if (!row) return new Response(null, { status: 404 });
  // Retry an interrupted handoff on the next read, with the same event ID.
  if (row.pending.length) {
    const signals = row.pending.map((signal) => {
      const [name, sequence] = signal.split(":");
      return {
        name: "office/" + name,
        id: id + "-" + signal,
        data: {
          caseId: id,
          ...(sequence ? { sequence: Number(sequence) } : {}),
        },
      };
    });
    await office.send(signals);
    await change(id, owner, (r) => {
      r.pending = r.pending.filter((signal) => !row.pending.includes(signal));
    });
  }
  return Response.json(row.file, { headers: { "Cache-Control": "no-store" } });
}
