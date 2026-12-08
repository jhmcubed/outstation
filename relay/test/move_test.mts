// move.ts: a page moved to a new name (12/08/2026)
import assert from "node:assert/strict";
import { accountOf, badgesMerged, foundersMoved, movedStorage } from "../src/move.ts";

// onto a name nobody has: the same key, unproven, the account kept; witness gone, fightTimes worked out again
{
  const from = { name: "kingdruuu", meta: { keyHash: "k1", proven: { at: 1, account: "A" }, hostNames: ["kingdruuu"], code: "" },
                 "fight:1": { id: "1" }, fightTimes: [1], badges: { cup: { n: 1, at: 1 } }, witness: { x: 1 }, movedTo: { to: "x" }, "keep:layout": { data: 1 } };
  const out = movedStorage(from, null, "drux");
  assert.equal(out.name, "drux");
  const m = out.meta as Record<string, unknown>;
  assert.equal(m.keyHash, "k1");
  assert.equal(m.unproven, true);
  assert.equal(m.proven, undefined);
  assert.equal(m.account, "A");
  assert.deepEqual(m.hostNames, ["kingdruuu", "drux"]);
  assert.ok(!("fightTimes" in out) && !("witness" in out) && !("movedTo" in out));
  assert.deepEqual(out["fight:1"], { id: "1" });
}

// onto the same account's newer page: its key, proof, game and kept page stay; fights of both; higher badges; the old arrangement
{
  const from = { meta: { keyHash: "k1", proven: { at: 1, account: "A" }, hostNames: [] }, "fight:1": { id: "1" }, badges: { cup: { n: 5, at: 1 }, ca: { n: 1, at: 1 } },
                 game: { old: 1 }, "keep:model": { old: 1 }, "keep:layout": { old: 1 }, notes: ["n"], sessions: [{ since: 1 }] };
  const onto = { meta: { keyHash: "k2", proven: { at: 9, account: "A" }, code: "c" }, "fight:2": { id: "2" }, badges: { cup: { n: 3, at: 9 }, ca: { n: 3, at: 9 } },
                 game: { new: 1 }, "keep:model": { new: 1 }, "keep:layout": { new: 1 }, sessions: [{ since: 9 }] };
  const out = movedStorage(from, onto, "drux"), m = out.meta as Record<string, unknown>;
  assert.equal(m.keyHash, "k2");
  assert.deepEqual(m.proven, { at: 9, account: "A" });
  assert.equal(m.unproven, undefined);
  assert.equal(m.code, "c");
  assert.ok(out["fight:1"] && out["fight:2"]);
  assert.deepEqual(out.badges, { cup: { n: 5, at: 1 }, ca: { n: 3, at: 9 } });
  assert.deepEqual(out.game, { new: 1 });
  assert.deepEqual(out["keep:model"], { new: 1 });
  assert.deepEqual(out["keep:layout"], { old: 1 });
  assert.deepEqual(out.notes, ["n"]);
  assert.deepEqual((out.sessions as { since: number }[]).map((x) => x.since), [9, 1]);
}

assert.equal(accountOf({ proven: { at: 1, account: "P" }, account: "C" }), "P");
assert.equal(accountOf({ account: "C" }), "C");
assert.equal(accountOf(null), null);
assert.deepEqual(badgesMerged(undefined, { a: { n: 1, at: 1 } }), { a: { n: 1, at: 1 } });
// the founders: the old place to the new name, the new name's own place left empty
assert.deepEqual(foundersMoved(["a", "kingdruuu", "b", "drux"], "kingdruuu", "drux"), ["a", "drux", "b", ""]);
assert.deepEqual(foundersMoved(["a", "kingdruuu"], "kingdruuu", "drux"), ["a", "drux"]);
const same = ["a"];
assert.equal(foundersMoved(same, "x", "y"), same);
console.log("move: ok");
