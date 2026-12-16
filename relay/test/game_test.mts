// The game's fields as the relay keeps them (src/game.ts), 11/22/2026 (update 7: the personal bests). Node runs it as
// it is (it strips the types):
//
//   node --import ./test/resolve.mjs test/game_test.mts   (or npm test)
import { deepStrictEqual, strictEqual } from "node:assert";
import { gameFields, MUSIC_MOST, PBS_MOST } from "../src/game.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);

test("the personal bests: each a time under a day, to the hundredth, its key lower-cased, never a Wilderness boss's", () => {
  const got = gameFields({ pbs: { "vorkath": 63.6, "Chambers of Xeric 3 players": 1534.2049, "theatre of blood solo": 1789,
    "callisto": 50, "zulrah": -1, "tempoross": 90_000, "nan": "1:03", "x\nline": 12 } });
  deepStrictEqual(got.pbs, { "vorkath": 63.6, "chambers of xeric 3 players": 1534.2, "theatre of blood solo": 1789, "x line": 12 });
});

test("the personal bests: at most PBS_MOST; null takes them away; anything else isn't them", () => {
  const many: Record<string, number> = {};
  for (let i = 0; i < PBS_MOST + 30; i++) many["boss " + i] = 60 + i;
  strictEqual(Object.keys(gameFields({ pbs: many }).pbs as object).length, PBS_MOST);
  strictEqual(gameFields({ pbs: null }).pbs, null);
  strictEqual("pbs" in gameFields({ pbs: [1, 2] }), false);
  strictEqual("pbs" in gameFields({}), false);
});

test("the bolt pouch: its four slots in their places, empty ones null; more than four, or null, isn't it", () => {
  deepStrictEqual(gameFields({ bolts: [[21967, 1548], null, [9245, 88], [21969, 924]] }).bolts, [[21967, 1548], null, [9245, 88], [21969, 924]]);
  strictEqual("bolts" in gameFields({ bolts: [null, null, null, null, [1, 1]] }), false);
  strictEqual("bolts" in gameFields({ bolts: null }), false);
});

test("the music cape's count: [unlocked, needed], unlocked no more than needed; null takes it away; anything else isn't it", () => {
  deepStrictEqual(gameFields({ music: [612, 846] }).music, [612, 846]);
  deepStrictEqual(gameFields({ music: [846, 846] }).music, [846, 846]);
  strictEqual(gameFields({ music: null }).music, null);
  for (const bad of [[847, 846], [1, 2, 3], [-1, 846], [1.5, 846], ["612", 846], [0, MUSIC_MOST + 1], { unlocked: 1, needed: 2 }, 612])
    strictEqual("music" in gameFields({ music: bad }), false, JSON.stringify(bad));
});

test("a course's laps kept apart from the kills, only names that are a course's laps (12/16/2026)", () => {
  const f = gameFields({ counts: { kills: { Zulrah: 3 }, clues: {}, laps: { "Prison of Ræun lap": 100, "Zulrah": 4, "Brimhaven Agility Arena Total Ticket": 1200 } } });
  deepStrictEqual((f as Record<string, unknown>).counts, { kills: { Zulrah: 3 }, clues: {}, laps: { "Prison of Ræun lap": 100, "Brimhaven Agility Arena Total Ticket": 1200 } });
  deepStrictEqual((gameFields({ counts: { kills: {}, clues: {} } }) as Record<string, unknown>).counts, { kills: {}, clues: {} });
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok   " + name);
}
console.log(passed + " of " + tests.length + " passed");
