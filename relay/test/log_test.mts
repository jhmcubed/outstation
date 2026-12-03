// The chat's !outside (src/log.ts, 12/03/2026): a page found by what's typed, its kill counts, and the answer. Node runs
// it as it is (it strips the types):
//
//   node test/log_test.mts   (or npm test)
import { deepStrictEqual, strictEqual, ok } from "node:assert";
import { findLogPage, logAnswer, logCounts, logGot, logNorm, replayAnswer, LOG_KC_MOST, LOG_NO_FIGHTS, LOG_NONE, type LogFight, type LogTab } from "../src/log.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);

// (the game's own page names, as the plugin reads them from the cache)
const TABS: LogTab[] = [
  { name: "Bosses", pages: [
    { name: "Abyssal Sire", items: [13262, 13273] },
    { name: "Barrows Chests", items: [4708, 4710] },
    { name: "Corporeal Beast", items: [12816, 12819] },
    { name: "Dagannoth Kings", items: [12644, 12645, 12643, 6737] },
    { name: "The Gauntlet", items: [23757, 23859] },
    { name: "The Corrupted Gauntlet", items: [23757, 23956] },
    { name: "Kree'arra", items: [12649, 11826] },
    { name: "Nex", items: [26348, 26370, 26372, 26374, 26376, 26378, 26380] },
    { name: "The Nightmare", items: [24491, 24417] },
    { name: "The Fight Caves", items: [6570, 13225] },
    { name: "Vorkath", items: [21992, 22006] },
  ] },
  { name: "Raids", pages: [
    { name: "Chambers of Xeric", items: [20997, 21000] },
    { name: "Theatre of Blood", items: [22486, 22324] },
  ] },
  { name: "Clues", pages: [
    { name: "Elite Treasure Trails", items: [12596] },
    { name: "Shared Treasure Trail Rewards", items: [10476] },
  ] },
  { name: "Other", pages: [{ name: "All Pets", items: [13262, 12644, 21992] }, { name: "Prison of Ræun", items: [33000] }] },
];
const page = (words: string) => findLogPage(TABS, words)?.page.name ?? null;

test("a name as the matching reads it: case, the, punctuation and accents gone", () => {
  strictEqual(logNorm("The Corrupted Gauntlet"), "corrupted gauntlet");
  strictEqual(logNorm("Kree'arra"), "kreearra");
  strictEqual(logNorm("  Theatre of Blood: Hard Mode "), "theatre of blood hard mode");
  strictEqual(logNorm("TzTok-Jad"), "tztok jad");
  strictEqual(logNorm("Prison of Ræun"), "prison of raeun");
  strictEqual(logNorm("Phosani's Nightmare"), "phosanis nightmare");
});

test("a page by its whole name, any case, with or without the", () => {
  strictEqual(page("nex"), "Nex");
  strictEqual(page("NEX"), "Nex");
  strictEqual(page("gauntlet"), "The Gauntlet");
  strictEqual(page("the gauntlet"), "The Gauntlet");
  strictEqual(page("corrupted gauntlet"), "The Corrupted Gauntlet");
  strictEqual(page("kree'arra"), "Kree'arra");
  strictEqual(page("kreearra"), "Kree'arra");
  strictEqual(page("prison of raeun"), "Prison of Ræun");
});

test("a page by a short name players use", () => {
  strictEqual(page("cox"), "Chambers of Xeric");
  strictEqual(page("tob"), "Theatre of Blood");
  strictEqual(page("dks"), "Dagannoth Kings");
  strictEqual(page("cg"), "The Corrupted Gauntlet");
  strictEqual(page("jad"), "The Fight Caves");
  strictEqual(page("arma"), "Kree'arra");
  strictEqual(page("pets"), "All Pets");
  strictEqual(page("elite"), "Elite Treasure Trails");
  strictEqual(page("corp"), "Corporeal Beast");
});

test("a page by the start of its name, then a whole word in it; the shortest of several", () => {
  strictEqual(page("vork"), "Vorkath");
  strictEqual(page("theatre"), "Theatre of Blood");
  strictEqual(page("barrows"), "Barrows Chests");
  strictEqual(page("nightmare"), "The Nightmare");
  strictEqual(page("xeric"), "Chambers of Xeric");
  strictEqual(page("caves"), "The Fight Caves");
  strictEqual(page("gaunt"), "The Gauntlet");                   // (the alias; the start would be the same)
  strictEqual(page("treasure"), "Elite Treasure Trails");       // (a word in two: the shorter)
});

test("no page: nothing typed, or nothing it names", () => {
  strictEqual(page(""), null);
  strictEqual(page("   "), null);
  strictEqual(page("zzz"), null);
  strictEqual(findLogPage([], "nex"), null);
});

test("an alias only for a page the log has", () => {
  strictEqual(findLogPage([{ name: "Bosses", pages: [{ name: "Kraken", items: [1] }] }], "cox"), null);
});

const KILLS = { Nex: 123, "Chambers of Xeric": 50, "Chambers of Xeric Challenge Mode": 7, "Theatre of Blood": 30,
  "Theatre of Blood: Hard Mode": 4, Barrows: 210, Gauntlet: 40, "Corrupted Gauntlet": 25, "Dagannoth Rex": 12,
  "Dagannoth Prime": 9, "Dagannoth Supreme": 11, "TzTok-Jad": 3, "Phosani's Nightmare": 2, Nightmare: 5, Vorkath: 0 };

test("a page's kill counts: its own name's, then its modes, then those the game names otherwise", () => {
  deepStrictEqual(logCounts("Nex", KILLS, {}), [["Nex KC", 123]]);
  deepStrictEqual(logCounts("Chambers of Xeric", KILLS, {}), [["Chambers of Xeric KC", 50], ["Chambers of Xeric Challenge Mode KC", 7]]);
  deepStrictEqual(logCounts("Theatre of Blood", KILLS, {}), [["Theatre of Blood KC", 30], ["Theatre of Blood: Hard Mode KC", 4]]);
  deepStrictEqual(logCounts("Barrows Chests", KILLS, {}), [["Barrows KC", 210]]);
  deepStrictEqual(logCounts("The Gauntlet", KILLS, {}), [["Gauntlet KC", 40]]);             // (not the Corrupted's)
  deepStrictEqual(logCounts("The Corrupted Gauntlet", KILLS, {}), [["Corrupted Gauntlet KC", 25]]);
  deepStrictEqual(logCounts("Dagannoth Kings", KILLS, {}), [["Dagannoth Rex KC", 12], ["Dagannoth Prime KC", 9], ["Dagannoth Supreme KC", 11]]);
  deepStrictEqual(logCounts("The Fight Caves", KILLS, {}), [["TzTok-Jad KC", 3]]);
  deepStrictEqual(logCounts("The Nightmare", KILLS, {}), [["Nightmare KC", 5], ["Phosani's Nightmare KC", 2]]);
  deepStrictEqual(logCounts("Vorkath", KILLS, {}), []);                                       // (none: 0 isn't a count)
  deepStrictEqual(logCounts("Kraken", KILLS, {}), []);
  deepStrictEqual(logCounts("Nex", null, null), []);
});

test("a clue tier's page has that tier's clue count", () => {
  deepStrictEqual(logCounts("Elite Treasure Trails", {}, { elite: 152, hard: 3 }), [["Elite clues", 152]]);
  deepStrictEqual(logCounts("Shared Treasure Trail Rewards", {}, { elite: 152 }), []);
});

test("at most LOG_KC_MOST counts on a line", () => {
  const many: Record<string, number> = { Nex: 1 };
  for (let i = 0; i < 9; i++) many["Nex mode " + i] = i + 1;
  strictEqual(logCounts("Nex", many, {}).length, LOG_KC_MOST);
  deepStrictEqual(logCounts("Nex", many, {})[0], ["Nex KC", 1]);
});

test("the answer: every slot of the page in order with how many, and its counts", () => {
  const clog = { read: 1, count: 4, max: 1700, tabs: TABS, names: {}, had: [[26348, 1], [26370, 1], [26376, 2], [21992, 1]] };
  deepStrictEqual(logAnswer(clog, { kills: KILLS, clues: {} }, "nex"), {
    page: "Nex", tab: "Bosses",
    items: [[26348, 1], [26370, 1], [26372, 0], [26374, 0], [26376, 2], [26378, 0], [26380, 0]],
    kc: [["Nex KC", 123]], got: {},
  });
  deepStrictEqual(logAnswer(clog, undefined, "vorkath"), { page: "Vorkath", tab: "Bosses", items: [[21992, 1], [22006, 0]], kc: [], got: {} });
});

test("no answer: a log of the chat's slots alone (no pages), none at all, or no page by that name", () => {
  deepStrictEqual(logAnswer({ had: [[1, 1]] }, {}, "nex"), { error: LOG_NONE });
  deepStrictEqual(logAnswer(undefined, {}, "nex"), { error: LOG_NONE });
  const a = logAnswer({ tabs: TABS, had: [] }, {}, "zzz");
  ok(typeof a.error === "string" && (a.error as string).includes('"zzz"'));
  ok(!("page" in a));
});

// "Watch the kill a drop came from" (12/03/2026): a recorded fight names the slots the game said it added
const NAMES = { 26348: "Nihil horn", 26370: "Ancient hilt", 26372: "Zaryte vambraces", 26376: "Torva full helm (damaged)", 21992: "Vorki" };
const fightOf = (id: string, at: number, more: Partial<LogFight> = {}): LogFight =>
  ({ id, foe: "Nex", label: "Nex", at, ticks: 300, died: false, public: true, ...more });
const FIGHTS: LogFight[] = [
  fightOf("late", 3000, { slots: ["nihil horn"], kc: 1300 }), // (a second of the same: the first is the one)
  fightOf("horn", 2000, { slots: ["Nihil horn", "Torva full helm (damaged)"], kc: 1198 }),
  fightOf("hidden", 1000, { slots: ["Ancient hilt"], public: false }), // (kept to themselves: never named)
  fightOf("unlisted", 1500, { slots: ["Ancient hilt"], public: false, unlisted: true } as Partial<LogFight>),
  fightOf("nokc", 2500, { slots: ["Zaryte vambraces"] }),
];

test("each slot had: the first fight shown to anyone that filled it, by its name in any case", () => {
  const items = [[26348, 1], [26370, 1], [26372, 1], [26374, 0], [26376, 2], [26380, 0]];
  deepStrictEqual(logGot(items, NAMES, FIGHTS), {
    26348: { fight: "horn", at: 2000, kc: 1198 },
    26372: { fight: "nokc", at: 2500 },
    26376: { fight: "horn", at: 2000, kc: 1198 },
  });
  deepStrictEqual(logGot([[26348, 0]], NAMES, FIGHTS), {}); // (not had: no fight)
  deepStrictEqual(logGot(items, undefined, FIGHTS), {});
  deepStrictEqual(logGot(items, NAMES, []), {});
  const clog = { tabs: TABS, names: NAMES, had: [[26348, 1]] };
  deepStrictEqual(logAnswer(clog, {}, "nex", FIGHTS).got, { 26348: { fight: "horn", at: 2000, kc: 1198 } });
});

test("a replay: the newest fight shown to anyone, or the newest of the boss named, with its slots' items", () => {
  const vork = fightOf("vork", 4000, { foe: "Vorkath", label: "Vorkath", died: true, slots: ["Vorki", "Mystery box"] });
  const all = [...FIGHTS, vork, fightOf("secret", 9000, { public: false })];
  deepStrictEqual(replayAnswer(all, "", NAMES), { replay: { id: "vork", name: "Vorkath", at: 4000, ticks: 300, died: true, slots: [[21992, "Vorki"], [0, "Mystery box"]] } });
  deepStrictEqual(replayAnswer(all, "NEX", NAMES), { replay: { id: "late", name: "Nex", at: 3000, ticks: 300, died: false, kc: 1300, slots: [[26348, "nihil horn"]] } });
  deepStrictEqual((replayAnswer(all, "vork", NAMES).replay as { id: string }).id, "vork");
  const cox = fightOf("cox", 100, { foe: "Great Olm", label: "Chambers of Xeric" });
  deepStrictEqual((replayAnswer([cox], "cox", null).replay as { id: string }).id, "cox"); // (an alias)
  deepStrictEqual((replayAnswer([cox], "olm", null).replay as { id: string }).id, "cox"); // (its foe)
  deepStrictEqual((replayAnswer([cox], "xeric", null).replay as { id: string }).id, "cox"); // (a word in it)
  deepStrictEqual(replayAnswer([cox], "", null), { replay: { id: "cox", name: "Chambers of Xeric", at: 100, ticks: 300, died: false, slots: [] } });
});

test("no replay: none shown to anyone, or none of the boss named", () => {
  deepStrictEqual(replayAnswer([], "", {}), { error: LOG_NO_FIGHTS });
  deepStrictEqual(replayAnswer(undefined, "nex", {}), { error: 'No replay of "nex" on this Outside page.' });
  deepStrictEqual(replayAnswer([fightOf("x", 1, { public: false })], "", {}), { error: LOG_NO_FIGHTS });
  deepStrictEqual(replayAnswer(FIGHTS, "zulrah", {}), { error: 'No replay of "zulrah" on this Outside page.' });
});

test("two items of one name in the log: the slot named, but no item for it", () => {
  const r = replayAnswer([fightOf("x", 1, { slots: ["Twin"] })], "", { 1: "Twin", 2: "twin" }).replay as { slots: unknown };
  deepStrictEqual(r.slots, [[0, "Twin"]]);
});

for (const [name, f] of tests) {
  try { f(); passed++; console.log("ok " + name); } catch (e) { console.log("FAIL " + name); throw e; }
}
console.log(`log_test: ${passed} passed`);
