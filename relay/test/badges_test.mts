// A page's badges, kept (src/badges.ts): only ever raised, worked out from what the plugin already sends; and the
// layout's choice of them (src/keep.ts). Node runs it as it is (it strips the types):
//
//   node test/badges_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { BADGE_IDS, BADGES_SHOWN, type BadgeRecord, badgesShown, bump, clogFacts, dryFact, hadSet, killsFor, markGot, raise, retireClues, skillFacts } from "../src/badges.ts";
import { BADGE_LAYOUT_IDS, BADGES_SHOWN as LAYOUT_SHOWN, layoutShape } from "../src/keep.ts";

const T = Date.UTC(2026, 11, 3, 15, 0, 0);
let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);

// (a log as the plugin sends it, keep.ts's clog: Nex's page, the Kings', and All Pets)
const CLOG = {
  read: T, count: 4, max: 1600,
  tabs: [
    { name: "Bosses", pages: [{ name: "Nex", items: [26348, 26370, 26372] }, { name: "Vorkath", items: [21907, 22106, 11286] }] },
    { name: "Other", pages: [{ name: "All Pets", items: [26348, 21992, 12644] }] },
  ],
  names: { "26348": "Nexling", "26370": "Ancient hilt", "26372": "Nihil horn", "21907": "Vorkath's head", "22106": "Jar of decay", "11286": "Draconic visage", "21992": "Vorki", "12644": "Pet dagannoth supreme" },
  had: [[26348, 1], [26372, 2], [21907, 1], [21992, 1]],
};
const RATES = {
  nex: { "26348": 0.002, "26370": 0.001938, "26372": 0.003876, "26376": 0.003876 },
  vorkath: { "11286": 0.0002, "22106": 0.0002, "21907": 0.02, "21992": 0.0002, "536": 1 },
  king_black_dragon: { "11286": 0.0002 },
  clue_scrolls_elite: { "11286": 0.0001 },
};

test("only ever raised: a lower count leaves it, a higher one moves it and when", () => {
  const rec: BadgeRecord = {};
  ok(raise(rec, { record: 3, log: 12.5 }, T));
  deepStrictEqual(rec, { record: { n: 3, at: T }, log: { n: 12.5, at: T } });
  strictEqual(raise(rec, { record: 1, log: 12.5, fell: 0 }, T + 1), false);
  deepStrictEqual(rec.record, { n: 3, at: T });
  ok(raise(rec, { record: 4 }, T + 2));
  deepStrictEqual(rec.record, { n: 4, at: T + 2 });
  ok(!("fell" in rec)); // (nothing at none)
});

test("a count bumped one more, from none", () => {
  const rec: BadgeRecord = {};
  bump(rec, "notes", T);
  bump(rec, "notes", T + 5);
  deepStrictEqual(rec.notes, { n: 2, at: T + 5 });
});

test("maxed only with every skill (24) at 99; 200m counted", () => {
  const all = (lvl: number, xp: number, n = 24) => Object.fromEntries(Array.from({ length: n }, (_, i) => ["S" + i, [lvl, lvl, xp]]));
  deepStrictEqual(skillFacts(all(99, 13_034_431)), { max: 1, cup: 0 });
  deepStrictEqual(skillFacts(all(99, 13_034_431, 23)), { max: 0, cup: 0 }); // (a list cut short never counts)
  deepStrictEqual(skillFacts({ ...all(99, 13_034_431), S3: [98, 99, 12_000_000] }), { max: 0, cup: 0 });
  deepStrictEqual(skillFacts({ ...all(99, 13_034_431), S0: [99, 99, 200_000_000], S1: [99, 99, 200_000_000] }), { max: 1, cup: 2 });
  deepStrictEqual(skillFacts(null), {});
});

test("the log's share, the game's own count over its total, and its pets", () => {
  deepStrictEqual(clogFacts(CLOG), { log: 0.2, pets: 2 });
  deepStrictEqual(clogFacts({ ...CLOG, count: 1600 }), { log: 100, pets: 2 });
  deepStrictEqual(clogFacts({ had: [[1, 1]] }), {}); // (slots alone: no total, no pages)
});

test("kill counts found as the page finds them; a clue tier's from the clues", () => {
  const counts = { kills: { Nex: 120, "The Leviathan": 4, Barrows: 30 }, clues: { elite: 7 } };
  deepStrictEqual(killsFor(counts, "nex"), [120, "Nex"]);
  deepStrictEqual(killsFor(counts, "the_leviathan"), [4, "The Leviathan"]);
  deepStrictEqual(killsFor(counts, "barrows_chests"), [30, "Barrows"]);
  deepStrictEqual(killsFor(counts, "clue_scrolls_elite"), [7, "elite clues"]);
  strictEqual(killsFor(counts, "zulrah"), null);
});

test("the driest: over every boss an item drops from, never one had, nor one off the log, nor a near-sure drop", () => {
  // Nex 1,000: the hilt 1.938 (Nexling and the horn had; 26376 not on this log's pages)
  // Vorkath 5,000: the visage and the jar 1.0 each (Vorki had; the head had; 536 a sure drop); elite clues add nothing
  const dry = dryFact({ kills: { Nex: 1000, Vorkath: 5000 }, clues: { elite: 2000 } }, CLOG, RATES)!;
  deepStrictEqual(dry, { n: 1.9, items: [{ id: 26370, name: "Ancient hilt", from: ["Nex"], kills: 1000 }] });
  // (as dry for two: both named, the drier first)
  const two = dryFact({ kills: { Vorkath: 9500 }, clues: { elite: 0 } }, CLOG, RATES)!;
  deepStrictEqual(two, { n: 1.9, items: [{ id: 11286, name: "Draconic visage", from: ["Vorkath"], kills: 9500 }, { id: 22106, name: "Jar of decay", from: ["Vorkath"], kills: 9500 }] });
  // (from two bosses: both named)
  const both = dryFact({ kills: { Vorkath: 5000, "King Black Dragon": 2500 }, clues: { elite: 5000 } }, CLOG, RATES)!;
  deepStrictEqual(both.n, 1.5);
  deepStrictEqual(both.items[0], { id: 11286, name: "Draconic visage", from: ["Vorkath", "King Black Dragon"], kills: 7500 });
  strictEqual(dryFact({ kills: {}, clues: {} }, CLOG, RATES), null);
  // (bosses only: a clue tier's kills never make one dry, 12/03/2026)
  strictEqual(dryFact({ kills: {}, clues: { elite: 50000 } }, CLOG, RATES), null);
  strictEqual(dryFact({ kills: { Nex: 1000 } }, { had: [[26348, 1]] }, RATES), null); // (slots alone: what isn't had is unknown)
});

test("the driest kept through a goal changed, a drop at last and fewer kills; a tie named beside it", () => {
  const rec: BadgeRecord = {};
  raise(rec, { dry: dryFact({ kills: { Nex: 1000 }, clues: {} }, CLOG, RATES)! }, T);
  // (the hilt came: no longer dry for it, and the record stays, marked got)
  const after = { ...CLOG, had: [...CLOG.had, [26370, 1]] };
  strictEqual(dryFact({ kills: { Nex: 1000 }, clues: {} }, after, RATES), null);
  ok(markGot(rec, hadSet(after)));
  deepStrictEqual(rec.dry, { n: 1.9, at: T, items: [{ id: 26370, name: "Ancient hilt", from: ["Nex"], kills: 1000, got: true }] });
  // (as dry again, for another item: named beside it, the record's time kept)
  ok(raise(rec, { dry: dryFact({ kills: { Vorkath: 9500 }, clues: {} }, after, RATES)! }, T + 9));
  deepStrictEqual(rec.dry!.items!.map((i) => i.id), [26370, 11286, 22106]);
  strictEqual(rec.dry!.at, T);
  // (drier: the new one alone)
  ok(raise(rec, { dry: dryFact({ kills: { Vorkath: 20000 }, clues: {} }, after, RATES)! }, T + 10));
  deepStrictEqual(rec.dry!.n, 4);
  deepStrictEqual(rec.dry!.items!.map((i) => i.id), [11286, 22106]);
});

test("a driest kept from clue tiers, from before bosses only, taken away to be worked out again; a boss's kept", () => {
  const clue: BadgeRecord = { record: { n: 3, at: T }, dry: { n: 2.5, at: T, items: [{ id: 1, name: "a", from: ["easy clues", "hard clues"], kills: 442 }] } };
  ok(retireClues(clue));
  deepStrictEqual(clue, { record: { n: 3, at: T } });
  const mixed: BadgeRecord = { dry: { n: 1.5, at: T, items: [{ id: 2, name: "b", from: ["Vorkath", "elite clues"], kills: 9 }] } };
  ok(retireClues(mixed));
  ok(!("dry" in mixed));
  const boss: BadgeRecord = { dry: { n: 1.9, at: T, items: [{ id: 3, name: "c", from: ["Nex"], kills: 1000 }] } };
  strictEqual(retireClues(boss), false);
  strictEqual(boss.dry!.n, 1.9);
  strictEqual(retireClues({}), false);
});

test("shown: each badge reached, nothing at none", () => {
  const rec: BadgeRecord = { record: { n: 2, at: T }, dry: { n: 1.9, at: T, items: [{ id: 1, name: "a", from: ["Nex"], kills: 9 }] } };
  deepStrictEqual(badgesShown(rec), { record: { n: 2, at: T }, dry: { n: 1.9, at: T, items: [{ id: 1, name: "a", from: ["Nex"], kills: 9 }] } });
  deepStrictEqual(badgesShown(undefined), {});
});

test("the layout's choice: the badges shown, in order, each once, a few at most", () => {
  deepStrictEqual([...BADGE_IDS], BADGE_LAYOUT_IDS);
  strictEqual(BADGES_SHOWN, LAYOUT_SHOWN);
  deepStrictEqual(layoutShape({ badges: { show: ["dry", "max", "record"] } }), { badges: { show: ["dry", "max", "record"] } });
  deepStrictEqual(layoutShape({ badges: { show: [] } }), { badges: { show: [] } });
  deepStrictEqual(layoutShape({ badges: null }), { badges: null });
  for (const bad of [{ show: ["gold"] }, { show: ["dry", "dry"] }, { show: "dry" }, { show: [], all: true }, [], { show: Array(9).fill(0).map((_, i) => BADGE_IDS[i]) }]) {
    strictEqual(typeof layoutShape({ badges: bad }), "string", JSON.stringify(bad));
  }
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok  " + name);
}
console.log(passed + " passed");
