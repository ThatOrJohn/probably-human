import postgres from "postgres";

const direct = process.env.DATABASE_URL;
if (!direct) throw new Error("Set DATABASE_URL before applying the schema.");

const sql = postgres(direct, { max: 1, connect_timeout: 15 });
const pool = postgres(process.env.DATABASE_URL_POOLED || direct, {
  max: 1,
  prepare: false,
  connect_timeout: 15,
});
try {
  await sql.file("server/schema.sql");
  console.log("Case schema applied via DATABASE_URL.");
  await pool.begin(async (tx) => {
    const id = crypto.randomUUID();
    await tx`insert into dhv_cases (id, owner, state) values (${id}, 'probe', '{}'::jsonb)`;
    const rows = await tx`select id from dhv_cases where id = ${id} for update`;
    if (rows.length !== 1) throw new Error("Missing probe row");
    await tx`delete from dhv_cases where id = ${id}`;
  });
  console.log("Runtime connection passed transaction and row-lock checks.");
} catch (error) {
  console.error("Database setup failed:", error.code ?? error.name);
  process.exitCode = 1;
} finally {
  await Promise.all([sql.end(), pool.end()]);
}
