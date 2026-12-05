// Alts under one page (src/link.ts, update 11, 12/05/2026): the codes, and what may be linked.
//
//   node test/link_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { ALTS_MOST, CODE_ALPHABET, CODE_LENGTH, CODE_TRIES, LINKS_NONE, codeOf, linked, linksPublic, mayClaim, mayGiveCode, mayLink, newCode, shownSet, triesLeft, unlinked } from "../src/link.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);

test("a code: its length, its letters, each letter as likely", () => {
  for (let i = 0; i < 200; i++) {
    const c = newCode();
    strictEqual(c.length, CODE_LENGTH);
    ok([...c].every((ch) => CODE_ALPHABET.includes(ch)));
  }
  // (bytes 248 and over are passed over, not folded onto the first letters)
  strictEqual(newCode(() => new Uint8Array(16).fill(255).map((_, i) => (i < 8 ? 255 : 0))), "AAAAAAAA");
  ok(!/[01OIL]/.test(CODE_ALPHABET));
});

test("a code as typed: case, spaces and dashes don't matter; anything else isn't one", () => {
  strictEqual(codeOf("abcd efgh"), "ABCDEFGH");
  strictEqual(codeOf("ABCD-EFGH"), "ABCDEFGH");
  strictEqual(codeOf("ABCDEFG"), null);
  strictEqual(codeOf("ABCDEFG0"), null);
  strictEqual(codeOf(null), null);
});

test("what may be linked", () => {
  const main = linked(LINKS_NONE, "alt", "alt1", "Alt One", 1);
  const alt = linked(LINKS_NONE, "main", "main1", "Main One", 1);
  strictEqual(mayGiveCode(main), null);
  ok(mayGiveCode(alt));
  ok(mayClaim(alt));
  ok(mayClaim(main));
  strictEqual(mayClaim(LINKS_NONE), null);
  ok(mayLink(main, "main1", "main1"));
  ok(mayLink(alt, "alt1", "x"));
  strictEqual(mayLink(main, "main1", "alt1"), null);
  let full = LINKS_NONE;
  for (let i = 0; i < ALTS_MOST; i++) full = linked(full, "alt", "a" + i, "A" + i, i);
  ok(mayGiveCode(full));
  ok(mayLink(full, "m", "new"));
});

test("private to begin with; shown by the main; unlinked from either side", () => {
  let main = linked(LINKS_NONE, "alt", "alt1", "Alt One", 1);
  deepStrictEqual(linksPublic(main), {});
  main = shownSet(main, "alt1", true)[0];
  deepStrictEqual(linksPublic(main), { alts: [{ channel: "alt1", name: "Alt One" }] });
  strictEqual(linked(main, "alt", "alt1", "x", 2).alts.length, 1);
  const [gone, was] = unlinked(main, "alt1");
  ok(was);
  deepStrictEqual(gone.alts, []);
  ok(!unlinked(gone, "alt1")[1]);
  const alt = shownSet(linked(LINKS_NONE, "main", "main1", "Main One", 1), "main1", true)[0];
  deepStrictEqual(linksPublic(alt), { main: { channel: "main1", name: "Main One" } });
});

test("wrong codes: a few in the window", () => {
  const t = Array.from({ length: CODE_TRIES }, (_, i) => 1000 + i);
  ok(!triesLeft(t, 2000)[1]);
  ok(triesLeft(t, 1000 + 11 * 60_000)[1]);
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok " + name);
}
console.log(passed + " passed");
