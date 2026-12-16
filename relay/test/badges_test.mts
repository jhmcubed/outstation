// A page's badges, kept (src/badges.ts): only ever raised, worked out from what the plugin already sends; and the
// layout's choice of them (src/keep.ts). Node runs it as it is (it strips the types):
//
//   node test/badges_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { BADGE_IDS, BADGES_SHOWN, CHAMPION_CAPE, DIZANAS_QUIVER, type BadgeRecord, badgesShown, bossKills, bump, clogFacts, dryFact, drySince, hadSet, killsFor, markGot, progressFacts, raise, retireClues, retireSets, retireUnits, retireUnshared, sharedKills, skillFacts, yearPosted } from "../src/badges.ts";
import { killsFromHiscores, killsFromWom } from "../src/witness.ts";
import { BADGE_LAYOUT_IDS, BADGES_HUNG, BADGES_SHOWN as LAYOUT_SHOWN, layoutShape } from "../src/keep.ts";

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
  ok(raise(rec, { record: 3, log: 125 }, T));
  deepStrictEqual(rec, { record: { n: 3, at: T }, log: { n: 125, at: T } });
  strictEqual(raise(rec, { record: 1, log: 125, fell: 0 }, T + 1), false);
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

test("maxed only with every skill (24) at 99; the total experience, every skill's together", () => {
  const all = (lvl: number, xp: number, n = 24) => Object.fromEntries(Array.from({ length: n }, (_, i) => ["S" + i, [lvl, lvl, xp]]));
  deepStrictEqual(skillFacts(all(99, 13_034_431)), { max: 1, cup: 24 * 13_034_431 });
  deepStrictEqual(skillFacts(all(99, 13_034_431, 23)), { max: 0, cup: 23 * 13_034_431 }); // (a list cut short never maxes)
  deepStrictEqual(skillFacts({ ...all(99, 13_034_431), S3: [98, 99, 12_000_000] }).max, 0);
  deepStrictEqual(skillFacts({ ...all(99, 13_034_431), S0: [99, 99, 200_000_000], S1: [99, 99, 200_000_000] }), { max: 1, cup: 22 * 13_034_431 + 400_000_000 });
  deepStrictEqual(skillFacts({ Overall: [2376, 2376, 999_999_999], Attack: [50, 50, 101_333] }), { max: 0, cup: 101_333 }); // (an overall row never counted twice)
  deepStrictEqual(skillFacts(null), {});
});

test("the log's slots, the game's own count; its pets; the champion's cape", () => {
  deepStrictEqual(clogFacts(CLOG), { log: 4, pets: 2 });
  deepStrictEqual(clogFacts({ ...CLOG, count: 1600 }), { log: 1600, pets: 2 });
  deepStrictEqual(clogFacts({ ...CLOG, had: [...CLOG.had, [CHAMPION_CAPE, 1]] }), { log: 4, pets: 2, champ: 1 });
  deepStrictEqual(clogFacts({ ...CLOG, had: [...CLOG.had, [DIZANAS_QUIVER, 1]] }), { log: 4, pets: 2, quiver: 1 });
  deepStrictEqual(clogFacts({ had: [[1, 1]] }), {}); // (slots alone: no count, no pages)
});

test("every quest (the miniquests aside), every diary, the combat achievements tier, the caves, the clues", () => {
  const quests = { points: 300, total: 4, done: ["Cook's Assistant", "Dragon Slayer II"], started: [], todo: ["Alfred Grimhand's Barcrawl"], mini: ["Alfred Grimhand's Barcrawl"] };
  strictEqual(progressFacts({ quests }).quest, 1);
  strictEqual(progressFacts({ quests: { ...quests, todo: ["A New Quest"] } }).quest, 0); // (a new quest out: not now)
  strictEqual(progressFacts({ quests: { ...quests, started: ["Desert Treasure II"] } }).quest, 0);
  // (the quest point cape, its hood or the trimmed one worn or carried: every quest done once, though one's out since;
  // the costume room's display cape isn't it)
  const newer = { ...quests, todo: ["A New Quest"] }, inv = Array(28).fill(null), worn = Array(14).fill(null);
  strictEqual(progressFacts({ quests: newer, inv: inv.map((x, i) => (i === 5 ? [9813, 1] : x)) }).quest, 1);
  strictEqual(progressFacts({ quests: newer, worn: worn.map((x, i) => (i === 0 ? [9814, 1] : x)) }).quest, 1);
  strictEqual(progressFacts({ inv: inv.map((x, i) => (i === 0 ? [13068, 1] : x)) }).quest, 1);
  strictEqual(progressFacts({ quests: newer, inv: inv.map((x, i) => (i === 0 ? [10662, 1] : x)) }).quest, 0);
  strictEqual(progressFacts({ quests: newer, inv, worn }).quest, 0);
  strictEqual(progressFacts({ inv: "nonsense", worn: [[9813]] }).quest, 1);
  strictEqual(progressFacts({ inv: [null, ["9813", 1]] }).quest, undefined);
  // (the other capes held the same way, 12/04/2026: a fire cape from years ago, the infernal over it, an infernal max cape
  // for both the max and the inferno, the champion's, the quiver, the diary and music capes; a display copy isn't)
  const holding = (id: number) => ({ inv: inv.map((x, i) => (i === 3 ? [id, 1] : x)) });
  strictEqual(progressFacts(holding(6570)).caves, 1);
  strictEqual(progressFacts({ ...holding(6570), counts: { kills: { "TzKal-Zuk": 1 } } }).caves, 2); // (never lowered by a cape)
  strictEqual(progressFacts({ worn: worn.map((x, i) => (i === 1 ? [21295, 1] : x)) }).caves, 2);
  deepStrictEqual([progressFacts(holding(21285)).caves, progressFacts(holding(21285)).max], [2, 1]);
  deepStrictEqual([progressFacts(holding(13329)).caves, progressFacts(holding(13329)).max], [1, 1]);
  deepStrictEqual([progressFacts(holding(28902)).quiver, progressFacts(holding(28902)).max], [1, 1]);
  strictEqual(progressFacts(holding(13280)).max, 1);
  strictEqual(progressFacts(holding(28951)).quiver, 1);
  strictEqual(progressFacts(holding(21439)).champ, 1);
  strictEqual(progressFacts(holding(19476)).diary, 1);
  strictEqual(progressFacts({ ...holding(13069), diaries: { A0: [0, 0, 0, 0, 0, 40] } }).diary, 1);
  strictEqual(progressFacts(holding(13222)).music, 1);
  strictEqual(progressFacts({ ...holding(13221), music: [700, 750] }).music, 1);
  strictEqual(progressFacts({ inv, worn }).caves, undefined);
  strictEqual(progressFacts(holding(1052)).max, undefined); // (a cape, not one of these)
  const area = [1, 1, 1, 1, 40, 40], diaries = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["A" + i, area]));
  strictEqual(progressFacts({ diaries }).diary, 1);
  strictEqual(progressFacts({ diaries: { ...diaries, A3: [1, 1, 1, 0, 30, 40] } }).diary, 0);
  strictEqual(progressFacts({ diaries: { A0: area } }).diary, 0); // (a list cut short never counts)
  const combat = { points: 1500, tiers: [[30, 38], [40, 148], [50, 394], [60, 1026], [70, 1841], [10, 2565]] };
  strictEqual(progressFacts({ combat }).ca, 4); // (elite)
  strictEqual(progressFacts({ combat: { ...combat, points: 2565 } }).ca, 6);
  strictEqual(progressFacts({ combat: { ...combat, points: 10 } }).ca, 0);
  deepStrictEqual(progressFacts({ counts: { kills: { "TzTok-Jad": 3 }, clues: { easy: 10, hard: 32, master: 1 } } }), { caves: 1, clues: 43, bestiary: 1, devoted: 3 });
  deepStrictEqual(progressFacts({ counts: { kills: { "TzTok-Jad": 3, "TzKal-Zuk": 1 }, clues: {} } }), { caves: 2, clues: 0, bestiary: 2, devoted: 3 });
  deepStrictEqual(progressFacts({ counts: { kills: { "Sol Heredit": 1 }, clues: {} } }), { caves: 0, clues: 0, quiver: 1, bestiary: 1, devoted: 1 });
  strictEqual(progressFacts({ music: [780, 780] }).music, 1);
  strictEqual(progressFacts({ music: [779, 780] }).music, 0);
  deepStrictEqual(progressFacts({ music: [3, 0] }), {}); // (nothing it asks for: nothing said)
  deepStrictEqual(progressFacts({ music: "all" }), {});
  deepStrictEqual(progressFacts({}), {});
});

test("years on file: a year posted counted once in each year it's posted in", () => {
  const rec: BadgeRecord = {};
  ok(yearPosted(rec, 2026, T));
  strictEqual(yearPosted(rec, 2026, T + 1), false);
  ok(yearPosted(rec, 2027, T + 2));
  deepStrictEqual(rec.year, { n: 2, at: T + 2, years: [2026, 2027] });
  strictEqual(yearPosted(rec, 26, T), false);
});

test("a record from before the ladders: the log's share and the 200m skills taken away, a year given its year", () => {
  const rec: BadgeRecord = { log: { n: 62.5, at: T }, cup: { n: 2, at: T }, year: { n: 1, at: T }, record: { n: 9, at: T } };
  ok(retireUnits(rec));
  deepStrictEqual(rec, { year: { n: 1, at: T, years: [2026] }, record: { n: 9, at: T } });
  strictEqual(retireUnits(rec), false);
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

test("Nex's kills counted by the share measured: the rest at its average, none measured each kill whole", () => {
  // (12/04/2026: 1,000 kills, 100 measured at 6% in all: 6 + 900 × 0.06 = 60 kills' worth; the hilt 60/516 = 0.116)
  const counts = { kills: { Nex: 1000 }, clues: {}, shares: { Nex: [100, 6] } };
  deepStrictEqual(sharedKills(counts, "Nex", 1000), [60, 0.06]);
  deepStrictEqual(sharedKills(counts, "Vorkath", 50), [50, null]);
  deepStrictEqual(sharedKills({ kills: {}, shares: { Nex: [10, 30] } }, "Nex", 10), [20, 2]); // (never more than SHARE_MOST a kill)
  deepStrictEqual(sharedKills({ shares: { Nex: [300, 18] } }, "Nex", 200), [18, 0.06]);     // (more measured than counted)
  deepStrictEqual(dryFact(counts, CLOG, RATES), { n: 0.1, items: [{ id: 26370, name: "Ancient hilt", from: ["Nex"], kills: 1000, share: 0.06 }] }); // (not 1.9: 60 kills' worth)
  const many = dryFact({ kills: { Nex: 20000 }, clues: {}, shares: { Nex: [1000, 50] } }, CLOG, RATES)!;
  deepStrictEqual(many, { n: 1.9, items: [{ id: 26370, name: "Ancient hilt", from: ["Nex"], kills: 20000, share: 0.05 }] });
  // (a driest kept from Nex's kills whole: worked out again once the shares come; not one already from them, nor without)
  const rec: BadgeRecord = { dry: { n: 1.9, at: T, items: [{ id: 26370, name: "Ancient hilt", from: ["Nex"], kills: 1000 }] } };
  strictEqual(retireUnshared(rec, { kills: { Nex: 1000 } }), false);
  ok(retireUnshared(rec, counts));
  strictEqual(rec.dry, undefined);
  const kept: BadgeRecord = { dry: { n: 1.9, at: T, items: many.items } };
  strictEqual(retireUnshared(kept, counts), false);
});

test("the Hueycoatl's and the Nightmare's items: the uniques by the share, the pets by the pet's, the rest whole", () => {
  // (12/04/2026: 200 Hueycoatl kills, all measured at 10%, Huberte at 10% too; 300 Nightmare kills at a 12.5% share
  // (10% and a 25% second roll), the pet at a fifth (a team of 5 or more))
  const counts = { kills: { Hueycoatl: 200, Nightmare: 300 }, clues: {}, shares: { Hueycoatl: [200, 20, 20], Nightmare: [300, 37.5, 60] } };
  deepStrictEqual(sharedKills(counts, "Hueycoatl", 200, 30070), [20, 0.1]);   // (the wand: the unique table)
  deepStrictEqual(sharedKills(counts, "Hueycoatl", 200, 30152), [20, 0.1]);   // (Huberte)
  deepStrictEqual(sharedKills(counts, "Hueycoatl", 200, 30068), [200, null]); // (soiled pages: whole)
  deepStrictEqual(sharedKills(counts, "Nightmare", 300, 24419), [37.5, 0.125]);
  deepStrictEqual(sharedKills(counts, "Nightmare", 300, 24491), [60, 0.2]);   // (the Little Nightmare: the team's fifth)
  deepStrictEqual(sharedKills(counts, "Nightmare", 300, 24495), [300, null]); // (the Jar of dreams: whole)
  // (the driest at the Little Nightmare: its kills the team's fifth, said so)
  const pet = dryFact({ ...counts, kills: { Nightmare: 30000 } }, { ...CLOG, tabs: [...CLOG.tabs, { name: "Bosses 2", pages: [{ name: "The Nightmare", items: [24491] }] }], names: { ...CLOG.names, 24491: "Little nightmare" } }, { nightmare: { 24491: 1 / 800 } })!;
  deepStrictEqual(pet.items, [{ id: 24491, name: "Little nightmare", from: ["Nightmare"], kills: 30000, share: 0.2, team: true }]);
  // (the two-number form: the pet's the share's)
  deepStrictEqual(sharedKills({ shares: { Nex: [100, 6] } }, "Nex", 100, 26348), [6, 0.06]);
  // (a driest kept from an item counted whole isn't worked out again for the shares)
  const whole: BadgeRecord = { dry: { n: 1, at: T, items: [{ id: 30068, name: "Soiled page", from: ["Hueycoatl"], kills: 200 }] } };
  strictEqual(retireUnshared(whole, counts), false);
  const wand: BadgeRecord = { dry: { n: 1, at: T, items: [{ id: 30070, name: "Dragon hunter wand", from: ["Hueycoatl"], kills: 200 }] } };
  ok(retireUnshared(wand, counts));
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
  deepStrictEqual(badgesShown({ year: { n: 2, at: T, years: [2026, 2027] } }), { year: { n: 2, at: T, years: [2026, 2027] } });
});

test("the layout's choice: the badges shown, in order, each once, a few at most", () => {
  deepStrictEqual([...BADGE_IDS], BADGE_LAYOUT_IDS);
  strictEqual(BADGES_SHOWN, LAYOUT_SHOWN);
  deepStrictEqual(layoutShape({ badges: { show: ["dry", "max", "record"] } }), { badges: { show: ["dry", "max", "record"] } });
  deepStrictEqual(layoutShape({ badges: { show: [] } }), { badges: { show: [] } });
  deepStrictEqual(layoutShape({ badges: null }), { badges: null });
  // (12/08/2026: a badge hung off another card of the hero, its fifth part; BADGES_HUNG on each card)
  deepStrictEqual(layoutShape({ badges: { show: [], hang: [["dry", "b", 0.5, 0.5, "kit"], ["max", "t", 0.2, 0.3]] } }), { badges: { show: [], hang: [["dry", "b", 0.5, 0.5, "kit"], ["max", "t", 0.2, 0.3]] } });
  ok(typeof layoutShape({ badges: { show: [], hang: [["dry", "b", 0.5, 0.5, "nowhere"]] } }) === "string");
  deepStrictEqual(layoutShape({ badges: { show: ["ca", "caves", "quest"] } }), { badges: { show: ["ca", "caves", "quest"] } });
  // (hung off the card's edges: each badge in one place, a known edge, where along it and how long, 0 to 1)
  deepStrictEqual(layoutShape({ badges: { show: ["max"], hang: [["caves", "r", 0.25, 0.5], ["quiver", "b", 0.81234, 0]] } }),
    { badges: { show: ["max"], hang: [["caves", "r", 0.25, 0.5], ["quiver", "b", 0.812, 0]] } });
  deepStrictEqual(layoutShape({ badges: { show: ["max"], hang: [] } }), { badges: { show: ["max"] } });
  deepStrictEqual(layoutShape({ badges: { show: null, hang: [["max", "t", 0.5, 0.1]] } }), { badges: { show: null, hang: [["max", "t", 0.5, 0.1]] } });
  for (const bad of [{ show: ["gold"] }, { show: ["dry", "dry"] }, { show: "dry" }, { show: [], all: true }, [], { show: Array(9).fill(0).map((_, i) => BADGE_IDS[i]) },
    { show: ["max"], hang: [["max", "r", 0.5, 0.5]] }, { show: [], hang: [["caves", "x", 0.5, 0.5]] }, { show: [], hang: [["caves", "r", 1.5, 0.5]] },
    { show: [], hang: [["caves", "r", 0.5]] }, { show: [], hang: [["caves", "r", 0.5, 0.5], ["caves", "l", 0.5, 0.5]] }, { show: [], hang: "caves" },
    { show: [], hang: Array(BADGES_HUNG + 1).fill(0).map((_, i) => [BADGE_IDS[i], "b", 0.5, 0.5]) }]) {
    strictEqual(typeof layoutShape({ badges: bad }), "string", JSON.stringify(bad));
  }
});

test("bone dry counts the hiscores' kills where they're more than the chat's (12/16/2026)", () => {
  const hi = killsFromHiscores({ skills: [], activities: [{ name: "Nex", score: 1234 }, { name: "Kree'Arra", score: 7 }, { name: "The Hueycoatl", score: -1 }, { name: "Vorkath", score: 3 }] })!;
  deepStrictEqual(hi, { nex: [1234, "Nex"], kreearra: [7, "Kree'Arra"], vorkath: [3, "Vorkath"] });
  deepStrictEqual(killsFromWom({ latestSnapshot: { data: { bosses: { nex: { kills: 5 }, vorkath: { kills: -1 } } } } }), { nex: [5, "nex"] });
  const counts = { kills: { Nex: 10, Vorkath: 40 } };
  deepStrictEqual(bossKills(counts, hi, "nex"), [1234, "Nex"]);       // (more on the hiscores: theirs, the chat's name)
  deepStrictEqual(bossKills(counts, hi, "vorkath"), [40, "Vorkath"]); // (more in the chat: the chat's)
  deepStrictEqual(bossKills(counts, hi, "kreearra"), [7, "Kree'Arra"]); // (never said in the chat)
  deepStrictEqual(bossKills(counts, { hueycoatl: [9, "Hueycoatl"] }, "the_hueycoatl"), [9, "Hueycoatl"]);
  strictEqual(bossKills(counts, null, "zulrah"), null);
  const d = dryFact(counts, CLOG, { nex: { 26370: 1 / 516 } }, hi)!;
  strictEqual(d.n, 2.3);
  deepStrictEqual(d.items.map((i) => [i.id, i.from, i.kills]), [[26370, ["Nex"], 1234]]);
});

test("a set that drops piece after piece: only the next counts, from when a piece was first seen had (12/16/2026)", () => {
  const log = (had: number[][]) => ({
    read: T, tabs: [{ name: "Bosses", pages: [{ name: "Alchemical Hydra", items: [22966, 22973, 22971, 22969] }, { name: "Araxxor", items: [29790, 29792, 29794] }] }],
    names: { "22966": "Hydra's claw", "22973": "Hydra's eye", "22971": "Hydra's fang", "22969": "Hydra's heart", "29790": "Noxious point", "29792": "Noxious blade", "29794": "Noxious pommel" }, had,
  });
  const R = { alchemical_hydra: { "22966": 0.000999, "22969": 0.0055218, "22971": 0.0055218, "22973": 0.0055218 }, araxxor: { "29790": 0.005, "29792": 0.005, "29794": 0.005 } };
  // (none of the Hydra's had: the eye alone, from day one; never the fang or heart)
  const none = dryFact({ kills: { "Alchemical Hydra": 744 } }, log([]), R)!;
  deepStrictEqual(none, { n: 4.1, items: [{ id: 22973, name: "Hydra's eye", from: ["Alchemical Hydra"], kills: 744 }] });
  // (the eye had: the fang next, but its kills since aren't known, so nothing from the Hydra till a count's seen)
  const eye = log([[22973, 1]]), counts = { kills: { "Alchemical Hydra": 744 } };
  const d0 = dryFact(counts, eye, R);
  ok(!d0 || d0.items.every((i) => i.id === 22966), "only the claw, never the fang or heart: " + JSON.stringify(d0));
  const [since, changed] = drySince(counts, eye, null, null);
  ok(changed);
  deepStrictEqual(since, { alchemical_hydra: { had: [22973], kills: 744 } });
  ok(!drySince(counts, eye, null, since)[1]); // (kept while the pieces had stay the same)
  // (200 kills on: the fang, from those 200, the heart still not)
  const later = { kills: { "Alchemical Hydra": 944 } }, d1 = dryFact(later, eye, R, null, since)!;
  deepStrictEqual(d1.items.find((i) => i.id === 22971), { id: 22971, name: "Hydra's fang", from: ["Alchemical Hydra"], kills: 200, after: ["Hydra's eye"] });
  ok(!d1.items.some((i) => i.id === 22969 || i.id === 22973));
  strictEqual(d1.n, 1.1);
  // (the fang came: the heart next, counted from when it was seen, the eye's count gone)
  const fang = log([[22973, 1], [22971, 1]]), [s2, c2] = drySince(later, fang, null, since);
  ok(c2);
  deepStrictEqual(s2, { alchemical_hydra: { had: [22973, 22971], kills: 944 } });
  ok(!(dryFact(later, fang, R, null, s2)?.items || []).some((i) => i.id === 22969));
  // (every piece had: nothing kept, nothing dry from the set)
  deepStrictEqual(drySince(later, log([[22973, 1], [22971, 1], [22969, 1]]), null, s2), [{}, true]);
  // (no kill count yet: no baseline taken, so nothing's counted from a wrong start)
  deepStrictEqual(drySince({ kills: {} }, eye, null, null), [{}, false]);
  // (Araxxor's halberd has no order: each piece missing, at the set's rate; one had, the other two from when it was seen)
  const ax = dryFact({ kills: { Araxxor: 400 } }, log([]), { araxxor: R.araxxor })!;
  deepStrictEqual(ax.items.map((i) => i.id), [29790, 29792, 29794]);
  strictEqual(ax.n, 2);
  const pt = log([[29790, 1]]), [s3] = drySince({ kills: { Araxxor: 400 } }, pt, null, null);
  strictEqual(dryFact({ kills: { Araxxor: 400 } }, pt, { araxxor: R.araxxor }, null, s3), null);
  const ax2 = dryFact({ kills: { Araxxor: 700 } }, pt, { araxxor: R.araxxor }, null, s3)!;
  deepStrictEqual(ax2.items.map((i) => [i.id, i.kills, i.after]), [[29792, 300, ["Noxious point"]], [29794, 300, ["Noxious point"]]]);
  // (a kept driest from the fang and heart counted against every kill: worked out again; one without, left)
  const wrong: BadgeRecord = { dry: { n: 4.1, at: T, items: [{ id: 22969, name: "Hydra's heart", from: ["Alchemical Hydra"], kills: 744 }, { id: 22971, name: "Hydra's fang", from: ["Alchemical Hydra"], kills: 744 }] } };
  ok(retireSets(wrong));
  ok(!("dry" in wrong));
  const right: BadgeRecord = { dry: { n: 1.9, at: T, items: [{ id: 26370, name: "Ancient hilt", from: ["Nex"], kills: 1000 }] } };
  ok(!retireSets(right));
  strictEqual(right.dry!.n, 1.9);
  // (shown with its pieces had, a copy)
  const shown = badgesShown({ dry: { n: 1.1, at: T, items: d1.items } });
  deepStrictEqual(shown.dry!.items![0].after, ["Hydra's eye"]);
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok  " + name);
}
console.log(passed + " passed");
