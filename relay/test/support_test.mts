// The supporter mark (src/support.ts): what the keeper may set, what a page shows of it, and the keeper's list.
// Node runs it as it is (it strips the types):
//
//   node test/support_test.mts   (or npm test)
import { deepStrictEqual, strictEqual } from "node:assert";
import { FOUNDERS_MOST, founderNo, foundersFrom, RESEARCH_FOR_MOST, researchList, researchShape, researchShown, supportList, supportShape, supportShown, today } from "../src/support.ts";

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

// the field researcher's mark (12/03/2026): a day and what they did, no end
test("a field researcher: today unless a day's given, and a line of what they did if given", () => {
  deepStrictEqual(researchShape({}, NOW), { since: "2026-12-03", for: null });
  deepStrictEqual(researchShape({ since: "2026-11-20", for: "tested update 9 before the hub" }, NOW), { since: "2026-11-20", for: "tested update 9 before the hub" });
  deepStrictEqual(researchShape({ for: "  the yama\tframe rate\n report " }, NOW), { since: "2026-12-03", for: "the yama frame rate report" });
  deepStrictEqual(researchShape({ for: "  the yama   frame rate  report " }, NOW), { since: "2026-12-03", for: "the yama frame rate report" });
  deepStrictEqual(researchShape({ for: "   " }, NOW), { since: "2026-12-03", for: null });
  deepStrictEqual(researchShape({ for: null }, NOW), { since: "2026-12-03", for: null });
  deepStrictEqual(researchShape({ for: "x".repeat(RESEARCH_FOR_MOST) }, NOW), { since: "2026-12-03", for: "x".repeat(RESEARCH_FOR_MOST) });
});
test("a field researcher's mark refused, with why", () => {
  for (const b of [null, "x", 3, [], ["since"]]) deepStrictEqual(researchShape(b, NOW), { error: "a JSON object: {since?, for?}" });
  deepStrictEqual(researchShape({ until: 5 }, NOW), { error: "only since and for: not until" });
  deepStrictEqual(researchShape({ since: "2026-02-30" }, NOW), { error: "since: a day, YYYY-MM-DD" });
  deepStrictEqual(researchShape({ since: "2026-12-05" }, NOW), { error: "since: not a day still to come" });
  for (const line of ["a|b", "<b>hi</b>", "a > b", "bell\u0007"]) deepStrictEqual(researchShape({ for: line }, NOW), { error: "for: plain words (no | < > or control characters)" });
  deepStrictEqual(researchShape({ for: 7 }, NOW), { error: "for: a line of words, or null" });
  deepStrictEqual(researchShape({ for: "x".repeat(RESEARCH_FOR_MOST + 1) }, NOW), { error: "for: " + RESEARCH_FOR_MOST + " characters at most" });
});
test("a page shows since, and for when there's one; the keeper's list by name", () => {
  strictEqual(researchShown(undefined), null);
  strictEqual(researchShown(null), null);
  deepStrictEqual(researchShown({ since: "2026-11-20", for: null }), { since: "2026-11-20" });
  deepStrictEqual(researchShown({ since: "2026-11-20", for: "tested update 9" }), { since: "2026-11-20", for: "tested update 9" });
  deepStrictEqual(researchList({ zed: { since: "2026-12-01", for: null }, ada: { since: "2026-11-02", for: "bug report" } }), [
    { channel: "ada", since: "2026-11-02", for: "bug report" },
    { channel: "zed", since: "2026-12-01", for: null },
  ]);
});

// founders (12/03/2026): the first hundred pages by when the relay first had each, numbered from 1
test("founders: the oldest first, a tie by name, a hundred at most; a page's number or 0", () => {
  const rows = [{ channel: "c", since: 30 }, { channel: "a", since: 10 }, { channel: "b", since: 30 }, { channel: "", since: 1 }, { channel: "d" }];
  deepStrictEqual(foundersFrom(rows), ["d", "a", "b", "c"]);
  const many = Array.from({ length: 130 }, (_, i) => ({ channel: "p" + i, since: 1000 + i }));
  const list = foundersFrom(many);
  strictEqual(list.length, FOUNDERS_MOST);
  strictEqual(founderNo(list, "p0"), 1); strictEqual(founderNo(list, "p99"), 100); strictEqual(founderNo(list, "p100"), 0);
  strictEqual(founderNo(["a", "", "c"], ""), 0); strictEqual(founderNo(["a", "", "c"], "c"), 3);
});

for (const [name, f] of tests) { f(); passed++; console.log("ok  " + name); }
console.log(passed + " passed");
