// The supporter mark (src/support.ts): what the keeper may set, what a page shows of it, and the keeper's list.
// Node runs it as it is (it strips the types):
//
//   node test/support_test.mts   (or npm test)
import { deepStrictEqual, strictEqual } from "node:assert";
import { supportList, supportShape, supportShown, today } from "../src/support.ts";

const NOW = Date.UTC(2026, 11, 3, 15, 0, 0); // 12/03/2026, 15:00 UTC
let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);

test("nothing said: since today, no end", () => {
  strictEqual(today(NOW), "2026-12-03");
  deepStrictEqual(supportShape({}, NOW), { since: "2026-12-03", until: null });
});
test("a day and an end kept as said", () => {
  deepStrictEqual(supportShape({ since: "2026-11-01", until: NOW + 1000 }, NOW), { since: "2026-11-01", until: NOW + 1000 });
  deepStrictEqual(supportShape({ since: "2026-11-01", until: null }, NOW), { since: "2026-11-01", until: null });
  deepStrictEqual(supportShape({ until: 1.6 }, NOW), { since: "2026-12-03", until: 2 });
});
test("tomorrow allowed (the keeper's clock may run ahead of UTC), the day after not", () => {
  deepStrictEqual(supportShape({ since: "2026-12-04" }, NOW), { since: "2026-12-04", until: null });
  deepStrictEqual(supportShape({ since: "2026-12-05" }, NOW), { error: "since: not a day still to come" });
});
test("what isn't a mark is refused, with why", () => {
  for (const b of [null, "x", 3, [], ["since"]]) deepStrictEqual(supportShape(b, NOW), { error: "a JSON object: {since?, until?}" });
  deepStrictEqual(supportShape({ tier: "gold" }, NOW), { error: "only since and until: not tier" });
  for (const since of ["2026-02-30", "2026-13-01", "12/03/2026", "2026-1-1", 20261203, ""]) {
    deepStrictEqual(supportShape({ since }, NOW), { error: "since: a day, YYYY-MM-DD" });
  }
  for (const until of ["soon", 0, -5, Infinity, NaN, true]) deepStrictEqual(supportShape({ until }, NOW), { error: "until: epoch ms, or null" });
});
test("a page shows only since, while it lasts", () => {
  strictEqual(supportShown(undefined, NOW), null);
  strictEqual(supportShown(null, NOW), null);
  deepStrictEqual(supportShown({ since: "2026-11-01", until: null }, NOW), { since: "2026-11-01" });
  deepStrictEqual(supportShown({ since: "2026-11-01", until: NOW + 1 }, NOW), { since: "2026-11-01" });
  strictEqual(supportShown({ since: "2026-11-01", until: NOW }, NOW), null);
  strictEqual(supportShown({ since: "2026-11-01", until: NOW - 1 }, NOW), null);
});
test("the keeper's list: by name, the ended ones marked", () => {
  deepStrictEqual(supportList({ zed: { since: "2026-12-01", until: NOW - 1 }, ada: { since: "2026-11-02", until: null } }, NOW), [
    { channel: "ada", since: "2026-11-02", until: null, ended: false },
    { channel: "zed", since: "2026-12-01", until: NOW - 1, ended: true },
  ]);
  deepStrictEqual(supportList({}, NOW), []);
});

for (const [name, f] of tests) { f(); passed++; console.log("ok  " + name); }
console.log(passed + " passed");
