// A session's summary (11/06/2026, a stream's; since 12/04/2026 a session's, logged in to logged out): what the player's
// done, the same for every viewer and late joiner, kept once they've logged out as the recap (ended), carried on by a
// quick return. Its rules, apart from the channel that keeps it so they can be tested (test/summary_test.mts): fold (one
// field report in), heard (what a game message from the plugin does: logs in, carries on, logs out, and the kills and
// levels it says, against those at the login), streamOn and streamOff (a stream's, for a channel the plugin's never
// been heard on), and archive (the sessions before, kept).
//
// (12/04/2026, Jace: "i started and stopped my livestream in the outstation app client and it looks like it made my
// current session stuff … disappear"; "maybe a session should mean logged in? i rarely stream at the moment, and i feel
// like others would benfit from it too if it was based on events that happened while logged in"; "and maybe it shouldnt
// be cleared out permanently everytime they log out". A session now runs from a login to a logout, a login within 15
// minutes of the logout carrying it on (a world hop, a disconnect); its kills and levels are the plugin's counts against
// those at the login, exact where the field reports tell a kill count only every 25; and one that's ended, with
// something in it, is kept among the last SESSIONS_KEPT when a new one begins.)
export const SUMMARY_GAP = 15 * 60_000, SUMMARY_PETS = 5, SESSIONS_KEPT = 30;
// a session still open whose plugin's said nothing for this long ended when it was last heard (the game closed without a
// logout): as long as the Hub's plugin may go between posts (PRESENCE_FRESH_MS, 70 minutes)
export const SESSION_STALE = 70 * 60_000;
// (the plugin's last word kept at most once a minute: what says when a session that never logged out ended)
const SEEN_EVERY = 60_000;
export interface Summary {
  since: number; ended?: number; boss?: string;
  kc?: Record<string, { name: string; first: number; last: number; pb?: boolean }>;
  loot?: number; best?: { name: string; value: number; id?: number };
  levels?: Record<string, number>; total?: number;
  log?: { item?: string; id?: number; done?: number; total?: number };
  pets?: string[];
  // (the relay's own, never sent: the kill counts and real levels at the login, keys lowercased; when the plugin was
  // last heard in it)
  base?: { kills?: Record<string, number>; levels?: Record<string, number> };
  seen?: number;
}
// a summary with nothing in it (a stream that began and ended with no report it could read)
export function summaryEmpty(sm: Summary): boolean {
  return !sm.kc && !sm.loot && !sm.levels && !sm.log && !(sm.pets && sm.pets.length);
}
// One field report into a summary: false when it isn't one a summary reads.
export function fold(sm: Summary, report: any): boolean {
  const d = report && report.data;
  if (!d || typeof d !== "object") return false;
  const kind = report.type;
  if (kind === "KILL_COUNT" && d.boss && Number.isInteger(d.count)) {
    const k = (sm.kc = sm.kc || {});
    const key = String(d.boss).toLowerCase();
    const b = (k[key] = k[key] || { name: d.boss, first: d.count - 1, last: d.count });
    b.last = Math.max(b.last, d.count);
    if (d.pb) b.pb = true;
    sm.boss = d.boss;
  } else if (kind === "LOOT" && Number.isInteger(d.value) && d.value > 0) {
    sm.loot = (sm.loot || 0) + d.value;
    for (const i of d.items || []) {
      const v = (i.quantity || 0) * (i.price || 0);
      if (v > (sm.best ? sm.best.value : 0)) sm.best = i.id ? { name: i.name, value: v, id: i.id } : { name: i.name, value: v };
    }
  } else if (kind === "LEVEL" && d.skills && typeof d.skills === "object") {
    sm.levels = Object.assign(sm.levels || {}, d.skills);
    if (d.total) sm.total = d.total;
  } else if (kind === "COLLECTION" && d.total) {
    const log: any = {};
    for (const k of ["item", "id", "done", "total"]) if (d[k] !== undefined && d[k] !== null) log[k] = d[k];
    sm.log = log;
  } else if (kind === "PET" && d.pet) {
    sm.pets = (sm.pets || []).slice(-(SUMMARY_PETS - 1)).concat([d.pet]);
  } else return false;
  return true;
}

// a summary as it's sent and kept among the sessions before: without the relay's own parts
export function shown(sm: Summary): Summary {
  const { base: _b, seen: _s, ...rest } = sm;
  return rest;
}

// the sessions before: an ended one with something in it, first; the last SESSIONS_KEPT
export function archive(sessions: Summary[], sm: Summary | null | undefined): Summary[] {
  if (!sm || summaryEmpty(sm)) return sessions;
  return [shown(sm), ...sessions].slice(0, SESSIONS_KEPT);
}

// What the game's kept state says (the kills as the game's chat last said each, the skills' [real, boosted, xp])
export interface Said { counts?: { kills?: Record<string, number> } | null; skills?: Record<string, number[]> | null }
function killsOf(g: Said): Record<string, [string, number]> | null {
  const k = g.counts && g.counts.kills;
  if (!k || typeof k !== "object") return null;
  const out: Record<string, [string, number]> = {};
  for (const [name, n] of Object.entries(k)) if (Number.isInteger(n)) out[name.toLowerCase()] = [name, n];
  return out;
}
function levelsOf(g: Said): Record<string, number> | null {
  if (!g.skills || typeof g.skills !== "object") return null;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(g.skills)) if (Array.isArray(v) && Number.isInteger(v[0])) out[k] = v[0];
  return out;
}
function startFrom(now: number, g: Said): Summary {
  const sm: Summary = { since: now, seen: now, base: {} };
  const k = killsOf(g), l = levelsOf(g);
  if (k) sm.base!.kills = Object.fromEntries(Object.entries(k).map(([key, [, n]]) => [key, n]));
  if (l) sm.base!.levels = l;
  return sm;
}
// the kills and levels since the login, from the game's state now; true when what's shown changed
function readGame(sm: Summary, g: Said): boolean {
  const base = (sm.base = sm.base || {});
  let changed = false;
  const k = killsOf(g);
  if (k) {
    if (!base.kills) base.kills = Object.fromEntries(Object.entries(k).map(([key, [, n]]) => [key, n]));
    else for (const [key, [name, n]] of Object.entries(k)) {
      // (a boss the game hadn't said at the login: its first kill, now)
      const from = base.kills[key] ?? n - 1;
      if (n <= from) continue;
      const kc = (sm.kc = sm.kc || {}), had = kc[key];
      if (had && had.last >= n && had.first <= from) continue;
      kc[key] = { ...(had || {}), name: had ? had.name : name, first: Math.min(from, had ? had.first : from), last: Math.max(n, had ? had.last : n) };
      if (!had || had.last < n) sm.boss = kc[key].name;
      changed = true;
    }
  }
  const l = levelsOf(g);
  if (l) {
    if (!base.levels) base.levels = l;
    else {
      let up = false;
      for (const [skill, lv] of Object.entries(l)) {
        const from = base.levels[skill];
        if (from === undefined || lv <= from || (sm.levels && sm.levels[skill] === lv)) continue;
        sm.levels = { ...(sm.levels || {}), [skill]: lv };
        up = true;
      }
      if (up) {
        sm.total = Object.values(l).reduce((a, b) => a + b, 0);
        changed = true;
      }
    }
  }
  return changed;
}

/** A game message from the plugin (its kept state after it, and whether it was a logout): the session it's in, the one
 *  it ended for the sessions before (archived), whether what's shown changed (tell) and whether to keep it (save). */
export function heard(sm: Summary | null | undefined, now: number, g: Said, off: boolean, before: Summary[] = []):
    { summary: Summary | null; archived?: Summary; tell: boolean; save: boolean } {
  if (off) {
    if (!sm || sm.ended) return { summary: sm || null, tell: false, save: false };
    sm.ended = now;
    delete sm.seen;
    return { summary: sm, tell: true, save: true };
  }
  let archived: Summary | undefined, tell = false, save = false;
  if (sm && !sm.ended && sm.seen !== undefined && now - sm.seen > SESSION_STALE) {
    sm.ended = sm.seen; // (the game closed without a logout: it ended when last heard)
    delete sm.seen;
  }
  if (!sm || (sm.ended && now - sm.ended > SUMMARY_GAP)) {
    archived = sm || undefined;
    sm = startFrom(now, g);
    floorKills(sm, archived ? [archived, ...before] : before);
    tell = save = true;
  } else if (sm.ended) {
    delete sm.ended; // (back within 15 minutes: the same session)
    sm.seen = now;
    tell = save = true;
  }
  if (readGame(sm, g)) tell = save = true;
  if (sm.seen === undefined || now - sm.seen >= SEEN_EVERY) { sm.seen = now; save = true; }
  return { summary: sm, archived, tell, save };
}

/** A new session's kill counts at the login never below where an earlier session left them (12/05/2026, Jace of his own
 *  page: "the nex kc and + amounts don't make sense to me"). The game's kept counts can lag behind (the plugin's, as
 *  its chat last said them): his session after one that ended at Nex 300 began from 289, and credited the 17 kills
 *  between them to the new one, in which he killed nothing. */
export function floorKills(sm: Summary, before: Summary[]): void {
  const base = (sm.base = sm.base || {});
  for (const b of before) for (const [key, k] of Object.entries(b.kc || {})) {
    if (!Number.isInteger(k.last)) continue;
    base.kills = base.kills || {};
    if (base.kills[key] === undefined || base.kills[key] < k.last) base.kills[key] = k.last;
  }
}

/** A recorded encounter's kill count into the session it was fought in (12/05/2026): exact for every kill, where Dink
 *  tells one only every so many and the game's kept counts can lag. False when it isn't in the session or says nothing
 *  new. */
export function foughtIn(sm: Summary | null | undefined, boss: string, kc: unknown, at: number): boolean {
  if (!sm || !boss || !Number.isInteger(kc) || (kc as number) < 1 || at < sm.since || (sm.ended && at > sm.ended)) return false;
  const key = boss.toLowerCase(), b = sm.kc && sm.kc[key], from = sm.base?.kills?.[key];
  if (b && b.last >= (kc as number)) return false;
  const k = (sm.kc = sm.kc || {});
  const first = b ? b.first : from !== undefined && from < (kc as number) ? from : (kc as number) - 1;
  k[key] = { ...(b || {}), name: b ? b.name : boss, first, last: kc as number };
  sm.boss = k[key].name;
  return true;
}

// a stream's (a channel the plugin's never been heard on): on air, a new one unless the last ended a little while ago
export function streamOn(sm: Summary | null | undefined, now: number): { summary: Summary; archived?: Summary } {
  if (sm && !(sm.ended && now - sm.ended > SUMMARY_GAP)) { delete sm.ended; return { summary: sm }; }
  return { summary: { since: now }, archived: sm || undefined };
}
// off air (a stream's): ended; true when changed
export function streamOff(sm: Summary | null | undefined, now: number): boolean {
  if (!sm || sm.ended) return false;
  sm.ended = now;
  return true;
}
