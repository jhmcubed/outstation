// A page's badges, kept (12/03/2026; Jace: "i want the state/level of the badge to be persistent and only able to be
// upgraded. i don't want the badge level to change like if someone changed their goal item"). The profile's card shows
// badges under the name (ghillie's prototypes/outside-splash/badges.js draws them and sets their metals); this is what
// the relay keeps of them for a page with an outstation, worked out here from what the plugin already sends (the game's
// skills and kill counts, game.ts; the collection log, keep.ts's "clog") and what happens on the page (a fight recorded,
// a note left, a year posted), so a badge once reached is never lost: a fight let go, a goal changed or a drop at last
// leaves it where it was. Nothing new is asked of the plugin.
//
// What each keeps (n):
//   record  fights recorded, ever (one more with each new one)
//   best    fights with a personal best in them (the game's "new personal best" line, a kill time's `best`), ever
//   fell    fights the player died in, ever
//   notes   notes left in the register, ever
//   year    1 once a year is posted
//   log     the collection log's share, %, the game's own count over its own total (to a tenth, rounded down)
//   pets    the log's All Pets page, had
//   max     1 once every skill's real level is 99 (MAX_SKILLS at least, so a list cut short never counts)
//   cup     skills at 200,000,000 experience
//   dry     the driest the player has been for an item: for each item in their log they haven't had, the drops the
//           wiki's chance per kill says their kills so far would bring on average (expected drops, "λ"), over every
//           boss it drops from (drop-rates.ts); the highest, to a tenth, rounded down, with the items at it (more
//           than one when they're as dry for each), the bosses their kills came from and how many. Only from a log
//           read whole (a log of added slots alone can't say what isn't had) and the kill counts the game's chat said;
//           a chance of a half or more per kill isn't a drop to be dry for. An item had since is marked `got`. Bosses
//           only (12/03/2026, Jace: clue tiers or only bosses? "only bosses"): a clue tier's rates are skipped, and a
//           record kept from them before is worked out again once (retireClues).
//
// The record (storage "badges"): {<id>: {n, at, items?}}, at the time n last rose. Only ever raised (raise). The page
// reads it with its proof (index.ts's GET /proof/<page>: "badges"), so no request more; badgesShown is that form.
// Imports nothing, so node runs its tests (test/badges_test.mts).

export const BADGE_IDS = ["record", "best", "fell", "dry", "log", "pets", "max", "cup", "year", "notes"] as const;
export type BadgeId = (typeof BADGE_IDS)[number];
/** At most this many shown on the card, the player's own choice of them in their layout (keep.ts, "badges"). */
export const BADGES_SHOWN = 8;
/** Items named for one dryness at most. */
export const DRY_ITEMS = 6;
/** Skills that must all be at 99 for "maxed": the game's 24 with Sailing; fewer sent never counts. */
export const MAX_SKILLS = 24;
export const XP_TOP = 200_000_000;

export interface DryItem { id: number; name: string; from: string[]; kills: number; got?: true }
export interface Kept { n: number; at: number; items?: DryItem[] }
export type BadgeRecord = Partial<Record<BadgeId, Kept>>;
export type Facts = Partial<Record<BadgeId, number | { n: number; items: DryItem[] }>>;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const tenth = (x: number) => Math.floor(x * 10 + 1e-9) / 10;

/** Raised by what's known now, never lowered: true if anything rose (or a dryness gained an item as dry). */
export function raise(rec: BadgeRecord, facts: Facts, now: number): boolean {
  let changed = false;
  for (const id of BADGE_IDS) {
    const f = facts[id];
    if (f === undefined || f === null) continue;
    const n = typeof f === "number" ? f : f.n, items = typeof f === "number" ? undefined : f.items;
    if (!(Number.isFinite(n) && n > 0)) continue;
    const had = rec[id];
    if (!had || n > had.n) {
      rec[id] = { n, at: now, ...(items && items.length ? { items: items.slice(0, DRY_ITEMS) } : {}) };
      changed = true;
    } else if (n === had.n && items && items.length) {
      // (as dry for another item as the record's: named beside it)
      const list = had.items ? had.items.slice() : [];
      for (const it of items) {
        if (list.length >= DRY_ITEMS) break;
        if (!list.some((x) => x.id === it.id)) { list.push(it); changed = true; }
      }
      if (changed) had.items = list;
    }
  }
  return changed;
}

/** One more of a counting badge (a fight recorded, a note left): n + by, now. */
export function bump(rec: BadgeRecord, id: BadgeId, now: number, by = 1): void {
  if (!(by > 0)) return;
  const had = rec[id];
  rec[id] = { n: (had ? had.n : 0) + by, at: now, ...(had?.items ? { items: had.items } : {}) };
}

/** From the game's skills ({name: [real level, boosted level, xp]}, game.ts): maxed, and how many at 200m. */
export function skillFacts(skills: unknown): Facts {
  if (!isObj(skills)) return {};
  const rows = Object.values(skills).filter((v): v is number[] => Array.isArray(v) && v.length === 3);
  if (!rows.length) return {};
  const cup = rows.filter((v) => v[2] >= XP_TOP).length;
  const max = rows.length >= MAX_SKILLS && rows.every((v) => v[0] >= 99) ? 1 : 0;
  return { max, cup };
}

interface Clog { count?: unknown; max?: unknown; tabs?: unknown; had?: unknown; names?: unknown }

/** The items a log has, as a set (keep.ts's clog: "had", [id, how many] each). */
export function hadSet(clog: unknown): Set<number> {
  const out = new Set<number>();
  const had = isObj(clog) ? (clog as Clog).had : null;
  if (Array.isArray(had)) for (const p of had) if (Array.isArray(p) && Number.isInteger(p[0])) out.add(p[0]);
  return out;
}

function pages(clog: Clog): { name: string; items: number[] }[] {
  const out: { name: string; items: number[] }[] = [];
  if (!Array.isArray(clog.tabs)) return out;
  for (const t of clog.tabs) if (isObj(t) && Array.isArray(t.pages)) for (const p of t.pages) {
    if (isObj(p) && typeof p.name === "string" && Array.isArray(p.items)) out.push({ name: p.name, items: p.items as number[] });
  }
  return out;
}

/** From the collection log: its share (the game's count over its total) and the pets on its All Pets page. */
export function clogFacts(clog: unknown): Facts {
  if (!isObj(clog)) return {};
  const c = clog as Clog, out: Facts = {};
  if (Number.isInteger(c.count) && Number.isInteger(c.max) && (c.max as number) > 0) out.log = tenth(Math.min(100, (100 * (c.count as number)) / (c.max as number)));
  const pets = pages(c).find((p) => p.name.toLowerCase().replace(/[^a-z]/g, "") === "allpets");
  if (pets) {
    const had = hadSet(c);
    out.pets = pets.items.filter((id) => had.has(id)).length;
  }
  return out;
}

/** A name as a Wise Old Man metric (ghillie's outside.js, plainMetric). */
export function plainMetric(n: string): string {
  return String(n).toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** The kill count the game's chat said for a metric, and under which name (ghillie's outside.js, killsFrom); a clue
 *  tier's metric, that tier's count. */
export function killsFor(counts: unknown, metric: string): [number, string] | null {
  if (!isObj(counts)) return null;
  const clue = /^clue_scrolls_(beginner|easy|medium|hard|elite|master)$/.exec(metric);
  if (clue) {
    const n = isObj(counts.clues) ? counts.clues[clue[1]] : undefined;
    return typeof n === "number" && n > 0 ? [n, clue[1] + " clues"] : null;
  }
  if (!isObj(counts.kills)) return null;
  for (const [name, n] of Object.entries(counts.kills)) {
    if (typeof n !== "number" || !(n > 0)) continue;
    const m = plainMetric(name);
    if (m === metric || m + "_chests" === metric || m.replace(/_chests?$/, "") === metric || m + "s" === metric || "the_" + m === metric || m === "the_" + metric) return [n, name];
  }
  return null;
}

/** The driest the player is now for an item of their log they haven't had (above), with the items at it; null when the
 *  log isn't one read whole, or nothing's been killed that drops a missing item. */
export function dryFact(counts: unknown, clog: unknown, rates: Record<string, Record<string, number>>): { n: number; items: DryItem[] } | null {
  if (!isObj(clog)) return null;
  const c = clog as Clog, ps = pages(c);
  if (!ps.length) return null;
  const had = hadSet(c), inLog = new Set<number>();
  for (const p of ps) for (const id of p.items) inLog.add(id);
  const lam = new Map<number, { x: number; from: string[]; kills: number }>();
  for (const [metric, items] of Object.entries(rates)) {
    if (CLUE_METRIC.test(metric)) continue; // (bosses only)
    let k: [number, string] | null | undefined;
    for (const [sid, p] of Object.entries(items)) {
      const id = +sid;
      if (!(p > 0 && p < 0.5) || had.has(id) || !inLog.has(id)) continue;
      if (k === undefined) k = killsFor(counts, metric);
      if (!k) break;
      const e = lam.get(id) || { x: 0, from: [], kills: 0 };
      e.x += k[0] * p;
      if (!e.from.includes(k[1])) { e.from.push(k[1]); e.kills += k[0]; }
      lam.set(id, e);
    }
  }
  let top = 0;
  for (const e of lam.values()) top = Math.max(top, tenth(e.x));
  if (!(top > 0)) return null;
  const names = isObj(c.names) ? c.names : {};
  const items = [...lam.entries()].filter(([, e]) => tenth(e.x) === top).sort((a, b) => b[1].x - a[1].x || a[0] - b[0]).slice(0, DRY_ITEMS)
    .map(([id, e]) => ({ id, name: typeof names[id] === "string" ? (names[id] as string) : "item " + id, from: e.from, kills: e.kills }));
  return { n: top, items };
}

/** A clue tier's metric (its rates aren't a boss's: the driest is bosses only). */
const CLUE_METRIC = /^clue_scrolls_/;
/** A kept driest counted from clue tiers before they were left out (12/03/2026), taken away to be worked out again
 *  from the bosses alone: true if it was. A one-off correction of the rule, not a badge lowered by play. */
export function retireClues(rec: BadgeRecord): boolean {
  if (!rec.dry?.items?.some((i) => i.from.some((f) => / clues$/.test(f)))) return false;
  delete rec.dry;
  return true;
}

/** The items of a dryness had since, marked: true if any newly. */
export function markGot(rec: BadgeRecord, had: Set<number>): boolean {
  let changed = false;
  for (const it of rec.dry?.items || []) if (!it.got && had.has(it.id)) { it.got = true; changed = true; }
  return changed;
}

/** The record as a page reads it: {<id>: {n, at, items?}} for each badge reached. */
export function badgesShown(rec: BadgeRecord | undefined): Record<string, Kept> {
  const out: Record<string, Kept> = {};
  if (!rec) return out;
  for (const id of BADGE_IDS) {
    const k = rec[id];
    if (k && k.n > 0) out[id] = { n: k.n, at: k.at, ...(k.items && k.items.length ? { items: k.items.map((i) => ({ ...i, from: i.from.slice() })) } : {}) };
  }
  return out;
}
