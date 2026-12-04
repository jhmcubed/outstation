// A stream's summary (src/summary.ts): one report in, and what going on and off air does to it. (12/04/2026, Jace: "i
// started and stopped my livestream in the outstation app client and it looks like it made my current session stuff …
// disappear": a stream with nothing in it had put an empty summary in the last one's place.)
//
//   node test/summary_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { SUMMARY_GAP, type Summary, fold, offAir, onAir, reportIn, summaryEmpty } from "../src/summary.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);
const kc = (boss: string, count: number) => ({ type: "KILL_COUNT", data: { boss, count } });
const loot = (value: number) => ({ type: "LOOT", data: { value, items: [{ id: 1, name: "Thing", quantity: 1, price: value }] } });
const H = 3_600_000;

test("fold: a kill count, loot and a level; a report it can't read is false", () => {
  const sm: Summary = { since: 0 };
  ok(fold(sm, kc("Nex", 200)));
  ok(fold(sm, kc("Nex", 225)));
  ok(fold(sm, loot(3_100_000)));
  ok(fold(sm, { type: "LEVEL", data: { skills: { Fletching: 100 }, total: 2452 } }));
  ok(!fold(sm, { type: "DEATH", data: {} }));
  deepStrictEqual(sm.kc!.nex, { name: "Nex", first: 199, last: 225 });
  strictEqual(sm.loot, 3_100_000);
  deepStrictEqual(sm.levels, { Fletching: 100 });
  ok(!summaryEmpty(sm));
  ok(summaryEmpty({ since: 5, ended: 9 }));
});

test("the first stream: a new summary, and off air it ends as the recap", () => {
  const on = onAir(null, undefined, 1_000);
  deepStrictEqual(on, { summary: { since: 1_000 } });
  ok(reportIn(on.summary, on.next, kc("Zulrah", 90), true, 2_000).summed);
  ok(offAir(on.summary, on.next, 3_000));
  strictEqual(on.summary.ended, 3_000);
});

test("back within 15 minutes: the same stream carried on", () => {
  const sm: Summary = { since: 1_000, ended: 5_000, kc: { zulrah: { name: "Zulrah", first: 89, last: 90 } } };
  const on = onAir(sm, undefined, 5_000 + SUMMARY_GAP - 1);
  strictEqual(on.summary, sm);
  strictEqual(on.next, undefined);
  ok(!("ended" in sm));
});

test("Jace's: a stream on and off with nothing in it keeps the last one, ended as it was", () => {
  const last: Summary = { since: 1_000, ended: 2_000, boss: "Nex", kc: { nex: { name: "Nex", first: 0, last: 225 } }, loot: 3_100_000 };
  const t = 2_000 + 72 * H;
  const on = onAir(last, undefined, t);
  strictEqual(on.summary, last);                                   // (the recap, still)
  strictEqual(on.next, t);
  strictEqual(last.ended, 2_000);
  ok(!offAir(on.summary, on.next, t + 28 * 60_000));               // (off air: nothing to end)
  strictEqual(last.ended, 2_000);
  strictEqual(last.loot, 3_100_000);
  // (a report it can't read doesn't begin the new one)
  const none = reportIn(on.summary, on.next, { type: "DEATH", data: {} }, false, t + H);
  ok(!none.summed);
  strictEqual(none.summary, last);
  strictEqual(none.next, t);
});

test("the new stream's first report begins its own summary, from when it went on air", () => {
  const last: Summary = { since: 1_000, ended: 2_000, kc: { nex: { name: "Nex", first: 0, last: 225 } } };
  const t = 2_000 + 72 * H;
  const on = onAir(last, undefined, t);
  const got = reportIn(on.summary, on.next, kc("Nex", 230), true, t + 60_000);
  ok(got.summed);
  strictEqual(got.next, undefined);
  deepStrictEqual(got.summary, { since: t, boss: "Nex", kc: { nex: { name: "Nex", first: 229, last: 230 } } });
  ok(offAir(got.summary, got.next, t + 2 * H));
  strictEqual(got.summary!.ended, t + 2 * H);
});

test("off air already when its first report comes: the new one is ended, the recap", () => {
  const last: Summary = { since: 1_000, ended: 2_000, loot: 5 };
  const t = 2_000 + 24 * H;
  const on = onAir(last, undefined, t);
  offAir(on.summary, on.next, t + 60_000);
  const got = reportIn(on.summary, on.next, loot(70_000), false, t + H);
  deepStrictEqual(got.summary, { since: t, ended: t + H, loot: 70_000, best: { name: "Thing", value: 70_000, id: 1 } });
});

test("a stream waiting for its first report, back on air later: still waiting, from its latest start", () => {
  const last: Summary = { since: 1_000, ended: 2_000, loot: 5 };
  const t = 2_000 + 24 * H;
  const on = onAir(last, undefined, t);
  offAir(on.summary, on.next, t + 60_000);
  const again = onAir(on.summary, on.next, t + 120_000);           // (the recap's end is a day ago: a gap, so it's now)
  strictEqual(again.summary, last);
  strictEqual(again.next, t + 120_000);
  strictEqual(last.ended, 2_000);
});

test("an empty last one (a stream with nothing, before this rule) is simply replaced", () => {
  const on = onAir({ since: 1_000, ended: 2_000 }, undefined, 2_000 + H);
  deepStrictEqual(on, { summary: { since: 2_000 + H } });
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok   " + name);
}
console.log(passed + " passed");
