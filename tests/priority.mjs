import { Inngest } from "inngest";
import postgres from "postgres";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { fresh } from "../app/case.ts";

assert.equal(process.env.INNGEST_DEV, "1");
assert.ok(process.env.DATABASE_URL);
const office = new Inngest({
  id: "probably-human",
  isDev: true,
  baseUrl: "http://127.0.0.1:8288",
});
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
const id = crypto.randomUUID();
const owner = crypto.randomUUID();
const file = {
  ...fresh("heat"),
  id,
  phase: "review",
  answer: 1,
  count: 1,
  deadline: Date.now() + 30000,
  log: [{ at: Date.now(), action: "Exhibit A · Ice cube" }],
};
const job = (desk) => ({
  name: "office/inspect",
  id: id + "-" + desk,
  data: { desk, caseId: id },
});
try {
  await sql`insert into dhv_cases(id,owner,state) values(${id},${owner},${sql.json({ file, keys: [], pending: [] })})`;
  // Block just our row while ordinary jobs queue behind the first worker.
  await sql.begin(async (tx) => {
    await tx`select id from dhv_cases where id=${id} for update`;
    await office.send(job("answer"));
    await sleep(1200);
    await office.send(["weather", "paperwork", "patience"].map(job));
    await sleep(500);
    await office.send(job("expedite"));
    await sleep(1200);
  });
  let order = [];
  for (let n = 0; n < 24; n++) {
    await sleep(750);
    const [row] = await sql`select state from dhv_cases where id=${id}`;
    order = Object.values(row.state.reports ?? {})
      .sort((a, b) => a.started - b.started)
      .map((r) => r.desk);
    if (order.length === 5) break;
  }
  console.log("Inspection start order", order);
  assert.equal(order.length, 5);
  assert.equal(order[0], "answer");
  assert.ok(
    order.indexOf("expedite") > 0 && order.indexOf("expedite") < 4,
    "No pending work overtaken",
  );
} finally {
  await sql`delete from dhv_cases where id=${id} and owner=${owner}`;
  await sql.end();
}
