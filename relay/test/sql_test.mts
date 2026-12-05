// The hiscores and kill history in SQL (src/sql.ts, 12/05/2026): the real migrations and queries run on Node's own
// SQLite (D1 is SQLite), behind a small stand-in for D1's prepare/bind/all/run/batch. Node runs it as it is:
//
//   node --import ./test/resolve.mjs test/sql_test.mts   (or npm test)
import { deepStrictEqual, ok, rejects, strictEqual } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { board, bosses, dropPage, goneFights, kills, putFight, ready, statements, syncPages, type Db, type Migration, type Stmt } from "../src/sql.ts";
import type { Fight } from "../src/fights.ts";

let passed = 0;
const tests: [string, () => Promise<void> | void][] = [];
const test = (name: string, f: () => Promise<void> | void) => tests.push([name, f]);

const DIR = new URL("../migrations/", import.meta.url);
const MIGRATIONS: Migration[] = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort().map((name) => ({ name, sql: readFileSync(new URL(name, DIR), "utf8") }));

/** D1's API over node:sqlite, counting rows written as D1 bills them (each statement's changes). */
class FakeD1 implements Db {
  sqlite = new DatabaseSync(":memory:");
  written = 0;
  constructor() { this.sqlite.exec("PRAGMA foreign_keys = ON"); } // (D1 always enforces them)
  prepare(query: string): Stmt {
    const d = this, values: unknown[] = [];
    const stmt: Stmt & { exec(): unknown[] } = {
      bind(...v: unknown[]) { values.splice(0, values.length, ...v); return stmt; },
      exec() { const s = d.sqlite.prepare(query); if (s.columns().length) return s.all(...(values as never[])); d.written += Number(s.run(...(values as never[])).changes); return []; },
      async all<T>() { return { results: stmt.exec() as T[] }; },
      async run() { return stmt.exec(); },
    };
    return stmt;
  }
  async batch(list: Stmt[]) {
    this.sqlite.exec("BEGIN");
    try { const out = list.map((s) => (s as Stmt & { exec(): unknown[] }).exec()); this.sqlite.exec("COMMIT"); return out; }
    catch (e) { this.sqlite.exec("ROLLBACK"); throw e; }
  }
}

const fresh = async () => { const db = new FakeD1(); await ready(db, MIGRATIONS); db.written = 0; return db; };
const open = (...names: [string, string | null][]) => new Map(names);

let n = 0;
const fight = (o: Partial<Fight> = {}): Fight => ({
  id: "f" + ++n, foe: "Vardorvis", label: "Vardorvis", at: 1_800_000_000_000 + n * 1000, ticks: 150, died: false, taken: 40, dealt: 900,
  size: 1000, public: true, up: 1_800_000_000_000 + n * 1000 + 500, times: [{ boss: "Vardorvis", time: "1:30.00", t: 140 }], ...o,
} as Fight);

test("the migrations folder and src/migrations.ts list the same files, in order", () => {
  const listed = [...readFileSync(new URL("../src/migrations.ts", import.meta.url), "utf8").matchAll(/name: "([^"]+)"/g)].map((m) => m[1]);
  deepStrictEqual(listed, MIGRATIONS.map((m) => m.name));
  ok(MIGRATIONS.length >= 1);
});

test("a migration's statements: comments out, split at each statement's end", () => {
  deepStrictEqual(statements("-- a; note\nCREATE TABLE a (x TEXT); -- b;\nCREATE INDEX i ON a (x);\n"), ["CREATE TABLE a (x TEXT)", "CREATE INDEX i ON a (x)"]);
});

test("ready applies each migration once and records it as wrangler does", async () => {
  const db = new FakeD1();
  deepStrictEqual(await ready(db, MIGRATIONS), MIGRATIONS.map((m) => m.name));
  deepStrictEqual(await ready(db, MIGRATIONS), MIGRATIONS.map((m) => m.name)); // (once an isolate)
  // (a second isolate, the schema already there: nothing applied again)
  const again = Object.assign(Object.create(Object.getPrototypeOf(db)), db) as FakeD1;
  deepStrictEqual(await ready(again, MIGRATIONS), MIGRATIONS.map((m) => m.name));
  const rows = (await db.prepare("SELECT name FROM d1_migrations").all<{ name: string }>()).results;
  deepStrictEqual(rows.map((r) => r.name), MIGRATIONS.map((m) => m.name));
});

test("a migration that fails is all or nothing, and tried again by the next use", async () => {
  const db = new FakeD1();
  await rejects(ready(db, [{ name: "0001_bad.sql", sql: "CREATE TABLE t (x TEXT);\nNOT SQL;\n" }]));
  strictEqual((await db.prepare("SELECT name FROM sqlite_master WHERE name = 't'").all()).results.length, 0);
  deepStrictEqual(await ready(db, MIGRATIONS), MIGRATIONS.map((m) => m.name));
});

test("pages: only changes are written; a closed page stays, closed", async () => {
  const db = await fresh();
  let held = await syncPages(db, open(["a", "Alpha"], ["b", null]), null);
  strictEqual(db.written, 2);
  held = await syncPages(db, open(["a", "Alpha"], ["b", null]), held);
  strictEqual(db.written, 2); // (nothing changed: nothing written)
  held = await syncPages(db, open(["a", "Alpha2"]), held);
  strictEqual(db.written, 4); // (a renamed, b closed)
  deepStrictEqual((await db.prepare("SELECT channel, name, open FROM pages ORDER BY channel").all()).results.map((r) => ({ ...r })),
    [{ channel: "a", name: "Alpha2", open: 1 }, { channel: "b", name: null, open: 0 }]);
  // (read back from the table when nothing's held: the same)
  await syncPages(db, open(["a", "Alpha2"]), null);
  strictEqual(db.written, 4);
});

test("a fight told again unchanged writes nothing; a change writes only what changed", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"]), null);
  const f = fight({ slots: ["Dragon axe"] });
  await putFight(db, "a", f);
  const first = db.written;
  strictEqual(first, 4); // (the page, the fight, its time, its slot; D1 also bills each index a row touches)
  await putFight(db, "a", f);
  strictEqual(db.written, first);
  await putFight(db, "a", { ...f, kc: 12 });
  strictEqual(db.written, first + 1);
});

test("the board: each page's fastest game time, ranked; Outside's own times, other bosses and closed pages left out", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"], ["b", "Bravo"], ["c", "Charlie"]), null);
  await putFight(db, "a", fight({ times: [{ boss: "Vardorvis", time: "1:20.40", t: 1 }] }));
  const best = fight({ times: [{ boss: "Vardorvis", time: "1:05.00", t: 1, best: true }] });
  await putFight(db, "a", best);
  await putFight(db, "b", fight({ times: [{ boss: "Vardorvis", time: "1:10.00", t: 1 }] }));
  await putFight(db, "c", fight({ times: [{ boss: "Vardorvis", time: "1:10.00", t: 1 }] }));
  await putFight(db, "b", fight({ times: [{ boss: null, time: "0:50.00", t: 1, by: "outside" }] }));
  await putFight(db, "b", fight({ foe: "Zulrah", label: "Zulrah", times: [{ boss: "Zulrah", time: "0:40.00", t: 1 }] }));
  const rows = await board(db, "Vardorvis", 10);
  deepStrictEqual(rows.map((r) => [r.rank, r.name, r.time, r.kills]), [[1, "Alpha", "1:05.00", 2], [2, "Bravo", "1:10.00", 1], [2, "Charlie", "1:10.00", 1]]);
  strictEqual(rows[0].fight, best.id);
  deepStrictEqual((await board(db, "the vardorvis", 1)).map((r) => r.name), ["Alpha"]); // (by bossKey; limit)
  await syncPages(db, open(["a", "Alpha"], ["c", "Charlie"]), null); // (Bravo's page closes)
  deepStrictEqual((await board(db, "Vardorvis", 10)).map((r) => [r.rank, r.name]), [[1, "Alpha"], [2, "Charlie"]]);
});

test("a raid's team sizes are boards of their own", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"], ["b", "Bravo"]), null);
  const raid = { foe: "Verzik Vitur", label: "Theatre of Blood" };
  await putFight(db, "a", fight({ ...raid, times: [{ boss: "Theatre of Blood", time: "20:00.00", t: 1, team: "3 players" }] }));
  await putFight(db, "b", fight({ ...raid, times: [{ boss: "Theatre of Blood", time: "18:00.00", t: 1, team: "Solo" }] }));
  deepStrictEqual((await board(db, "Theatre of Blood", 10)).map((r) => [r.team, r.rank, r.name]), [["3 players", 1, "Alpha"], ["solo", 1, "Bravo"]]);
  deepStrictEqual((await board(db, "Theatre of Blood", 10, "Solo")).map((r) => r.name), ["Bravo"]);
});

test("kept to themselves, a glimpse, or taken down: out; trimmed: kept, marked", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"]), null);
  const shown = fight({ slots: ["Virtus mask"] }), hidden = fight(), trimmed = fight(), down = fight();
  for (const f of [shown, hidden, trimmed, down]) await putFight(db, "a", f);
  await putFight(db, "a", { ...hidden, public: false });
  await putFight(db, "a", fight({ glimpse: { kind: "pet" } as never }));
  await goneFights(db, "a", [trimmed.id], false);
  await goneFights(db, "a", [down.id], true);
  const got = await kills(db, "a", 50);
  deepStrictEqual(got?.kills.map((k) => [k.id, k.trimmed]), [[trimmed.id, true], [shown.id, false]]);
  deepStrictEqual(got?.kills[1].slots, ["Virtus mask"]);
  strictEqual(got?.kills[1].time, "1:30.00");
  strictEqual(got?.kills[1].seconds, 90);
  // (their times went with them: the board has the two left)
  strictEqual((await board(db, "Vardorvis", 10))[0].kills, 2);
  strictEqual((await db.prepare("SELECT COUNT(*) AS n FROM kill_times").all<{ n: number }>()).results[0].n, 2);
});

test("a page's history pages by before; a closed or unknown page is none", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"], ["b", null]), null);
  const fs = [fight(), fight(), fight()];
  for (const f of fs) await putFight(db, "a", f);
  const one = await kills(db, "a", 2);
  deepStrictEqual(one?.kills.map((k) => k.id), [fs[2].id, fs[1].id]);
  deepStrictEqual((await kills(db, "a", 2, one!.kills[1].at))?.kills.map((k) => k.id), [fs[0].id]);
  strictEqual((await kills(db, "b", 5))?.name, "b"); // (no name told: its channel)
  strictEqual(await kills(db, "z", 5), null);
  await syncPages(db, open(["b", null]), null);
  strictEqual(await kills(db, "a", 5), null);
});

test("bosses: fights, kills and players per boss on open pages; the Nightmare split as feedBoss splits it", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"], ["b", "Bravo"]), null);
  await putFight(db, "a", fight());
  await putFight(db, "b", fight({ died: true }));
  await putFight(db, "a", fight({ foe: "Phosani's Nightmare", label: "The Nightmare", times: [] }));
  await putFight(db, "a", fight({ foe: "The Nightmare", label: "The Nightmare", times: [] }));
  const got = await bosses(db);
  deepStrictEqual(got.map((b) => [b.boss, b.fights, b.kills, b.players]), [["Vardorvis", 2, 1, 2], ["Phosani's Nightmare", 1, 1, 1], ["The Nightmare", 1, 1, 1]]);
});

test("a page taken back: its fights gone and closed", async () => {
  const db = await fresh();
  await syncPages(db, open(["a", "Alpha"]), null);
  await putFight(db, "a", fight({ slots: ["x"] }));
  await dropPage(db, "a");
  for (const t of ["fights", "kill_times", "log_slots"]) strictEqual((await db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).all<{ n: number }>()).results[0].n, 0, t);
  strictEqual((await db.prepare("SELECT open FROM pages").all<{ open: number }>()).results[0].open, 0);
});

for (const [name, f] of tests) {
  try { await f(); passed++; } catch (e) { console.error("FAIL", name); throw e; }
}
console.log(`sql: ${passed} passed`);
