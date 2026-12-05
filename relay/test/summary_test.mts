// A session's summary (src/summary.ts): a field report in, and what the plugin's logins and logouts do to it; a stream's
// where the plugin's never been heard; the sessions before, kept. (12/04/2026, Jace: "maybe a session should mean logged
// in?" and "maybe it shouldnt be cleared out permanently everytime they log out".)
//
//   node test/summary_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { SESSIONS_KEPT, SESSION_STALE, SUMMARY_GAP, type Said, type Summary, archive, fold, heard, shown, streamOff, streamOn, summaryEmpty } from "../src/summary.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);
const kc = (boss: string, count: number) => ({ type: "KILL_COUNT", data: { boss, count } });
const loot = (value: number) => ({ type: "LOOT", data: { value, items: [{ id: 1, name: "Thing", quantity: 1, price: value }] } });
const M = 60_000, H = 60 * M;
// the game's kept state: Nex's count and Fletching's level
const game = (nex: number, fletching = 99): Said => ({ counts: { kills: { Nex: nex, Vorkath: 10 } }, skills: { Fletching: [fletching, fletching, 0], Attack: [99, 99, 0] } });

test("fold: a kill count, loot and a level; a report it can't read is false", () => {
  const sm: Summary = { since: 0 };
  ok(fold(sm, kc("Nex", 200)));
  ok(fold(sm, kc("Nex", 225)));
  ok(fold(sm, loot(3_100_000)));
  ok(fold(sm, { type: "LEVEL", data: { skills: { Fletching: 100 }, total: 2452 } }));
  ok(!fold(sm, { type: "DEATH", data: {} }));
  deepStrictEqual(sm.kc!.nex, { name: "Nex", first: 199, last: 225 });
  strictEqual(sm.loot, 3_100_000);
  ok(!summaryEmpty(sm));
  ok(summaryEmpty({ since: 5, ended: 9 }));
});

test("a login begins a session, from the counts and levels then; its kills and levels are the game's since", () => {
  let got = heard(null, 1_000, game(240), false);
  const sm = got.summary!;
  ok(got.tell && got.save);
  strictEqual(sm.since, 1_000);
  ok(summaryEmpty(sm));
  got = heard(sm, 2_000, game(249, 100), false);
  ok(got.tell);
  deepStrictEqual(shown(sm), { since: 1_000, boss: "Nex", kc: { nex: { name: "Nex", first: 240, last: 249 } }, levels: { Fletching: 100 }, total: 199 });
  // (the same again: nothing new to tell)
  ok(!heard(sm, 3_000, game(249, 100), false).tell);
});

test("a report folds in beside the counts: its kill count never lowers the login's first", () => {
  const sm = heard(null, 0, game(240), false).summary!;
  fold(sm, kc("Nex", 250));                                       // (Dink's every 25: first read as 249)
  heard(sm, M, game(251), false);
  deepStrictEqual(sm.kc!.nex, { name: "Nex", first: 240, last: 251 });
  fold(sm, loot(70_000));
  strictEqual(sm.loot, 70_000);
});

test("a boss the game hadn't said at the login counts from its first kill", () => {
  const sm = heard(null, 0, game(240), false).summary!;
  heard(sm, M, { counts: { kills: { Nex: 240, Vorkath: 10, "The Hueycoatl": 1 } } }, false);
  deepStrictEqual(sm.kc!["the hueycoatl"], { name: "The Hueycoatl", first: 0, last: 1 });
  heard(sm, 2 * M, { counts: { kills: { Nex: 240, Vorkath: 10, "The Hueycoatl": 3 } } }, false);
  deepStrictEqual(sm.kc!["the hueycoatl"], { name: "The Hueycoatl", first: 0, last: 3 });
});

test("a logout ends it, the recap; a login within 15 minutes carries it on", () => {
  const sm = heard(null, 0, game(240), false).summary!;
  heard(sm, H, game(245), false);
  ok(heard(sm, 2 * H, game(245), true).tell);
  strictEqual(sm.ended, 2 * H);
  ok(!("seen" in shown(sm)) && !("base" in shown(sm)));
  const back = heard(sm, 2 * H + SUMMARY_GAP - 1, game(245), false);
  strictEqual(back.summary, sm);
  strictEqual(back.archived, undefined);
  ok(!("ended" in sm));
  heard(sm, 3 * H, game(247), false);
  deepStrictEqual(sm.kc!.nex, { name: "Nex", first: 240, last: 247 });
});

test("a login later begins a new one, and the last is kept among the sessions before", () => {
  const last = heard(null, 0, game(240), false).summary!;
  heard(last, H, game(249), false);
  heard(last, 2 * H, game(249), true);
  const got = heard(last, 2 * H + SUMMARY_GAP + 1, game(249), false);
  ok(got.summary !== last && got.archived === last);
  strictEqual(got.summary!.since, 2 * H + SUMMARY_GAP + 1);
  const sessions = archive([], got.archived);
  deepStrictEqual(sessions, [{ since: 0, ended: 2 * H, boss: "Nex", kc: { nex: { name: "Nex", first: 240, last: 249 } } }]);
});

test("one with nothing in it isn't kept; only the last SESSIONS_KEPT are", () => {
  deepStrictEqual(archive([], { since: 1, ended: 2 }), []);
  let s: Summary[] = [];
  for (let i = 0; i < SESSIONS_KEPT + 5; i++) s = archive(s, { since: i, ended: i + 1, loot: 5 });
  strictEqual(s.length, SESSIONS_KEPT);
  strictEqual(s[0].since, SESSIONS_KEPT + 4);
});

test("a game closed without a logout: the session ended when it was last heard", () => {
  const sm = heard(null, 0, game(240), false).summary!;
  heard(sm, 30 * M, game(244), false);
  const got = heard(sm, 30 * M + SESSION_STALE + 1, game(244), false);
  ok(got.archived === sm);
  strictEqual(sm.ended, 30 * M);
  strictEqual(got.summary!.since, 30 * M + SESSION_STALE + 1);
});

test("what's kept of a message once a minute: when the plugin was last heard", () => {
  const sm = heard(null, 0, game(240), false).summary!;
  ok(!heard(sm, 30_000, game(240), false).save);
  ok(heard(sm, M, game(240), false).save);
});

test("a stream's where the plugin's never been heard: on air, off, a quick return; a new one later, the last kept", () => {
  const on = streamOn(null, 1_000);
  ok(fold(on.summary, kc("Zulrah", 90)));
  ok(streamOff(on.summary, 5_000));
  ok(!streamOff(on.summary, 6_000));
  const again = streamOn(on.summary, 5_000 + SUMMARY_GAP - 1);
  ok(again.summary === on.summary && !again.archived && !("ended" in on.summary));
  streamOff(on.summary, 9_000);
  const later = streamOn(on.summary, 9_000 + SUMMARY_GAP + 1);
  ok(later.archived === on.summary);
  deepStrictEqual(later.summary, { since: 9_000 + SUMMARY_GAP + 1 });
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok   " + name);
}
console.log(passed + " passed");

// (12/05/2026: a new session never starts below where an earlier one left a boss; a recorded encounter's count goes in)
{
  const { floorKills, foughtIn } = await import("../src/summary.ts");
  const before = [{ since: 0, ended: 10, kc: { nex: { name: "Nex", first: 249, last: 300 } } }];
  const got = heard(null, 100, game(289), false, before as any);
  const sm = got.summary!;
  ok(sm.base!.kills!.nex === 300, "the login's stale 289 raised to the last session's 300");
  heard(sm, 200, game(306), false);
  ok(sm.kc!.nex.first === 300 && sm.kc!.nex.last === 306, "6 kills, not 17");
  ok(typeof floorKills === "function");
  ok(foughtIn(sm, "Nex", 307, 300) && sm.kc!.nex.last === 307 && sm.kc!.nex.first === 300, "an encounter's count in its session");
  ok(!foughtIn(sm, "Nex", 307, 400), "nothing new");
  ok(!foughtIn(sm, "Nex", 310, 50), "before the session");
  ok(foughtIn(sm, "Zulrah", 12, 300) && sm.kc!.zulrah.first === 11, "a boss new to the session: its one kill");
  console.log("summary: floors and encounters ok");
}
