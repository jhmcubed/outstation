// The hiscores and kill history in SQL (12/05/2026): a Cloudflare D1 database (SQLite) beside the Durable Objects,
// holding a copy of what the Array's fights already show to anyone, so it can be asked questions the Directory's one
// stored list can't answer cheaply: each boss's fastest kills, ranked; a player's whole kill history; who's fought what.
//
// A layer on top, never in the way (Jace, 12/05/2026: "just a layer to add on top of our already existing stuff", and
// it must cost nothing):
// - It's fed only by the Directory, from the tellings it already gets (Channel.tellFeed, "/fights-feed"): no new
//   Durable Object or Worker requests are made to feed it, and the upload path doesn't know it exists. Every call here is
//   caught by its caller (Directory.sql): a failure, an unbound DB, or the Free plan's daily D1 limit leaves the
//   uploads, the pages and the front page exactly as they were, and only these reads answer 503.
// - What goes in is only what's already public: fights shown to anyone (not kept to themselves, not unlisted), never a
//   glimpse, and a read answers only for pages on the open list (no watch code, not friends-only). A fight hidden again
//   or taken down is deleted; a page taken back loses its rows.
// - Writes are change-only: telling the same fight again writes no row (each upsert's WHERE), so the Free plan's
//   100,000 rows written a day go on real changes. Reads use the indexes in migrations/0001_hiscores.sql.
//
// The schema is migrations/*.sql, applied in order by the Worker itself the first time an isolate uses the database
// (ready, below), and recorded in wrangler's own d1_migrations table, so `wrangler d1 migrations apply` and the Worker
// agree on what's been applied. The reads: GET /hiscores, /hiscores/<boss>, /kills/<channel> (index.ts).

import { bossKey, feedBoss, timeSeconds, type Fight } from "./fights";

/** The part of D1's API used here (D1Database), so the tests can run the same SQL on Node's own SQLite. */
export interface Db {
  prepare(query: string): Stmt;
  batch(statements: Stmt[]): Promise<unknown[]>;
}
export interface Stmt {
  bind(...values: unknown[]): Stmt;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface Migration { name: string; sql: string }

/** A migration file's statements: comments out, split at each ';' that ends a line. */
export function statements(sql: string): string[] {
  return sql.replace(/--[^\n]*/g, "").split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
}

const MIGRATIONS_TABLE = "CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)";
const readied = new WeakMap<object, Promise<string[]>>();

/** The schema brought up to date, once an isolate (the names applied now). Each migration and its record go in one
 *  batch, which D1 runs as a transaction; two isolates racing: the loser's batch fails whole, and it reads again. */
export function ready(db: Db, migrations: Migration[]): Promise<string[]> {
  let p = readied.get(db);
  if (!p) {
    p = (async () => {
      await db.prepare(MIGRATIONS_TABLE).run();
      const applied = async () => new Set((await db.prepare("SELECT name FROM d1_migrations").all<{ name: string }>()).results.map((r) => r.name));
      let done = await applied();
      for (const m of migrations) {
        if (done.has(m.name)) continue;
        try {
          await db.batch([...statements(m.sql).map((s) => db.prepare(s)), db.prepare("INSERT INTO d1_migrations (name) VALUES (?1)").bind(m.name)]);
        } catch (e) {
          done = await applied();
          if (!done.has(m.name)) throw e;
        }
        done.add(m.name);
      }
      return [...done];
    })();
    p.catch(() => readied.delete(db)); // (tried again by the next use)
    readied.set(db, p);
  }
  return p;
}

// ---- writes (the Directory's) ----

const FIGHT_COLS = ["boss", "boss_key", "foe", "label", "started_at", "up_at", "ticks", "died", "taken", "dealt", "kc", "trip_id", "trip_no"];
const UPSERT_FIGHT =
  `INSERT INTO fights (channel, id, ${FIGHT_COLS.join(", ")}, trimmed) VALUES (${Array.from({ length: FIGHT_COLS.length + 2 }, (_, i) => "?" + (i + 1)).join(", ")}, 0)
   ON CONFLICT (channel, id) DO UPDATE SET ${FIGHT_COLS.map((c) => `${c} = excluded.${c}`).join(", ")}, trimmed = 0
   WHERE ${FIGHT_COLS.map((c) => `fights.${c} IS NOT excluded.${c}`).join(" OR ")} OR fights.trimmed = 1`;
const TIME_COLS = ["boss", "boss_key", "team", "seconds", "time", "pb", "by_outside"];
const UPSERT_TIME =
  `INSERT INTO kill_times (channel, fight_id, n, ${TIME_COLS.join(", ")}) VALUES (${Array.from({ length: TIME_COLS.length + 3 }, (_, i) => "?" + (i + 1)).join(", ")})
   ON CONFLICT (channel, fight_id, n) DO UPDATE SET ${TIME_COLS.map((c) => `${c} = excluded.${c}`).join(", ")}
   WHERE ${TIME_COLS.map((c) => `kill_times.${c} IS NOT excluded.${c}`).join(" OR ")}`;

const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
const text = (v: unknown, most = 200) => (typeof v === "string" ? v.slice(0, most) : "");

/** A channel's fight as it now stands: in (or brought up to date) if it's shown to anyone, else out. */
export function putFight(db: Db, channel: string, f: Fight): Promise<unknown> {
  if (!f || typeof f.id !== "string") return Promise.resolve();
  if (!f.public || f.glimpse) return db.prepare("DELETE FROM fights WHERE channel = ?1 AND id = ?2").bind(channel, f.id).run();
  const boss = feedBoss(f);
  const fight = [boss, bossKey(boss), text(f.foe), text(f.label), int(f.at), int(f.up), int(f.ticks), f.died ? 1 : 0, int(f.taken), int(f.dealt),
    typeof f.kc === "number" ? int(f.kc) : null, f.trip ? text(f.trip.id, 40) : null, f.trip ? int(f.trip.no) : null];
  const times = (Array.isArray(f.times) ? f.times : []).filter((t) => t && typeof t.time === "string" && Number.isFinite(timeSeconds(t.time)));
  const slots = [...new Set((Array.isArray(f.slots) ? f.slots : []).filter((s) => typeof s === "string").map((s) => s.slice(0, 120)))];
  const stmts = [db.prepare(UPSERT_FIGHT).bind(channel, f.id, ...fight)];
  times.forEach((t, n) => {
    const b = feedBoss({ label: t.boss || f.label, foe: f.foe });
    stmts.push(db.prepare(UPSERT_TIME).bind(channel, f.id, n, b, bossKey(b), text(t.team, 40).toLowerCase(), timeSeconds(t.time), text(t.time, 20), t.best ? 1 : 0, t.by === "outside" ? 1 : 0));
  });
  stmts.push(db.prepare("DELETE FROM kill_times WHERE channel = ?1 AND fight_id = ?2 AND n >= ?3").bind(channel, f.id, times.length));
  for (const s of slots) stmts.push(db.prepare("INSERT OR IGNORE INTO log_slots (channel, fight_id, item) VALUES (?1, ?2, ?3)").bind(channel, f.id, s));
  stmts.push(db.prepare("DELETE FROM log_slots WHERE channel = ?1 AND fight_id = ?2 AND item NOT IN (SELECT value FROM json_each(?3))").bind(channel, f.id, JSON.stringify(slots)));
  return db.batch(stmts);
}

/** Fights gone from a page: taken down (deleted, their times and slots with them) or trimmed (kept, marked). */
export function goneFights(db: Db, channel: string, ids: string[], takenDown: boolean): Promise<unknown> {
  const list = JSON.stringify(ids.filter((i) => typeof i === "string"));
  return takenDown
    ? db.prepare("DELETE FROM fights WHERE channel = ?1 AND id IN (SELECT value FROM json_each(?2))").bind(channel, list).run()
    : db.prepare("UPDATE fights SET trimmed = 1 WHERE channel = ?1 AND trimmed = 0 AND id IN (SELECT value FROM json_each(?2))").bind(channel, list).run();
}

/** A page taken back: its fights gone, and off the open list. */
export function dropPage(db: Db, channel: string): Promise<unknown> {
  return db.batch([
    db.prepare("DELETE FROM fights WHERE channel = ?1").bind(channel),
    db.prepare("UPDATE pages SET open = 0, changed_at = ?2 WHERE channel = ?1 AND open = 1").bind(channel, Date.now()),
  ]);
}

export type PagesHeld = Map<string, { name: string | null; open: boolean }>;

/** The pages table brought to the open list as it stands (channel -> name), writing only what changed. `held`: what the
 *  table holds, as the last call left it (null: read it). Returns what it holds now. */
export async function syncPages(db: Db, open: Map<string, string | null>, held: PagesHeld | null, now = Date.now()): Promise<PagesHeld> {
  if (!held) {
    held = new Map();
    for (const r of (await db.prepare("SELECT channel, name, open FROM pages").all<{ channel: string; name: string | null; open: number }>()).results) {
      held.set(r.channel, { name: r.name, open: r.open === 1 });
    }
  }
  const next: PagesHeld = new Map(held), stmts: Stmt[] = [];
  const put = (channel: string, name: string | null, isOpen: boolean) => {
    stmts.push(db.prepare(`INSERT INTO pages (channel, name, open, changed_at) VALUES (?1, ?2, ?3, ?4)
      ON CONFLICT (channel) DO UPDATE SET name = excluded.name, open = excluded.open, changed_at = excluded.changed_at`).bind(channel, name, isOpen ? 1 : 0, now));
    next.set(channel, { name, open: isOpen });
  };
  for (const [channel, name] of open) {
    const h = held.get(channel);
    if (!h || !h.open || (name !== null && h.name !== name)) put(channel, name ?? h?.name ?? null, true);
  }
  for (const [channel, h] of held) if (h.open && !open.has(channel)) put(channel, h.name, false);
  if (stmts.length) await db.batch(stmts);
  return next;
}

// ---- reads (the Worker's, for anyone) ----

export interface BossRow { boss: string; key: string; fights: number; kills: number; players: number; last: number }
export interface BoardRow { rank: number; channel: string; name: string; team: string; seconds: number; time: string; fight: string; at: number; kills: number }
export interface KillRow { id: string; boss: string; foe: string; at: number; ticks: number; died: boolean; kc: number | null; time: string | null; seconds: number | null; pb: boolean; slots: string[]; trimmed: boolean }

/** Every boss with a fight on an open page: fights, kills (fights the player didn't die in), players, the newest. */
export async function bosses(db: Db): Promise<BossRow[]> {
  const r = await db.prepare(`
    SELECT f.boss_key AS key, MAX(f.boss) AS boss, COUNT(*) AS fights, SUM(f.died = 0) AS kills,
           COUNT(DISTINCT f.channel) AS players, MAX(f.started_at) AS last
    FROM fights f JOIN pages p ON p.channel = f.channel AND p.open = 1
    GROUP BY f.boss_key
    ORDER BY fights DESC, boss`).all<BossRow>();
  return r.results;
}

/** One boss's hiscores: each open page's fastest kill time the game gave, ranked within each team size (a raid's "solo"
 *  and "3 players" are separate boards; '' is a boss with none), fastest first, `most` a team at most. Ties share a
 *  rank. Times Outside measured itself (no game line) are left out: they aren't the game's. */
export async function board(db: Db, boss: string, most: number, team?: string): Promise<BoardRow[]> {
  const r = await db.prepare(`
    WITH best AS (
      -- (SQLite: with MIN(), the row's other columns are the minimum row's: the time and fight it was in)
      SELECT k.channel, k.team, MIN(k.seconds) AS seconds, k.time, k.fight_id, COUNT(*) AS kills
      FROM kill_times k JOIN pages p ON p.channel = k.channel AND p.open = 1
      WHERE k.boss_key = ?1 AND k.by_outside = 0 AND (?3 IS NULL OR k.team = ?3)
      GROUP BY k.channel, k.team
    ), ranked AS (
      SELECT b.*, RANK() OVER (PARTITION BY b.team ORDER BY b.seconds) AS rank,
             ROW_NUMBER() OVER (PARTITION BY b.team ORDER BY b.seconds, b.channel) AS place
      FROM best b
    )
    SELECT r.rank, r.channel, COALESCE(p.name, r.channel) AS name, r.team, r.seconds, r.time, r.fight_id AS fight,
           f.started_at AS at, r.kills
    FROM ranked r JOIN pages p ON p.channel = r.channel JOIN fights f ON f.channel = r.channel AND f.id = r.fight_id
    WHERE r.place <= ?2
    ORDER BY r.team, r.rank, r.channel`).bind(bossKey(boss), most, team === undefined ? null : team.toLowerCase()).all<BoardRow>();
  return r.results;
}

/** One open page's kill history, newest first: each fight with its best game time and the log slots it added.
 *  `before`: only fights that began before this (unix ms), for the next page. null: no such open page. */
export async function kills(db: Db, channel: string, most: number, before?: number): Promise<{ name: string; kills: KillRow[] } | null> {
  const page = (await db.prepare("SELECT COALESCE(name, channel) AS name FROM pages WHERE channel = ?1 AND open = 1").bind(channel).all<{ name: string }>()).results[0];
  if (!page) return null;
  const r = await db.prepare(`
    SELECT f.id, f.boss, f.foe, f.started_at AS at, f.ticks, f.died, f.kc, f.trimmed,
           (SELECT k.time FROM kill_times k WHERE k.channel = f.channel AND k.fight_id = f.id AND k.by_outside = 0 ORDER BY k.seconds LIMIT 1) AS time,
           (SELECT MIN(k.seconds) FROM kill_times k WHERE k.channel = f.channel AND k.fight_id = f.id AND k.by_outside = 0) AS seconds,
           (SELECT MAX(k.pb) FROM kill_times k WHERE k.channel = f.channel AND k.fight_id = f.id) AS pb,
           (SELECT json_group_array(s.item) FROM log_slots s WHERE s.channel = f.channel AND s.fight_id = f.id) AS slots
    FROM fights f
    WHERE f.channel = ?1 AND (?3 IS NULL OR f.started_at < ?3)
    ORDER BY f.started_at DESC, f.up_at DESC
    LIMIT ?2`).bind(channel, most, before ?? null).all<Record<string, unknown>>();
  return {
    name: page.name,
    kills: r.results.map((x) => ({
      id: String(x.id), boss: String(x.boss), foe: String(x.foe), at: Number(x.at), ticks: Number(x.ticks), died: x.died === 1,
      kc: x.kc === null ? null : Number(x.kc), time: (x.time as string | null) ?? null, seconds: x.seconds === null ? null : Number(x.seconds),
      pb: x.pb === 1, slots: JSON.parse(String(x.slots ?? "[]")) as string[], trimmed: x.trimmed === 1,
    })),
  };
}
