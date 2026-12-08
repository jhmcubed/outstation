// How someone plays (src/playstyle.ts): the new badges and the titles; and the Array's dry board (src/drought.ts).
//   node test/playstyle_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { METRO_S, NEAR_MS, PLAY_IDS, TITLES, TITLE_IDS, daysOff, freshState, fromFight, localHour, neighbours, playWorld, readState, readTz, seconds, titlesOf, worn, worth } from "../src/playstyle.ts";
import { BADGE_IDS } from "../src/badges.ts";
import { TITLE_LAYOUT_IDS, layoutShape } from "../src/keep.ts";
import { DROUGHT_BROKE_DAYS, droughtPut, droughtShown, readRow } from "../src/drought.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);
const T = Date.UTC(2026, 11, 6, 7, 30); // 07:30 UTC: 00:30 in Denver (UTC-7)

test("every play badge is a badge, every title one a layout may wear", () => {
  for (const id of PLAY_IDS) ok((BADGE_IDS as readonly string[]).includes(id), id);
  deepStrictEqual(TITLE_IDS, TITLE_LAYOUT_IDS);
});

test("times and hours", () => {
  strictEqual(seconds("1:48"), 108);
  strictEqual(seconds("1:02:03"), 3723);
  strictEqual(seconds("28:28.80"), 1708.8);
  ok(Number.isNaN(seconds("soon")));
  strictEqual(localHour(T, -420), 0);
  strictEqual(readTz(-420), -420);
  strictEqual(readTz(9999), null);
  strictEqual(readTz(1.5), null);
});

test("the small hours count only with a time zone, and never a death or a glimpse", () => {
  const s = freshState();
  deepStrictEqual(fromFight(s, { foe: "Vorkath", at: T }, null).bump, []);
  deepStrictEqual(fromFight(s, { foe: "Vorkath", at: T }, -420).bump, ["night"]);
  deepStrictEqual(fromFight(s, { foe: "Vorkath", at: T }, 0).bump, ["early"]); // (07:30 in London: the early hours, 12/08/2026)
  deepStrictEqual(fromFight(s, { foe: "Vorkath", at: T, died: true }, -420).bump, []);
  deepStrictEqual(fromFight(s, { foe: "Vorkath", at: T, glimpse: "pet" }, -420).bump, []);
});

test("a second wind: a trip's kill past the 5th that beats every kill before it, once a trip", () => {
  const s = freshState(), trip = (no: number, time: string) => fromFight(s, { foe: "Nex", at: T, times: [{ time }], trip: { id: "tripAAAAAA", no } }, null).bump;
  deepStrictEqual(trip(1, "2:10"), []);
  deepStrictEqual(trip(4, "2:00"), []);
  deepStrictEqual(trip(6, "2:01"), []);
  deepStrictEqual(trip(8, "1:58"), ["second"]);
  deepStrictEqual(trip(9, "1:50"), []); // (each trip once)
});

test("steadiness: the run of one boss's kills within METRO_S of the one before", () => {
  const s = freshState(), kill = (foe: string, time: string) => fromFight(s, { foe, at: T, times: [{ time }] }, null).raise.metro;
  strictEqual(kill("Vorkath", "1:40"), undefined);
  strictEqual(kill("Vorkath", "1:42"), 2);
  strictEqual(kill("Vorkath", "1:40"), 3);
  strictEqual(kill("Vorkath", "1:50"), undefined); // (past METRO_S: a new run)
  strictEqual(kill("Zulrah", "1:50"), undefined);
  ok(METRO_S === 3);
});

test("neighbours: another page, the same boss, within the hour; each page, boss and hour once", () => {
  const s = freshState(), feed = [
    { channel: "me", at: T, boss: "Nex" },
    { channel: "mossy", at: T - 1000, boss: "Nex" },
    { channel: "far", at: T - NEAR_MS - 1, boss: "Nex" },
    { channel: "zul", at: T, boss: "Zulrah" },
  ];
  deepStrictEqual(neighbours(s, "me", { at: T, boss: "Nex" }, feed), ["mossy"]);
  deepStrictEqual(neighbours(s, "me", { at: T + 60_000, boss: "Nex" }, feed), []);
  deepStrictEqual(readState(JSON.parse(JSON.stringify(s))).near, s.near);
});

test("days off between sessions", () => {
  strictEqual(daysOff(undefined, T), 0);
  strictEqual(daysOff(T - 3600_000, T), 0);
  strictEqual(daysOff(T - 3 * 86_400_000 - 1, T), 3);
});

test("titles from the badges record, kept as the record is", () => {
  const none = titlesOf(undefined);
  strictEqual(none.length, TITLES.length);
  ok(none.every((t) => !t.got && t.have === 0));
  const rec = { night: { n: 50 }, away: { n: 9 }, dry: { n: 2.4, items: [{ got: true as const }] }, metro: { n: 4 } };
  const got = titlesOf(rec).filter((t) => t.got).map((t) => t.id);
  deepStrictEqual(got, ["night", "patient", "rested"]);
  deepStrictEqual(titlesOf(rec).find((t) => t.id === "metro"), { id: "metro", have: 4, need: 10 });
  // (the Patient asks for the item had: dry and still going isn't patient yet)
  ok(!titlesOf({ dry: { n: 3, items: [{}] } }).find((t) => t.id === "patient")!.got);
  deepStrictEqual(worn(rec, { id: "night", place: "post" }), { name: "Night Shift", place: "post" });
  deepStrictEqual(worn(rec, { id: "night" }), { name: "Night Shift", place: "pre" });
  strictEqual(worn(rec, { id: "metro", place: "pre" }), null); // (not earned: the name alone)
  strictEqual(worn(rec, { id: "nope" }), null);
});

test("the layout's title", () => {
  deepStrictEqual(layoutShape({ title: { id: "night", place: "pre" } }), { title: { id: "night", place: "pre" } });
  deepStrictEqual(layoutShape({ title: null }), { title: null });
  strictEqual(typeof layoutShape({ title: { id: "emperor", place: "pre" } }), "string");
  strictEqual(typeof layoutShape({ title: { id: "night", place: "middle" } }), "string");
  strictEqual(typeof layoutShape({ title: { id: "night", place: "pre", x: 1 } }), "string");
});

test("the drought: driest first, one row a page, the broken ones gone after their days, the open list's only", () => {
  const a = readRow({ channel: "sburb", n: 2.14, item: "Nihil horn" }, T)!, b = readRow({ channel: "mossy", n: 3, item: "Tanzanite fang" }, T)!;
  strictEqual(a.n, 2.1);
  strictEqual(readRow({ channel: "x y", n: 1, item: "a" }, T), null);
  strictEqual(readRow({ channel: "x", n: 0, item: "a" }, T), null);
  let list = droughtPut([], a, T);
  list = droughtPut(list, b, T);
  deepStrictEqual(list.map((r) => r.channel), ["mossy", "sburb"]);
  list = droughtPut(list, readRow({ channel: "mossy", n: 3, item: "Tanzanite fang", got: true }, T)!, T);
  strictEqual(list.length, 2);
  ok(list[0].got);
  deepStrictEqual(droughtShown(list, new Set(["sburb"]), T).map((r) => r.channel), ["sburb"]);
  deepStrictEqual(droughtShown(list, new Set(["sburb", "mossy"]), T + (DROUGHT_BROKE_DAYS + 1) * 86_400_000).map((r) => r.channel), ["sburb"]);
});


test("the purples and the big drops' worth: a glimpse of one, and a fight's marks (12/08/2026)", () => {
  strictEqual(worth("Twisted bow worth 1.2B"), 1_200_000_000);
  strictEqual(worth("Rune arrow x 2,000 worth 380K"), 380_000);
  strictEqual(worth("a drop"), 0);
  const s = freshState();
  deepStrictEqual(fromFight(s, { foe: "Great Olm", at: T, glimpse: "purple" }, null).by, { purple: 1 });
  deepStrictEqual(fromFight(s, { foe: "a drop", label: "Dragon warhammer worth 39.6M", at: T, glimpse: "drop" }, null).by, { jackpot: 39_600_000 });
  deepStrictEqual(fromFight(s, { foe: "Nex", at: T, times: [{ time: "2:00" }], marks: [{ kind: "purple", what: "Torva full helm" }, { kind: "drop", what: "Nihil horn worth 5.1M" }] }, null).by, { purple: 1, jackpot: 5_100_000 });
});

test("the early hours, the long trip and the worlds (12/08/2026)", () => {
  const s = freshState();
  // (UTC 13:00, the owner seven hours behind: 6 in the morning)
  const at = Date.UTC(2026, 11, 8, 13, 0);
  ok(fromFight(s, { foe: "Vorkath", at, times: [{ time: "1:40" }] }, -420).bump.includes("early"));
  strictEqual(fromFight(s, { foe: "Nex", at: T, times: [{ time: "2:00" }], trip: { id: "tripBBBBBB", no: 14 } }, null).raise.trip, 14);
  ok(playWorld(s, 330));
  ok(!playWorld(s, 330));
  ok(!playWorld(s, "w330"));
  deepStrictEqual(s.worlds, [330]);
});

for (const [name, f] of tests) { f(); passed++; console.log("ok -", name); }
console.log(passed + " passed");
