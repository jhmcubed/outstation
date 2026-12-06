// Intel and forecasts (src/forecast.ts): the window and its odds, calls and their stakes, settling, the ledger.
//   node test/forecast_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { CALL_HOURS, CALL_MOST, CALL_STAKE, FIGHT_INTEL_DAY, FORECAST_DAYS, INTEL_START, WIN_BONUS, type Book, type Ledger,
  call, earnFight, expire, killsNow, makeForecast, mine, niceKills, openPut, outcome, readForecast, settle, settledLine, shown, windowFor } from "../src/forecast.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);
const T = Date.UTC(2026, 11, 6, 17, 0), H = 3_600_000;
const nex = { id: 26348, name: "Nexling", from: ["Nex"], kills: 300 };

test("the window: round kills by which it's an even chance, and the odds within them", () => {
  deepStrictEqual([1, 3, 7, 13, 180, 260, 3466].map(niceKills), [1, 5, 10, 20, 200, 500, 5000]);
  const w = windowFor(1 / 500);
  strictEqual(w.n, 500);
  strictEqual(w.odds, 63);
  ok(windowFor(1 / 3000).odds >= 50);
});

test("a forecast from a page's driest: its rate is the drops its kills should have brought over its kills", () => {
  const f = makeForecast("sburb", nex, 1.5, T)!;
  deepStrictEqual([f.channel, f.item, f.itemId, f.from, f.start, f.target], ["sburb", "Nexling", 26348, ["Nex"], 300, 500]);
  strictEqual(makeForecast("sburb", { ...nex, kills: 0 }, 1, T), null);
  deepStrictEqual(readForecast(JSON.parse(JSON.stringify(f))), f);
  strictEqual(readForecast({ ...f, target: 1 }), null);
});

test("it settles from the page's own game: the item had is a HIT, kills past the mark a MISS", () => {
  const f = makeForecast("sburb", nex, 1.5, T)!;
  strictEqual(killsNow({ kills: { Nex: 420, Zulrah: 9 } }, ["Nex"]), 420);
  strictEqual(outcome(f, 420, false), null);
  strictEqual(outcome(f, 499, true), "hit");
  strictEqual(outcome(f, 500, false), "miss");
});

test("intel: earned, never bought; a start, then a fight each up to a day's most", () => {
  const l: Ledger = {};
  for (let i = 0; i < FIGHT_INTEL_DAY + 5; i++) earnFight(l, "a", T);
  strictEqual(l.a.n, INTEL_START + FIGHT_INTEL_DAY);
  ok(earnFight(l, "a", T + 24 * H));
});

test("calls: a stake a tap, one side, not your own, closed after a day, never past your intel", () => {
  const b: Book = { open: [], settled: [] }, l: Ledger = {};
  const f = makeForecast("sburb", nex, 1.5, T)!;
  openPut(b, l, f, T);
  deepStrictEqual(call(b, l, "sburb", f.id, "hit", T), { no: "not your own forecast" });
  deepStrictEqual(call(b, l, "moss", f.id, "hit", T), { staked: CALL_STAKE, side: "hit", intel: INTEL_START - CALL_STAKE });
  deepStrictEqual(call(b, l, "moss", f.id, "miss", T), { no: "you called it HIT" });
  for (let i = 0; i < 20; i++) call(b, l, "moss", f.id, "hit", T);
  strictEqual(b.open[0].calls[0].n, CALL_MOST);
  deepStrictEqual(call(b, l, "fern", f.id, "miss", T + CALL_HOURS * H + 1), { no: "calls on it have closed" });
  l.poor = { n: 5, day: "2026-12-06", today: 0 };
  deepStrictEqual(call(b, l, "poor", f.id, "miss", T), { no: "not enough intel" });
  deepStrictEqual(mine(b, l, "moss", T), { intel: INTEL_START - CALL_MOST, calls: { [f.id]: { side: "hit", n: CALL_MOST } } });
});

test("settled: the right side shares the other's stakes by what each staked, with its own back and a bonus", () => {
  const b: Book = { open: [], settled: [] }, l: Ledger = {};
  const f = makeForecast("sburb", nex, 1.5, T)!;
  openPut(b, l, f, T);
  call(b, l, "a", f.id, "hit", T);                           // 10 on HIT
  for (let i = 0; i < 3; i++) call(b, l, "b", f.id, "hit", T);  // 30 on HIT
  for (let i = 0; i < 4; i++) call(b, l, "c", f.id, "miss", T); // 40 on MISS
  const s = settle(b, l, f.id, "hit", T + H, 450)!;
  strictEqual(l.a.n, INTEL_START + 10 + WIN_BONUS);
  strictEqual(l.b.n, INTEL_START + 30 + WIN_BONUS);
  strictEqual(l.c.n, INTEL_START - 40);
  deepStrictEqual([s.side, s.right, s.kills, b.open.length, b.settled.length], ["hit", 2, 450, 0, 1]);
  ok(settledLine(s).startsWith("the forecast came in. HIT: sburb got Nexling at 450 kills"));
});

test("called off (a new forecast, a page that won't be forecast, or one too old): every stake back", () => {
  const b: Book = { open: [], settled: [] }, l: Ledger = {};
  const f = makeForecast("sburb", nex, 1.5, T)!;
  openPut(b, l, f, T);
  call(b, l, "a", f.id, "miss", T);
  openPut(b, l, makeForecast("sburb", nex, 1.6, T + H)!, T + H);
  strictEqual(l.a.n, INTEL_START);
  strictEqual(b.open.length, 1);
  strictEqual(b.settled.length, 0);
  ok(expire(b, l, T + H + FORECAST_DAYS * 24 * H + 1));
  strictEqual(b.open.length, 0);
});

test("the globe's: the open list's pages only, the two sides' stakes and never who", () => {
  const b: Book = { open: [], settled: [] }, l: Ledger = {};
  openPut(b, l, makeForecast("sburb", nex, 1.5, T)!, T);
  openPut(b, l, makeForecast("hidden", nex, 1.5, T)!, T);
  call(b, l, "a", b.open[0].id, "hit", T);
  const g = shown(b, new Set(["sburb"]), T);
  strictEqual(g.open.length, 1);
  deepStrictEqual([g.open[0].page, g.open[0].hit, g.open[0].miss, g.open[0].callers], ["sburb", 10, 0, 1]);
  ok(!JSON.stringify(g).includes('"a"'));
});

for (const [name, f] of tests) { f(); passed++; console.log("ok - " + name); }
console.log("forecast: " + passed + " passed");
