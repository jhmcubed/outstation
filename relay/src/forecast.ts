// Intel and forecasts (12/06/2026, ghillie: "yes build intel plus forecasts to start with, and forecasts could be its own
// stone with a hit or miss like the draught has gz"). The front page's forecasts stone: the relay forecasts a page's
// driest (badges.ts's dryFact, the drought's own item) as "<page> gets <item> within <n> kills", with the odds its rate
// gives; pages call it HIT or MISS with intel; the page's own game settles it, never a person: the item in its log is a
// HIT, its kills past the mark a MISS.
//
// Intel is earned only, never bought or cashed out (a game, not gambling, and clear of Jagex's rules): INTEL_START to begin,
// FIGHT_INTEL for each new fight put up (FIGHT_INTEL_DAY a day at most; every fight still goes up whatever the count), and a
// forecast called right. It's spent on cosmetics (later); for now it's staked on calls.
//
// Where it all lives: the forecast's facts in its page's channel object (meta.forecast: it alone knows its kills and log,
// so it alone settles), the open forecasts, the calls and the ledger in the Directory (one row each, "forecasts" and
// "intel"), carried to the front page in the globe's one read (no request of its own). A call comes in on the aether's
// socket, which already knows the page by its key. A page that asks not to be forecast (meta.forecastOff) isn't, and its
// open one is called off, every stake given back.
//
// Imports nothing, so node runs its tests (test/forecast_test.mts).

export const INTEL_START = 100;
export const FIGHT_INTEL = 1;
export const FIGHT_INTEL_DAY = 50;
/** one call stakes this; calling the same side again adds as much, up to CALL_MOST on one forecast */
export const CALL_STAKE = 10;
export const CALL_MOST = 100;
/** a right call's thanks on top of its share of the other side's stakes */
export const WIN_BONUS = 5;
/** calls close this long after a forecast opens (its kills keep counting) */
export const CALL_HOURS = 24;
/** a forecast nobody's kills settle in this long is called off, every stake back */
export const FORECAST_DAYS = 30;
export const OPEN_MOST = 40, SHOWN = 8, SETTLED_KEPT = 12, SETTLED_SHOWN = 5;
const HOUR = 3_600_000, DAY = 86_400_000;

export type Side = "hit" | "miss";
/** What the page's channel object keeps (meta.forecast) and tells the Directory. */
export interface Forecast { id: string; channel: string; item: string; itemId: number; from: string[]; start: number; target: number; odds: number; at: number }
export interface Call { ch: string; side: Side; n: number }
export interface Open extends Forecast { calls: Call[] }
export interface Settled { id: string; channel: string; item: string; start: number; target: number; odds: number; side: Side | "off"; at: number; kills?: number; right: number; paid: number }
export interface Book { open: Open[]; settled: Settled[] }
export interface Purse { n: number; day: string; today: number; off?: true }
export type Ledger = Record<string, Purse>;

/** A round number of kills: 1, 2 or 5 of a power of ten, the nearest at or past n. */
export function niceKills(n: number): number {
  if (!(n > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(n)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= n - 1e-9) return Math.round(m * p);
  return Math.round(10 * p);
}

/** The window: the kills by which it's an even chance at this rate, rounded; and the odds within it. */
export function windowFor(p: number): { n: number; odds: number } {
  const half = Math.log(0.5) / Math.log(1 - Math.min(Math.max(p, 1e-7), 0.5));
  const n = niceKills(half);
  return { n, odds: Math.round((1 - Math.pow(1 - p, n)) * 100) };
}

/** A new forecast for a page's driest item: `kills` its kills so far at the bosses it drops from, `x` the drops those kills
 *  should have brought (dryFact's n), so the rate is x / kills. Null if there's nothing to forecast. */
export function makeForecast(channel: string, item: { id: number; name: string; from: string[]; kills: number }, x: number, now: number): Forecast | null {
  if (!(item.kills > 0) || !(x > 0) || !item.from.length) return null;
  const { n, odds } = windowFor(x / item.kills);
  return { id: channel + "-" + now.toString(36), channel, item: item.name.slice(0, 60), itemId: item.id, from: item.from.slice(0, 4), start: item.kills, target: item.kills + n, odds, at: now };
}

/** Kills at the forecast's bosses now (the game's kept counts, as badges.ts's killsFor names them). */
export function killsNow(counts: unknown, from: string[]): number {
  const k = counts && typeof counts === "object" ? (counts as { kills?: unknown }).kills : null;
  if (!k || typeof k !== "object") return 0;
  let n = 0;
  for (const name of from) { const v = (k as Record<string, unknown>)[name]; if (typeof v === "number" && v > 0) n += v; }
  return n;
}

/** How a forecast stands: "hit" (the item came), "miss" (its kills passed the mark), or null (still open). */
export function outcome(f: Forecast, kills: number, had: boolean): Side | null {
  if (had) return "hit";
  if (kills >= f.target) return "miss";
  return null;
}

export function readForecast(v: unknown): Forecast | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const ok = typeof o.id === "string" && o.id.length <= 100 && typeof o.channel === "string" && /^[A-Za-z0-9_.~-]{1,64}$/.test(o.channel)
    && typeof o.item === "string" && typeof o.itemId === "number" && Array.isArray(o.from) && o.from.every((f) => typeof f === "string")
    && typeof o.start === "number" && typeof o.target === "number" && o.target > o.start && typeof o.odds === "number" && typeof o.at === "number";
  if (!ok) return null;
  return { id: o.id as string, channel: o.channel as string, item: (o.item as string).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 60), itemId: o.itemId as number,
    from: (o.from as string[]).slice(0, 4).map((f) => f.slice(0, 60)), start: o.start as number, target: o.target as number, odds: Math.max(0, Math.min(100, Math.round(o.odds as number))), at: o.at as number };
}

// ---- the ledger ----

const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);

/** A page's purse, begun with INTEL_START the first time it's asked for. */
export function purse(l: Ledger, ch: string, now: number): Purse {
  let p = l[ch];
  if (!p) p = l[ch] = { n: INTEL_START, day: dayOf(now), today: 0 };
  if (p.day !== dayOf(now)) { p.day = dayOf(now); p.today = 0; }
  return p;
}

/** A new fight put up: FIGHT_INTEL, up to FIGHT_INTEL_DAY a day. True if it earned. */
export function earnFight(l: Ledger, ch: string, now: number): boolean {
  const p = purse(l, ch, now);
  if (p.today >= FIGHT_INTEL_DAY) return false;
  p.today += FIGHT_INTEL;
  p.n += FIGHT_INTEL;
  return true;
}

// ---- the book ----

/** A page's new forecast in (its old one, if any, called off first: stakes back). */
export function openPut(b: Book, l: Ledger, f: Forecast, now: number): void {
  const had = b.open.find((o) => o.channel === f.channel);
  if (had) settle(b, l, had.id, "off", now);
  if (b.open.some((o) => o.id === f.id)) return;
  b.open.push({ ...f, calls: [] });
  // (too many: the oldest called off)
  while (b.open.length > OPEN_MOST) settle(b, l, b.open[0].id, "off", now);
}

/** A page calls a forecast: CALL_STAKE more on one side. The page itself can't call its own; calls close CALL_HOURS
 *  after it opens; a page sticks to the side it first called. Answers what it now has staked, or why not. */
export function call(b: Book, l: Ledger, ch: string, id: string, side: Side, now: number): { staked: number; side: Side; intel: number } | { no: string } {
  const f = b.open.find((o) => o.id === id);
  if (!f) return { no: "that forecast is settled" };
  if (f.channel === ch) return { no: "not your own forecast" };
  if (now - f.at > CALL_HOURS * HOUR) return { no: "calls on it have closed" };
  const p = purse(l, ch, now);
  let c = f.calls.find((x) => x.ch === ch);
  if (c && c.side !== side) return { no: "you called it " + c.side.toUpperCase() };
  if (c && c.n >= CALL_MOST) return { no: "staked as much as one call can" };
  if (p.n < CALL_STAKE) return { no: "not enough intel" };
  if (!c) { c = { ch, side, n: 0 }; f.calls.push(c); }
  c.n += CALL_STAKE;
  p.n -= CALL_STAKE;
  return { staked: c.n, side, intel: p.n };
}

/** A forecast settled ("off": called off, every stake back): the side that called it right shares the other side's
 *  stakes by what each staked, its own back, and WIN_BONUS each. Nobody right: the stakes are lost to the drop table. */
export function settle(b: Book, l: Ledger, id: string, side: Side | "off", now: number, kills?: number): Settled | null {
  const i = b.open.findIndex((o) => o.id === id);
  if (i < 0) return null;
  const [f] = b.open.splice(i, 1);
  let right = 0, paid = 0;
  if (side === "off") {
    for (const c of f.calls) purse(l, c.ch, now).n += c.n;
  } else {
    const win = f.calls.filter((c) => c.side === side), lose = f.calls.filter((c) => c.side !== side);
    const pot = lose.reduce((a, c) => a + c.n, 0), staked = win.reduce((a, c) => a + c.n, 0);
    for (const c of win) {
      const got = c.n + Math.floor(pot * c.n / staked) + WIN_BONUS;
      purse(l, c.ch, now).n += got;
      paid += got - c.n;
    }
    right = win.length;
  }
  const s: Settled = { id: f.id, channel: f.channel, item: f.item, start: f.start, target: f.target, odds: f.odds, side, at: now, ...(kills !== undefined ? { kills } : {}), right, paid };
  if (side !== "off") b.settled = [s, ...b.settled].slice(0, SETTLED_KEPT);
  return s;
}

/** Forecasts nobody's kills settled in FORECAST_DAYS: called off. */
export function expire(b: Book, l: Ledger, now: number): boolean {
  const old = b.open.filter((o) => now - o.at > FORECAST_DAYS * DAY);
  for (const o of old) settle(b, l, o.id, "off", now);
  return old.length > 0;
}

/** What the globe's read hands out: the open list's pages' newest SHOWN, each with its two sides' stakes (never who), and
 *  the last SETTLED_SHOWN settled. */
export function shown(b: Book, open: Set<string>, now: number) {
  return {
    open: b.open.filter((o) => open.has(o.channel)).sort((a, z) => z.at - a.at).slice(0, SHOWN).map((o) => ({
      id: o.id, page: o.channel, item: o.item, boss: o.from[0], start: o.start, target: o.target, odds: o.odds,
      closes: o.at + CALL_HOURS * HOUR, hit: o.calls.filter((c) => c.side === "hit").reduce((a, c) => a + c.n, 0),
      miss: o.calls.filter((c) => c.side === "miss").reduce((a, c) => a + c.n, 0), callers: o.calls.length,
    })),
    settled: b.settled.filter((s) => open.has(s.channel)).slice(0, SETTLED_SHOWN).map((s) => ({ id: s.id, page: s.channel, item: s.item, start: s.start, target: s.target, odds: s.odds, side: s.side, at: s.at, ...(s.kills !== undefined ? { kills: s.kills } : {}), right: s.right })),
    now,
  };
}

/** What a page's own sees (asked on its aether socket): its intel, whether it's forecast, and its calls on what's open. */
export function mine(b: Book, l: Ledger, ch: string, now: number) {
  const p = purse(l, ch, now);
  const calls: Record<string, { side: Side; n: number }> = {};
  for (const o of b.open) { const c = o.calls.find((x) => x.ch === ch); if (c) calls[o.id] = { side: c.side, n: c.n }; }
  return { intel: p.n, ...(p.off ? { off: true } : {}), calls };
}

/** The aether's line for a forecast settled. */
export function settledLine(s: Settled): string {
  const said = s.side === "hit"
    ? "HIT: " + s.channel + " got " + s.item + (s.kills ? " at " + s.kills + " kills" : "") + ", inside " + s.target
    : "MISS: " + s.channel + " passed " + s.target + " kills without " + s.item;
  return "the forecast came in. " + said + " (" + s.odds + "% odds). " + (s.right === 1 ? "1 page called it" : s.right + " pages called it");
}
