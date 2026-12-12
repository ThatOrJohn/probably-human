import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeReports, required, complete } from "../server/dossier.ts";

const file = { id: "A", phase: "review", deadline: 100, count: 7 };
const reports = required.map((desk) => ({
  desk,
  caseId: "A",
  finding: desk,
  started: 5,
  attempt: 1,
}));
test("partial and duplicate batches only complete the correct case once", () => {
  const first = mergeReports(
    file,
    {},
    [reports[0], reports[0], { ...reports[1], caseId: "B" }],
    10,
  );
  assert.equal(first.accepted.length, 1);
  assert.equal(first.justCompleted, false);
  const second = mergeReports(file, first.reports, reports, 110);
  assert.equal(second.accepted.length, 3);
  assert.equal(second.justCompleted, true);
  const replay = mergeReports(file, second.reports, reports, 120);
  assert.equal(replay.accepted.length, 0);
  assert.equal(replay.justCompleted, false);
});
test("withdrawn files do not change and supplemental reports never substitute for a desk", () => {
  const supplemental = { ...reports[0], desk: "expedite" };
  assert.equal(
    complete({
      answer: reports[0],
      weather: reports[1],
      patience: reports[2],
      expedite: supplemental,
    }),
    false,
  );
  assert.equal(
    mergeReports({ ...file, phase: "withdrawn" }, {}, reports, 1).accepted
      .length,
    0,
  );
  assert.equal(mergeReports(file, {}, [supplemental], 100).accepted.length, 0);
});
