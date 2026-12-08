// How someone plays, not how much (12/06/2026, ghillie: "i've always enjoyed titles and badges in my favorite games …
// fun badges that aren't directly tied to in-game stats … tongue in cheek about it but not too to where it feels loathing";
// the design canvas "Outside: titles, badges and the home chatbox"). The new badges and the titles, worked out from what
// the relay already gets: each fight's start, kill times and trip (fights.ts), the sessions (summary.ts), the Array's
// feed (who fought what, when) and the stars found first (stars.ts). Nothing new is asked of the plugin. The page owner's
// time zone (for the small hours) comes from their own browser as they arrange their page, and is never shown.
//
// The badges (badges.ts keeps them, only ever raised; the page draws each on its ladder of the game's own items):
//   night      kills begun between midnight and 5 in the morning, the owner's own time (counted once their page has
//              told the relay its time zone)
//   second     trips whose fastest kill came after the 5th (warming up instead of wearing out; 25th until 12/08/2026,
//              when ghillie: "a lot of people log in to do a boss but don't do 25 kills in one sitting")
//   metro      the longest run of kills in a row, one boss, each within METRO_S of the one before (steady, not fast)
//   fresh      days off between sessions, added up (a break is something you collect)
//   away       the longest break between two sessions, in days (for the titles; not drawn)
//   neighbour  times another page on the Array fought the same boss within the same hour, each page, boss and hour once
//   stars      crashed stars found first, with the credit asked for
//
// The titles (TITLES): each from the badges record alone, so a title once had is never lost. The owner wears one, before
// or after the name (keep.ts's layout "title"); worn, it shows on the card and beside their lines in the aether.
//
// Each part can go on its own: a badge id taken out of PLAY_IDS (and badges.ts's BADGE_IDS) stops being counted; a title
// taken out of TITLES stops being offered (a page wearing it shows the name alone). Imports nothing, so node runs its tests
// (test/playstyle_test.mts).

export const PLAY_IDS = ["night", "second", "metro", "fresh", "away", "neighbour", "stars"] as const;
export type PlayId = (typeof PLAY_IDS)[number];

/** the small hours: a kill begun from midnight to this hour, the owner's own time */
export const NIGHT_END = 5;
/** a trip's kill past this one that beats every kill before it is its second wind */
export const SECOND_AFTER = 5;
/** kills in a row within this many seconds of the one before are steady */
export const METRO_S = 3;
/** a neighbour's fight: the same boss begun within this long */
export const NEAR_MS = 3_600_000;
/** neighbours remembered (page, boss and hour), so each counts once */
export const NEAR_KEPT = 300;
/** trips remembered for their second wind */
export const TRIPS_KEPT = 4;
const DAY = 86_400_000;

export interface PlayState {
  trips: { id: string; best: number; wind?: true }[];
  metro?: { foe: string; last: number; run: number };
  near: string[];
}
export const freshState = (): PlayState => ({ trips: [], near: [] });

export function readState(v: unknown): PlayState {
  const s = freshState();
  if (!v || typeof v !== "object") return s;
  const o = v as Record<string, unknown>;
  if (Array.isArray(o.trips)) s.trips = (o.trips as PlayState["trips"]).filter((t) => t && typeof t.id === "string" && typeof t.best === "number").slice(-TRIPS_KEPT);
  if (o.metro && typeof o.metro === "object") {
    const m = o.metro as PlayState["metro"];
    if (m && typeof m.foe === "string" && typeof m.last === "number" && typeof m.run === "number") s.metro = m;
  }
  if (Array.isArray(o.near)) s.near = (o.near as unknown[]).filter((k): k is string => typeof k === "string").slice(-NEAR_KEPT);
  return s;
}

/** A game time as written ("1:48", "28:28.80", "1:02:03") in seconds; NaN if it isn't one. */
export function seconds(time: string): number {
  if (typeof time !== "string" || !/^\d{1,3}(?::\d{2}){1,2}(?:\.\d{1,3})?$/.test(time)) return NaN;
  return time.split(":").reduce((a, p) => a * 60 + parseFloat(p), 0);
}

/** The hour of the day at `at` (unix ms) for a time zone `tz` minutes ahead of UTC (JavaScript's getTimezoneOffset is
 *  the other way round: the page sends -getTimezoneOffset()). */
export function localHour(at: number, tz: number): number {
  return new Date(at + tz * 60_000).getUTCHours();
}

/** A time zone as the page sent it: whole minutes, -14 h to +14 h; null if not. */
export function readTz(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= -840 && v <= 840 ? v : null;
}

export interface PlayFight {
  foe: string;
  label?: string;
  at: number;
  died?: boolean;
  glimpse?: unknown;
  times?: { time: string; by?: string }[];
  trip?: { id: string; no: number };
}

/** A fight put up: what it adds. `bump`: badges one more each; `raise`: badges to at least these. The state's changed in
 *  place. A glimpse or a death counts for nothing here. */
export function fromFight(s: PlayState, f: PlayFight, tz: number | null): { bump: PlayId[]; raise: Partial<Record<PlayId, number>> } {
  const out: { bump: PlayId[]; raise: Partial<Record<PlayId, number>> } = { bump: [], raise: {} };
  if (f.glimpse || f.died || !Number.isFinite(f.at)) return out;
  if (tz !== null && localHour(f.at, tz) < NIGHT_END) out.bump.push("night");
  const k = f.times && f.times.length ? f.times[f.times.length - 1] : null, t = k ? seconds(k.time) : NaN;
  const foe = String(f.label || f.foe || "").trim().toLowerCase();
  // (the second wind: a trip's kill past the 5th faster than every kill before it in the trip; each trip once)
  if (f.trip && Number.isFinite(t)) {
    let trip = s.trips.find((x) => x.id === f.trip!.id);
    if (!trip) {
      trip = { id: f.trip.id, best: t };
      s.trips.push(trip);
      if (s.trips.length > TRIPS_KEPT) s.trips.shift();
    } else {
      if (f.trip.no > SECOND_AFTER && t < trip.best && !trip.wind) { trip.wind = true; out.bump.push("second"); }
      trip.best = Math.min(trip.best, t);
    }
  }
  // (steadiness: the run of this boss's kills, each within METRO_S of the last)
  if (Number.isFinite(t) && foe) {
    const m = s.metro;
    if (m && m.foe === foe && Math.abs(t - m.last) <= METRO_S) { m.run++; m.last = t; }
    else s.metro = { foe, last: t, run: 1 };
    if (s.metro!.run > 1) out.raise.metro = s.metro!.run;
  }
  return out;
}

/** The Array's other pages that fought this boss within NEAR_MS of this fight, from the feed (fights.ts's FeedFight
 *  list); new ones only (each page, boss and hour once, remembered in the state). */
export function neighbours(s: PlayState, channel: string, f: { at: number; boss: string }, feed: { channel: string; at: number; boss: string }[]): string[] {
  const hour = Math.floor(f.at / NEAR_MS), out: string[] = [];
  for (const e of feed) {
    if (e.channel === channel || e.boss !== f.boss || Math.abs(e.at - f.at) > NEAR_MS) continue;
    const key = e.channel + "|" + f.boss + "|" + hour;
    if (s.near.includes(key) || out.includes(e.channel)) continue;
    s.near.push(key);
    out.push(e.channel);
  }
  if (s.near.length > NEAR_KEPT) s.near = s.near.slice(-NEAR_KEPT);
  return out;
}

/** A new session begun at `now` after one that ended at `ended`: the whole days off between them (0 within a day). */
export function daysOff(ended: number | undefined, now: number): number {
  if (!ended || !(now > ended)) return 0;
  return Math.floor((now - ended) / DAY);
}

// ---- the titles ----

export interface Title { id: string; name: string; place: "pre" | "post"; badge: PlayId | string; need: number; how: string }
/** Each from one badge's kept count. place: where it sits by default, before the name or after it. */
export const TITLES: Title[] = [
  { id: "night", name: "Night Shift", place: "pre", badge: "night", need: 50, how: "50 kills between midnight and 5, your time" },
  { id: "patient", name: "the Patient", place: "post", badge: "dry", need: 2, how: "a drop at last, past twice its rate" },
  // (Stargazer, first to find 10 crashed stars: left out, 12/06/2026: the Plugin Hub's plugin doesn't report stars, so
  // nobody on the Hub could earn it; the stars badge still counts for the whole plugin's players)
  { id: "second", name: "Second Wind", place: "pre", badge: "second", need: 1, how: "a trip's fastest kill, after its 5th" },
  { id: "metro", name: "the Metronome", place: "post", badge: "metro", need: 10, how: "10 kills in a row within 3 s of each other" },
  { id: "rested", name: "the Well Rested", place: "post", badge: "away", need: 7, how: "a week away, then back" },
  { id: "home", name: "Homecoming", place: "pre", badge: "away", need: 30, how: "back after a month away" },
  { id: "neighbour", name: "Neighbourly", place: "pre", badge: "neighbour", need: 5, how: "the same boss in the same hour as another page, 5 times" },
];
export const TITLE_IDS = TITLES.map((t) => t.id);

type Rec = Record<string, { n: number; items?: { got?: true }[] } | undefined>;

/** How far a page is along a title: [have, need]. The Patient asks for a dry item had at last, at twice its rate. */
function along(rec: Rec, t: Title): number {
  const k = rec[t.badge];
  if (!k) return 0;
  if (t.id === "patient") return k.items && k.items.some((i) => i.got) ? k.n : 0;
  return k.n;
}

/** The titles a record has, and those it's on its way to (with how far): every title, in TITLES's order. */
export function titlesOf(rec: Rec | undefined): { id: string; have: number; need: number; got?: true }[] {
  const r = rec || {};
  return TITLES.map((t) => {
    const have = Math.min(along(r, t), t.need);
    return { id: t.id, have: Math.floor(have * 10) / 10, need: t.need, ...(have >= t.need ? { got: true as const } : {}) };
  });
}

/** The title worn, as the layout names it ({id, place?}), if the record has it: its words and where they go; else null. */
export function worn(rec: Rec | undefined, choice: unknown): { name: string; place: "pre" | "post" } | null {
  if (!choice || typeof choice !== "object") return null;
  const c = choice as { id?: unknown; place?: unknown };
  const t = TITLES.find((x) => x.id === c.id);
  if (!t || !titlesOf(rec).some((x) => x.id === t.id && x.got)) return null;
  return { name: t.name, place: c.place === "pre" || c.place === "post" ? c.place : t.place };
}
