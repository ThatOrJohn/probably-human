import assert from "node:assert/strict";
import postgres from "postgres";
import { admit } from "../server/limits.ts";

assert.ok(process.env.DATABASE_URL);
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
  await sql.begin(async (tx) => {
    // Shadow the app table on this connection only.
    await tx`create temporary table dhv_cases(id uuid primary key, expires timestamptz) on commit drop`;
    const id = crypto.randomUUID();
    await tx`insert into dhv_cases select gen_random_uuid(),now()+interval '24 hours' from generate_series(1,29)`;
    assert.equal(await admit(tx, id), 0);
    await tx`insert into dhv_cases values (${id},now()+interval '24 hours')`;
    assert.equal(await admit(tx, crypto.randomUUID()), 60);
    assert.equal(await admit(tx, id), 0);
    await tx`update dhv_cases set expires=now()+interval '2 hours'`;
    assert.equal(await admit(tx, crypto.randomUUID()), 0);
    await tx`insert into dhv_cases select gen_random_uuid(),now()+interval '3 hours' from generate_series(1,470)`;
    assert.equal(await admit(tx, crypto.randomUUID()), 7200);
    await tx`update dhv_cases set expires=now() where id=${id}`;
    assert.equal(await admit(tx, crypto.randomUUID()), 0);
  });
  console.log(
    "Minute, rolling day, duplicate and expiry checks passed in a temporary table.",
  );
} finally {
  await sql.end();
}
