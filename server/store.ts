import { admit } from "./limits";
import type { Dossier } from "./dossier";
import postgres from "postgres";
import { fresh, type Case, type Sample, type RecordEntry } from "../app/case";

const globalDb = globalThis as typeof globalThis & {
  office?: ReturnType<typeof postgres>;
  officeUrl?: string;
};
function db() {
  const url = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("Office database not configured");
  if (globalDb.office && globalDb.officeUrl !== url) {
    void globalDb.office.end({ timeout: 5 });
    globalDb.office = undefined;
  }
  globalDb.officeUrl = url;
  return (globalDb.office ??= postgres(url, {
    max: 4,
    prepare: false,
    connect_timeout: 10,
  }));
}
export type FileRow = {
  file: Case;
  reports?: Dossier;
  keys: string[];
  pending: string[];
};
export function append(
  row: FileRow,
  action: string,
  patch: Partial<Case>,
  detail: Partial<Omit<RecordEntry, "action">> = {},
) {
  Object.assign(row.file, patch);
  row.file.log.push({ at: Date.now(), action, ...detail });
}

export async function create(
  id: string,
  owner: string,
  sample: Sample,
  live: boolean,
  robot: boolean,
) {
  const sql = db();
  const row: FileRow = {
    file: {
      ...fresh(sample),
      id,
      ...(!live && !robot ? { useSample: true } : {}),
    },
    keys: [],
    pending: ["started"],
  };
  append(
    row,
    robot ? "Robot declared. File closed." : "Checkmark confiscated",
    { phase: robot ? "robot" : "opening" },
  );
  return sql.begin(async (tx) => {
    const retry = await admit(tx, id);
    if (retry) return retry;
    await tx`insert into dhv_cases(id,owner,state) values(${id},${owner},${tx.json(JSON.parse(JSON.stringify(row)))}) on conflict do nothing`;
    return 0;
  });
}

// Serialize public commands and worker transitions on the same row.
export async function change(
  id: string,
  owner: string | null,
  update?: (row: FileRow) => void,
) {
  const sql = db();
  return sql.begin(async (tx) => {
    const [record] =
      await tx`select state from dhv_cases where id=${id} and (${owner}::text is null or owner=${owner}) and expires>now() for update`;
    if (!record) return null;
    const row = record.state as FileRow;
    if (update) {
      const before = JSON.stringify(row);
      update(row);
      const after = JSON.stringify(row);
      if (before !== after)
        await tx`update dhv_cases set state=${tx.json(JSON.parse(after))} where id=${id}`;
    }
    return row;
  });
}
export async function purge() {
  const sql = db();
  return (await sql`delete from dhv_cases where expires<=now()`).count;
}
