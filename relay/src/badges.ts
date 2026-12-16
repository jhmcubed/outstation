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
//   year    the years a year was posted in, each counted once (`years`: the years, UTC)
//   log     the collection log's slots filled, the game's own count (12/03/2026: its ranks are slots, 100 to 1,550)
//   pets    the log's All Pets page, had
//   max     1 once every skill's real level is 99 (MAX_SKILLS at least, so a list cut short never counts)
//   cup     total experience, every skill's together (12/03/2026, Jace: "maybe the lamp should be for total xp rather
//           than 200m in a skill")
//   ca      the combat achievements tier reached, 1 (easy) to 6 (grandmaster): the points at least the tier's
//   caves   1 once TzTok-Jad's been killed (the fire cape), 2 once TzKal-Zuk has (the infernal cape)
//   clues   clue scrolls done, every tier's together
//   quest   1 once every quest is done (the miniquests aside), as the quest point cape asks; or once the quest point
//           cape, its hood or the trimmed cape is worn or carried (12/03/2026, Jace: "i have the quest cape because i've
//           completed all of the quests before, i just don't have all of the new ones completed"): only the Wise Old
//           Man sells it, to a player who's done every quest there was, and it can't be traded, so holding it says so
//           though a quest out since takes it off them (QUEST_CAPES; the page dims it while quests are left)
//   diary   1 once every achievement diary's every tier is, as the achievement diary cape asks
//   champ   1 once the log has the champion's cape: all eleven champions beaten
//   quiver  1 once Sol Heredit's been killed (the Fortis Colosseum's twelve waves done: Dizana's quiver), or the log has
//           the quiver (12/03/2026, Jace: "a milestone for pvm'ers")
//   music   1 once every music track the cape asks for is unlocked: the game's own count, `music: [unlocked, needed]`
//           (sent from the plugin's update 9; Jace: "we can add the music cape to update 9")
//   And every other cape held as the quest cape is (12/04/2026, HELD_CAPES): the max cape (any of them), the fire and
//   infernal capes, Dizana's quiver, the champion's, the achievement diary and music capes, worn or carried at an
//   update, each untradeable and the game's own proof, so one done before Outside could see is had.
// (12/03/2026, Jace: the badges as the game's own items, each badge on a ladder of them; ghillie's badge-ladder.html.)
// The page dims a cape the game has taken back for now (a new quest, a new skill), from what it reads now; kept here,
// the badge is never lost.
//   night, second, metro, fresh, away, neighbour, stars: how they play (12/06/2026), playstyle.ts says each; and
//   purple, jackpot, trip, early, regular, globe (12/08/2026), the same.
//   bestiary  the bosses with a kill count in the game's own counts (12/08/2026)
//   devoted   the most kills at any one of them
//   first     bosses this page was the first on the Array to put up a kill of (the Directory's "firsts", index.ts)
//   cheer     gz said under this page's lines in the aether (a drought broken, a forecast), by other pages
//   salute    o7 said to this page's dry rows and lines, by other pages
//   dry     the driest the player has been for an item: for each item in their log they haven't had, the drops the
//           wiki's chance per kill says their kills so far would bring on average (expected drops, "λ"), over every
//           boss it drops from (drop-rates.ts); the highest, to a tenth, rounded down, with the items at it (more
//           than one when they're as dry for each), the bosses their kills came from and how many. Only from a log
//           read whole (a log of added slots alone can't say what isn't had) and the kill counts the game's chat said;
//           a chance of a half or more per kill isn't a drop to be dry for. An item had since is marked `got`. Bosses
//           only (12/03/2026, Jace: clue tiers or only bosses? "only bosses"): a clue tier's rates are skipped, and a
//           record kept from them before is worked out again once (retireClues). A set that drops one piece after
//           another (DRY_SETS: the Hydra's eye, fang and heart; Araxxor's halberd) counts only its next piece, from
//           day one while none is had and from when the relay saw a piece had after that (`after`: the pieces had);
//           a record kept before that is worked out again once (retireSets).
//
// The record (storage "badges"): {<id>: {n, at, items?}}, at the time n last rose. Only ever raised (raise). The page
// reads it with its proof (index.ts's GET /proof/<page>: "badges"), so no request more; badgesShown is that form.
// Imports nothing, so node runs its tests (test/badges_test.mts).

export const BADGE_IDS = ["record", "best", "fell", "dry", "log", "pets", "max", "cup", "year", "notes", "ca", "caves", "clues", "quest", "diary", "champ", "quiver", "music", "night", "second", "metro", "fresh", "away", "neighbour", "stars",
  "purple", "jackpot", "trip", "early", "regular", "globe", "bestiary", "devoted", "first", "cheer", "salute"] as const;
export type BadgeId = (typeof BADGE_IDS)[number];
/** At most this many shown on the card, the player's own choice of them in their layout (keep.ts, "badges"). */
export const BADGES_SHOWN = 8;
/** Items named for one dryness at most. */
export const DRY_ITEMS = 6;
/** Skills that must all be at 99 for "maxed": the game's 24 with Sailing; fewer sent never counts. */
export const MAX_SKILLS = 24;
/** The champion's cape's item id (the Champions' Challenge's page of the log). */
export const CHAMPION_CAPE = 21439;
/** Dizana's quiver (uncharged)'s item id (the Fortis Colosseum's page of the log). */
export const DIZANAS_QUIVER = 28947;
/** The achievement diaries' twelve areas, four tiers each (game.ts's DIARY_AREAS). */
export const DIARY_AREAS_ALL = 12;
/** The year the badges' units changed (the log to slots, the lamp to total experience): a record from before is
 *  worked out again once (retireUnits). Kept beside the record as "badges-v". */
export const BADGES_V = 2;

export interface DryItem { id: number; name: string; from: string[]; kills: number; got?: true; share?: number; team?: true; after?: string[] }
export interface Kept { n: number; at: number; items?: DryItem[]; years?: number[] }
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

/** From the game's skills ({name: [real level, boosted level, xp]}, game.ts): maxed, and the total experience. */
export function skillFacts(skills: unknown): Facts {
  if (!isObj(skills)) return {};
  const rows = Object.entries(skills).filter(([k, v]) => !/^overall$/i.test(k) && Array.isArray(v) && v.length === 3).map(([, v]) => v as number[]);
  if (!rows.length) return {};
  const cup = rows.reduce((a, v) => a + (v[2] > 0 ? v[2] : 0), 0);
  const max = rows.length >= MAX_SKILLS && rows.every((v) => v[0] >= 99) ? 1 : 0;
  return { max, cup };
}

/** The quest point cape, its hood and the trimmed cape (RuneLite's ItemID SKILLCAPE_QP, _HOOD, _TRIMMED); not the
 *  costume room's display one. */
export const QUEST_CAPES = [9813, 9814, 13068];

/** (12/04/2026, Jace, after the quest cape's hint: "do the same thing for the other capes and badges that dont have
 *  hints") Every other cape a badge stands for, held the same way: none of them can be traded, and the game hands each
 *  only to a player who's done what its badge says, so one worn or carried at an update says it, though it was done
 *  before Outside could see (a fire cape from years ago, a log Outside never read). RuneLite's ItemID names; the broken
 *  and locked (l) ones too (still the player's, a death or a lock away), never a costume room's display copy.
 *  The max capes, each one that's made from the max cape, also stand for its other cape (the fire, infernal, Dizana's). */
const MAX_PLAIN = [13280, 13281, 13331, 13333, 13335, 13337, 20760, 21776, 21780, 21784, 21898, 21916, 24135,
  24232, 24233, 24234, 24238, 24242, 24246, 24855, 27361, 27363, 27365, 34625, 34629];
const FIRE_MAX = [13329, 20447, 21186, 24134];
const INFERNAL_MAX = [21284, 21285, 21289, 24133, 33496, 33498];
const DIZANA_MAX = [28830, 28902, 28906, 33532, 33533];
export const HELD_CAPES: Partial<Record<BadgeId, { ids: number[]; n: number }[]>> = {
  max: [{ ids: [...MAX_PLAIN, ...FIRE_MAX, ...INFERNAL_MAX, ...DIZANA_MAX], n: 1 }],
  // (the fight caves, then the inferno: the higher stands)
  caves: [{ ids: [6570, 10566, 20445, 24223, ...FIRE_MAX], n: 1 }, { ids: [21295, 21297, 21287, 23622, 24224, 33500, 33502, ...INFERNAL_MAX], n: 2 }],
  quiver: [{ ids: [28947, 28949, 28951, 28953, 28826, 33524, 33526, ...DIZANA_MAX], n: 1 }],
  champ: [{ ids: [21439], n: 1 }],
  diary: [{ ids: [19476, 13069, 13070], n: 1 }],
  music: [{ ids: [13221, 13222, 13223], n: 1 }],
};

/** Whether any slot of these (game.ts's worn or inv: [id, how many] or null each) holds one of the items. */
export function holds(lists: unknown[], ids: number[]): boolean {
  return lists.some((l) => Array.isArray(l) && l.some((x) => Array.isArray(x) && ids.indexOf(x[0] as number) >= 0));
}

/** From the game's quests, diaries, combat achievements, counts and music (game.ts's shapes; docs/protocol.md): every
 *  quest, every diary, the combat achievements tier, the caves, the clues, the quiver and the music cape; and the quest
 *  cape worn or carried. A part not sent says nothing. */
export function progressFacts(g: { quests?: unknown; diaries?: unknown; combat?: unknown; counts?: unknown; music?: unknown; worn?: unknown; inv?: unknown }): Facts {
  const out: Facts = {};
  const q = g.quests;
  if (isObj(q) && Array.isArray(q.done) && Array.isArray(q.started) && Array.isArray(q.todo)) {
    const mini = new Set(Array.isArray(q.mini) ? (q.mini as string[]) : []);
    const left = [...(q.started as string[]), ...(q.todo as string[])].filter((n) => !mini.has(n));
    out.quest = q.done.length > 0 && !left.length ? 1 : 0;
  }
  if (holds([g.worn, g.inv], QUEST_CAPES)) out.quest = 1;
  const d = g.diaries;
  if (isObj(d)) {
    const areas = Object.values(d).filter((v): v is number[] => Array.isArray(v) && v.length === 6);
    out.diary = areas.length >= DIARY_AREAS_ALL && areas.every((v) => v[0] && v[1] && v[2] && v[3]) ? 1 : 0;
  }
  const c = g.combat;
  if (isObj(c) && typeof c.points === "number" && Array.isArray(c.tiers)) {
    let tier = 0;
    (c.tiers as unknown[]).forEach((t, i) => { if (Array.isArray(t) && t[1] > 0 && (c.points as number) >= t[1]) tier = i + 1; });
    out.ca = tier;
  }
  const counts = g.counts;
  if (isObj(counts)) {
    const jad = killsFor(counts, "tztok_jad"), zuk = killsFor(counts, "tzkal_zuk");
    out.caves = zuk ? 2 : jad ? 1 : 0;
    if (isObj(counts.clues)) out.clues = Object.values(counts.clues).reduce((a: number, n) => a + (typeof n === "number" && n > 0 ? n : 0), 0);
    // (only a kill says it: no kill leaves the log's quiver standing, clogFacts)
    if (killsFor(counts, "sol_heredit")) out.quiver = 1;
    // (the bosses killed and the most at one, from the game's own counts; 12/08/2026)
    if (isObj(counts.kills)) {
      const ks = Object.values(counts.kills).filter((n): n is number => typeof n === "number" && n > 0);
      if (ks.length) { out.bestiary = ks.length; out.devoted = Math.max(...ks); }
    }
  }
  const m = g.music;
  if (Array.isArray(m) && m.length === 2 && Number.isInteger(m[0]) && Number.isInteger(m[1]) && m[1] > 0) out.music = m[0] >= m[1] ? 1 : 0;
  // (the other capes held, as the quest cape is: HELD_CAPES; never lowering what the game's own parts said)
  for (const id of Object.keys(HELD_CAPES) as BadgeId[]) for (const r of HELD_CAPES[id] || []) {
    if (holds([g.worn, g.inv], r.ids) && !((out[id] as number) >= r.n)) out[id] = r.n;
  }
  return out;
}

/** A year posted, in the year it was posted: counted once a year (the record's `years`). True if it's a new year. */
export function yearPosted(rec: BadgeRecord, year: number, now: number): boolean {
  if (!Number.isInteger(year) || year < 2000 || year > 3000) return false;
  const had = rec.year, years = had?.years ? had.years.slice() : [];
  if (years.includes(year)) return false;
  years.push(year);
  years.sort((a, b) => a - b);
  rec.year = { n: Math.max(years.length, had ? had.n : 0), at: now, years };
  return true;
}

/** A record from before the badges' units changed (12/03/2026: the log's share to its slots, 200m skills to total
 *  experience): those two taken away to be worked out again from what's kept now, and a year from before `years`
 *  given the year it was posted in. A one-off correction of the rule, not a badge lowered by play: true if any. */
export function retireUnits(rec: BadgeRecord): boolean {
  let changed = false;
  if (rec.log) { delete rec.log; changed = true; }
  if (rec.cup) { delete rec.cup; changed = true; }
  if (rec.year && !rec.year.years) { rec.year.years = [new Date(rec.year.at).getUTCFullYear()]; rec.year.n = 1; changed = true; }
  return changed;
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

/** From the collection log: its slots filled (the game's own count), the pets on its All Pets page, the champion's cape
 *  and Dizana's quiver. */
export function clogFacts(clog: unknown): Facts {
  if (!isObj(clog)) return {};
  const c = clog as Clog, out: Facts = {};
  if (Number.isInteger(c.count) && (c.count as number) >= 0) out.log = c.count as number;
  const had = hadSet(c);
  const pets = pages(c).find((p) => p.name.toLowerCase().replace(/[^a-z]/g, "") === "allpets");
  if (pets) out.pets = pets.items.filter((id) => had.has(id)).length;
  if (had.has(CHAMPION_CAPE)) out.champ = 1;
  if (had.has(DIZANAS_QUIVER)) out.quiver = 1;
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

/** (12/04/2026, Jace, of mass Nex: "the actual drop rate is much different in mass than it is if you doing small team nex";
 *  then the Hueycoatl and the Nightmare) A boss whose drops are split by contribution counts each kill as its share: the
 *  plugin's `counts.shares` {boss: [kills measured, their shares added up, their pet's]} (BossShare, "Group boss
 *  contribution"). The kills it didn't measure (before the switch, or another computer) count at the measured kills'
 *  average; with none measured, each kill whole, as before. What's counted by which (the OSRS Wiki's pages):
 *  - Nex: every item by the share ("1/43 divided by contribution", Mod Arcane), the Nexling by the pet's (the same).
 *  - The Hueycoatl: the unique table (the wand, the tome, the hide: "individual per player and is scaled by
 *    contribution") by the share, Huberte by the pet's ("scaled by personal contribution"); the splinters, the soiled
 *    pages and the huasca seeds are main-table drops whose quantity scales, not their chance: whole.
 *  - The Nightmare: the uniques by the share (the damage's weighting and the team's second roll), the Little Nightmare
 *    by the pet's (one over the team, up to 5; `team`: the words say it's the team's); the Jar of dreams whole (its page
 *    says nothing of the team).
 *  A boss with shares not named here counts every item by the share. */
export const SHARED: Record<string, { pet?: number[]; whole?: number[]; team?: true }> = {
  Nex: { pet: [26348] },
  Hueycoatl: { pet: [30152], whole: [28924, 30068, 30088] },
  Nightmare: { pet: [24491], whole: [24495], team: true },
};
/** the most a share can be (the Nightmare's second roll, in a big team, takes it a little past a whole kill) */
export const SHARE_MOST = 2;

/** How a boss's item is counted from its shares: by the share, the pet's, or whole. */
export function shareKind(name: string, id?: number): "share" | "pet" | "whole" {
  const t = SHARED[name];
  if (!t || id === undefined) return "share";
  if (t.whole?.includes(id)) return "whole";
  return t.pet?.includes(id) ? "pet" : "share";
}

/** The kills as counted for an item (its id; none, by the share), and the average share (null when none was measured,
 *  or the item's counted whole). */
export function sharedKills(counts: unknown, name: string, kills: number, id?: number): [number, number | null] {
  const sh = isObj(counts) && isObj(counts.shares) ? counts.shares[name] : undefined;
  if (!Array.isArray(sh) || !(typeof sh[0] === "number" && sh[0] > 0) || !(typeof sh[1] === "number" && sh[1] >= 0)) return [kills, null];
  const kind = shareKind(name, id);
  if (kind === "whole") return [kills, null];
  const m = sh[0];
  const sum = kind === "pet" ? Math.min(typeof sh[2] === "number" && sh[2] >= 0 ? sh[2] : sh[1], m) : Math.min(sh[1], m * SHARE_MOST);
  const avg = sum / m;
  return [sum + Math.max(0, kills - m) * avg, avg];
}

/** A driest kept from a boss's kills counted whole, before its shares came (sharedKills): taken away to be worked out
 *  again from the shares, once (its items then carry `share`). A one-off correction of the rule, not a badge lowered
 *  by play: true if it was. */
export function retireUnshared(rec: BadgeRecord, counts: unknown): boolean {
  const sh = isObj(counts) && isObj(counts.shares) ? counts.shares : null;
  if (!sh || !rec.dry?.items?.some((i) => i.share === undefined && i.from.some((f) => Array.isArray(sh[f]) && shareKind(f, i.id) !== "whole"))) return false;
  delete rec.dry;
  return true;
}

/** The driest the player is now for an item of their log they haven't had (above), with the items at it; null when the
 *  log isn't one read whole, or nothing's been killed that drops a missing item. */
/** The boss kills the hiscores (or Wise Old Man) ranked at a logout, by metric, with the name they gave it (witness.ts's
 *  killsFromHiscores): read for bone dry, so kills from before the plugin count too (12/16/2026). */
export type HiKills = Record<string, [number, string]>;

/** The kills for a metric: the game's chat count (killsFor), or the hiscores' where that's more, under the chat's name
 *  where there is one (shares and the page's words go by it). */
export function bossKills(counts: unknown, hi: HiKills | null | undefined, metric: string): [number, string] | null {
  const k = killsFor(counts, metric);
  const h = hi ? (hi[metric] || hi["the_" + metric] || hi[metric.replace(/^the_/, "")]) : undefined;
  if (!Array.isArray(h) || !(typeof h[0] === "number" && h[0] > (k ? k[0] : 0))) return k;
  return [h[0], k ? k[1] : String(h[1])];
}

/** Drops that come one after another (12/16/2026, Jace, of the Alchemical Hydra: "you don't get the heart and fang
 *  unless you continue to hold onto the eye- they drop incrementally/sequentially"). Only the next piece of a set can
 *  drop, so only it can be dry: the first missing in the set's order, or any missing where there's no order. Its
 *  kills count from day one while none of the set is had; once a piece is, the kills since it came aren't known, so
 *  they count from when the relay first saw it had (`DrySince`), and nothing before. The OSRS Wiki's words: the
 *  Hydra's "eye, fang and finally heart", each 1/181; Araxxor's halberd, "any halberd piece is 1/200" and "previous
 *  piece(s) need to be in inventory or bank". The abyssal bludgeon's pieces come from the Unsired, not a boss's kills,
 *  so they aren't here. */
export const DRY_SETS: readonly { metric: string; ids: readonly number[]; ordered: boolean }[] = [
  { metric: "alchemical_hydra", ids: [22973, 22971, 22969], ordered: true }, // hydra's eye, fang, heart
  { metric: "araxxor", ids: [29790, 29792, 29794], ordered: false }, // the noxious point, blade and pommel
];
/** For each set part-had, the pieces had and the kills when the relay first saw them so (storage "dry-since"). */
export type DrySince = Record<string, { had: number[]; kills: number }>;

/** A set's pieces had, and the pieces that can come next. */
function setNext(set: (typeof DRY_SETS)[number], had: Set<number>): { got: number[]; next: number[] } {
  const got = set.ids.filter((id) => had.has(id)), missing = set.ids.filter((id) => !had.has(id));
  return { got, next: set.ordered ? missing.slice(0, 1) : missing };
}

/** The kills each part-had set's next piece counts from, kept on from `since` while its pieces had stay the same and
 *  taken now when they change (none taken without a kill count); and whether anything changed. */
export function drySince(counts: unknown, clog: unknown, hi: HiKills | null | undefined, since: DrySince | null | undefined): [DrySince, boolean] {
  const out: DrySince = {}, was = since || {};
  if (!isObj(clog) || !pages(clog as Clog).length) return [{ ...was }, false];
  const had = hadSet(clog);
  let changed = false;
  for (const set of DRY_SETS) {
    const { got, next } = setNext(set, had), w = was[set.metric];
    if (!got.length || !next.length) { if (w) changed = true; continue; }
    if (w && w.had.length === got.length && w.had.every((id) => got.includes(id))) { out[set.metric] = w; continue; }
    const k = bossKills(counts, hi, set.metric);
    if (!k) { if (w) changed = true; continue; }
    out[set.metric] = { had: got, kills: k[0] };
    changed = true;
  }
  return [out, changed];
}

export function dryFact(counts: unknown, clog: unknown, rates: Record<string, Record<string, number>>, hi?: HiKills | null, since?: DrySince | null): { n: number; items: DryItem[] } | null {
  if (!isObj(clog)) return null;
  const c = clog as Clog, ps = pages(c);
  if (!ps.length) return null;
  const had = hadSet(c), inLog = new Set<number>();
  for (const p of ps) for (const id of p.items) inLog.add(id);
  const names = isObj(c.names) ? c.names : {}, nameOf = (id: number) => (typeof names[id] === "string" ? (names[id] as string) : "item " + id);
  type Lam = { x: number; from: string[]; kills: number; share?: number; team?: true; after?: string[] };
  const lam = new Map<number, Lam>();
  for (const [metric, items] of Object.entries(rates)) {
    if (CLUE_METRIC.test(metric)) continue; // (bosses only)
    let k: [number, string] | null | undefined;
    for (const [sid, p] of Object.entries(items)) {
      const id = +sid;
      if (!(p > 0 && p < 0.5) || had.has(id) || !inLog.has(id)) continue;
      // (a set's piece: only the next, and once a piece is had, only the kills since the relay saw it so; DRY_SETS)
      const set = DRY_SETS.find((t) => t.metric === metric && t.ids.includes(id)), sn = set ? setNext(set, had) : null;
      if (sn && !sn.next.includes(id)) continue;
      const base = sn && sn.got.length ? since?.[metric] : undefined;
      if (sn && sn.got.length && !(base && base.had.length === sn.got.length && base.had.every((g) => sn.got.includes(g)))) continue;
      if (k === undefined) k = bossKills(counts, hi, metric);
      if (!k) break;
      const e: Lam = lam.get(id) || { x: 0, from: [], kills: 0 };
      if (sn && base) {
        const after = Math.max(0, k[0] - base.kills);
        e.x += after * p;
        if (!e.from.includes(k[1])) { e.from.push(k[1]); e.kills += after; }
        e.after = sn.got.map(nameOf);
        lam.set(id, e);
        continue;
      }
      const [counted, avg] = sharedKills(counts, k[1], k[0], id);
      e.x += counted * p;
      if (avg !== null) e.share = Math.round(avg * 10000) / 10000;
      if (avg !== null && SHARED[k[1]]?.team && shareKind(k[1], id) === "pet") e.team = true;
      if (!e.from.includes(k[1])) { e.from.push(k[1]); e.kills += k[0]; }
      lam.set(id, e);
    }
  }
  let top = 0;
  for (const e of lam.values()) top = Math.max(top, tenth(e.x));
  if (!(top > 0)) return null;
  const items = [...lam.entries()].filter(([, e]) => tenth(e.x) === top).sort((a, b) => b[1].x - a[1].x || a[0] - b[0]).slice(0, DRY_ITEMS)
    .map(([id, e]) => ({ id, name: nameOf(id), from: e.from, kills: e.kills, ...(e.share !== undefined ? { share: e.share } : {}), ...(e.team ? { team: true as const } : {}), ...(e.after ? { after: e.after } : {}) }));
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

/** A kept driest that named a piece of a set counted against every kill (before DRY_SETS, 12/16/2026: the Hydra's fang
 *  and heart beside its eye), taken away to be worked out again: true if it was. A one-off correction of the rule, not
 *  a badge lowered by play; run once (the channel's "dry-sets"). */
export function retireSets(rec: BadgeRecord): boolean {
  if (!rec.dry?.items?.some((i) => !i.got && DRY_SETS.some((t) => t.ids.includes(i.id)))) return false;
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
    if (k && k.n > 0) out[id] = { n: k.n, at: k.at, ...(k.items && k.items.length ? { items: k.items.map((i) => ({ ...i, from: i.from.slice(), ...(i.after ? { after: i.after.slice() } : {}) })) } : {}), ...(k.years ? { years: k.years.slice() } : {}) };
  }
  return out;
}
