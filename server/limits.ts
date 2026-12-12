import type { TransactionSql } from "postgres";

// expires is assigned by PostgreSQL exactly 24 hours after insertion.
// Serialize admission across serverless instances without collecting visitor IDs.
export async function admit(tx: TransactionSql, id: string) {
  await tx`select pg_advisory_xact_lock(72411493)`;
  const [existing] = await tx`select id from dhv_cases where id=${id}`;
  if (existing) return 0;
  const [counts] = await tx`
 select count(*) filter (where expires > now()+interval '23 hours 59 minutes') as recent,
 count(*) as daily,
 ceil(extract(epoch from min(expires)-now())) as retry
 from dhv_cases where expires>now()`;
  if (Number(counts.daily) >= 500) return Math.max(1, Number(counts.retry));
  return Number(counts.recent) >= 30 ? 60 : 0;
}
