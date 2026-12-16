// The Array's events (11/08/2026, Jace: each outstation on outside.wiki's front page should look alive, its icon popping
// "+1" as it gets a kill, a level, a pet, a big drop, a log slot or a clue; docs/protocol.md "The Array's events"): what's
// happening across the open outstations.
//
//   GET <relay>/array/events?since=<cursor>      {"events": [{"id", "at", "channel", "kind", ...}, ...], "next": <cursor>}
//
// A channel works out what each field report adds (arrayEvents) while it's live and listed (handed out, no watch code:
// on GET /channels), and tells the Directory (Channel.tellArray), which keeps the last ARRAY_KEPT (ArrayFeed) and answers
// the read. So a dark or coded outstation's reports never show. relay-py/relay.py's array_events and ArrayFeed, the same.
// (11/10/2026, Jace: "make the feed keep its events": the Directory holds no sockets, so Cloudflare puts it to sleep
// about 10 seconds after its last request, and the feed had lived only in its memory: a kill showed for those seconds
// and was gone. Now the Directory writes the feed to its storage with each report that adds to it (saved, from), and
// reads it back once a wake.)

import { LAP_EVERY, LAP_NAME, SKILL } from "./game";
import { oneLine, pyjson } from "./text";

// the last ARRAY_KEPT kept; one channel adds ARRAY_A_MINUTE a minute at most (the rest are dropped); a read
// without since has the last ARRAY_LATEST, one with since at most ARRAY_PAGE after it; a drop goes in only when it's
// worth ARRAY_LOOT or more; a name in an event is ARRAY_WORD characters at most (Dink's are cut to 60 already)
export const ARRAY_KEPT = 500, ARRAY_A_MINUTE = 10, ARRAY_LATEST = 50, ARRAY_PAGE = 100, ARRAY_LOOT = 1_000_000;
const ARRAY_WORD = 60;
const CURSOR = /^[0-9]{1,16}$/; // since, as next gave it (Number.MAX_SAFE_INTEGER at most)

/** An event as a channel makes it: its kind and what goes with it (the feed adds its id, time and channel). */
export type ArrayEvent = { kind: string } & Record<string, string | number>;
/** An event as the feed keeps it. */
export type Kept = { id: number; at: number; channel: string } & ArrayEvent;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** A number an event may carry: a whole one, 0 to Number.MAX_SAFE_INTEGER, or undefined. */
function whole(v: unknown): number | undefined {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER ? v + 0 : undefined;
}

/** A name an event may carry: one line, ARRAY_WORD characters at most, or undefined. */
function word(v: unknown): string | undefined {
  return oneLine(v, ARRAY_WORD) || undefined;
}

/** The fields given (an undefined one left out). */
function given(e: Record<string, string | number | undefined>): ArrayEvent {
  const out: Record<string, string | number> = {};
  for (const k of Object.keys(e)) if (e[k] !== undefined) out[k] = e[k] as string | number;
  return out as ArrayEvent;
}

/** What one field report adds to the Array's events, from its type and the numbers it carries (its data, as fold reads
 *  them): a kill (the boss and its count), a level for each skill levelled, a pet (its name if Dink gave one), a drop
 *  worth ARRAY_LOOT or more (the best item's name and the drop's whole value), a collection log slot (the item) and a
 *  clue (its tier and how many, if given). Anything else adds nothing. */
export function arrayEvents(report: unknown): ArrayEvent[] {
  if (!isObj(report)) return [];
  const d = isObj(report.data) ? report.data : {};
  switch (report.type) {
    case "KILL_COUNT": {
      const boss = word(d.boss), kc = whole(d.count);
      return boss && kc !== undefined ? [{ kind: "kill", boss, kc }] : [];
    }
    case "LEVEL": {
      const out: ArrayEvent[] = [];
      for (const [k, v] of Object.entries(isObj(d.skills) ? d.skills : {})) {
        const skill = word(k), level = whole(v);
        if (skill && SKILL.test(skill) && level !== undefined) out.push({ kind: "level", skill, level });
      }
      return out;
    }
    case "PET":
      return [given({ kind: "pet", name: word(d.pet) })];
    case "LOOT": {
      const value = whole(d.value);
      if (value === undefined || value < ARRAY_LOOT) return [];
      let name: string | undefined, most = -1;
      for (const i of Array.isArray(d.items) ? d.items : []) {
        if (!isObj(i)) continue;
        const n = word(i.name), worth = (whole(i.quantity) || 0) * (whole(i.price) || 0);
        if (n && worth > most) { name = n; most = worth; }
      }
      return [given({ kind: "loot", name, value })];
    }
    case "COLLECTION":
      return [given({ kind: "clog", name: word(d.item) })];
    case "CLUE":
      return [given({ kind: "clue", tier: word(d.tier), count: whole(d.count) })];
  }
  return [];
}

// (the diaries' four tiers and the combat achievements' six, as the snapshot lists them: game.ts)
const DIARY_TIERS = ["easy", "medium", "hard", "elite"];
const CA_TIERS = ["easy", "medium", "hard", "elite", "master", "grandmaster"];
// (at most this many from one snapshot: a first full list after a partial one would otherwise read as dozens of news)
export const SNAPSHOT_EVENTS_MOST = 8;

/** What a snapshot from the Hub's plugin adds to the Array (11/16/2026, Jace: a friend's 67 runecraft never showed;
 *  the Hub's plugin has no field reports, only its snapshots, "Update my page" and hourly): what's new against the
 *  last one kept, each only when the last one had that part too (a first snapshot says nothing): a level for each
 *  skill gone up (to its new level), a quest done, a diary tier done, a combat achievements tier done, a slayer task
 *  done (the streak gone up), a kill count or clue count gone up (11/16/2026). They come as late as the snapshot (the feed's own time, when it came), each with
 *  "from": "update". */
export function snapshotEvents(prev: Record<string, unknown>, next: Record<string, unknown>): ArrayEvent[] {
  const out: ArrayEvent[] = [];
  const ps = isObj(prev.skills) ? prev.skills : null, ns = isObj(next.skills) ? next.skills : null;
  if (ps && ns) {
    for (const k of Object.keys(ns)) {
      const a = ps[k], b = ns[k];
      const la = Array.isArray(a) ? whole(a[0]) : undefined, lb = Array.isArray(b) ? whole(b[0]) : undefined, skill = word(k);
      if (skill && SKILL.test(skill) && la !== undefined && lb !== undefined && lb > la && lb <= 126) out.push({ kind: "level", skill, level: lb });
    }
  }
  const pq = isObj(prev.quests) && Array.isArray(prev.quests.done) ? prev.quests.done : null;
  const nq = isObj(next.quests) && Array.isArray(next.quests.done) ? next.quests.done : null;
  if (pq && nq) {
    const had = new Set(pq.map((x) => String(x)));
    for (const q of nq) { const name = word(q); if (name && !had.has(String(q))) out.push({ kind: "quest", name }); }
  }
  const pd = isObj(prev.diaries) ? prev.diaries : null, nd = isObj(next.diaries) ? next.diaries : null;
  if (pd && nd) {
    for (const area of Object.keys(nd)) {
      const a = pd[area], b = nd[area];
      if (!Array.isArray(a) || !Array.isArray(b)) continue;
      for (let i = 0; i < 4; i++) if (a[i] === 0 && b[i] === 1) out.push({ kind: "diary", tier: DIARY_TIERS[i], area: word(area) || "" });
    }
  }
  const pc = isObj(prev.combat) && Array.isArray(prev.combat.tiers) ? prev.combat.tiers : null;
  const nc = isObj(next.combat) && Array.isArray(next.combat.tiers) ? next.combat.tiers : null;
  if (pc && nc) {
    for (let i = 0; i < Math.min(6, pc.length, nc.length); i++) {
      const a = pc[i], b = nc[i];
      if (!Array.isArray(a) || !Array.isArray(b)) continue;
      const total = whole(b[1]), da = whole(a[0]), db = whole(b[0]);
      if (total && da !== undefined && db !== undefined && da < total && db >= total) out.push({ kind: "ca", tier: CA_TIERS[i] });
    }
  }
  // (the collection log's count gone up: a slot each, named where the game's chat named it, else with the count it
  // came to; 11/16/2026)
  const po = isObj(prev.clog) ? whole(prev.clog.count) : undefined, no = isObj(next.clog) ? whole(next.clog.count) : undefined;
  if (po !== undefined && no !== undefined && no > po) {
    const named = isObj(next.clog) && Array.isArray(next.clog.new) ? next.clog.new.map(word).filter((x): x is string => !!x) : [];
    for (let i = 0; i < Math.min(no - po, SNAPSHOT_EVENTS_MOST); i++) out.push(named[i] ? { kind: "clog", name: named[i] } : { kind: "clog", count: po + i + 1 });
  }
  // (a kill count or a clue count gone up since the last update: one each, at the count it came to; 11/16/2026)
  const pk = isObj(prev.counts) ? prev.counts : null, nk = isObj(next.counts) ? next.counts : null;
  if (pk && nk) {
    for (const [part, kind, field] of [["kills", "kill", "boss"], ["clues", "clue", "tier"]] as const) {
      const a = isObj(pk[part]) ? pk[part] : null, b = isObj(nk[part]) ? nk[part] : null;
      if (!a || !b) continue;
      for (const k of Object.keys(b)) {
        const was = whole(a[k]), now = whole(b[k]), name = word(k);
        if (!name || was === undefined || now === undefined || now <= was) continue;
        // (12/16/2026: an older plugin keeps a course's laps as a kill, "Prison of Ræun lap", one more every lap: news
        // only when it passes a round number, as the plugin's update 11 keeps them)
        if (kind === "kill" && LAP_NAME.test(name)) {
          const round = Math.floor(now / LAP_EVERY) * LAP_EVERY;
          if (round > was && round > 0) out.push({ kind, boss: name, kc: round });
          continue;
        }
        out.push(kind === "kill" ? { kind, boss: name, kc: now } : { kind, tier: name, count: now });
      }
    }
    // (12/16/2026, update 11: the laps the plugin keeps apart, only at round numbers; a course new to them is news too, once
    // the last snapshot kept laps apart. Told as the kill count the page reads as a lap, "<course> lap")
    const pa = isObj(pk.laps) ? pk.laps : null, na = isObj(nk.laps) ? nk.laps : null;
    if (pa && na) {
      for (const k of Object.keys(na)) {
        const was = whole(pa[k]) ?? 0, now = whole(na[k]), name = word(k);
        if (name && now !== undefined && now > was) out.push({ kind: "kill", boss: name, kc: now });
      }
    }
  }
  const pl = isObj(prev.slayer) ? whole(prev.slayer.streak) : undefined, nl = isObj(next.slayer) ? whole(next.slayer.streak) : undefined;
  if (pl !== undefined && nl !== undefined && nl > pl) out.push({ kind: "slayer", streak: nl });
  // (each marked as worked out from an update, 11/16/2026: it came as late as the update, and pages say so)
  return out.slice(0, SNAPSHOT_EVENTS_MOST).map((e) => ({ ...e, from: "update" }));
}

/** The feed as the Directory keeps it in storage ("array"): the events, the newest id given, and each channel's times of
 *  the last minute (so ARRAY_A_MINUTE holds across a sleep). One value, so a report that adds to it is one row written. */
export type SavedFeed = { last: number; events: Kept[]; recent: [string, number[]][] };

/** The Array's events: the last ARRAY_KEPT, oldest first. An id goes up with each event, and is about the moment's ms
 *  (one more than the last, when that's later), so ids keep going up after the Directory starts again (the newest is
 *  kept with them) and a page's cursor (since) still works. */
export class ArrayFeed {
  events: Kept[] = [];
  last: number; // the newest id given, or when the feed began
  recent = new Map<string, number[]>(); // a channel -> when (ms) its events of the last minute came (ARRAY_A_MINUTE)

  constructor(now = Date.now()) {
    this.last = now;
  }

  /** The feed from what was saved (none: a new one, beginning now). A saved one that isn't its shape starts afresh,
   *  its newest id kept if it has one. */
  static from(saved: unknown, now = Date.now()): ArrayFeed {
    const s = isObj(saved) ? saved : {}, f = new ArrayFeed(now);
    if (typeof s.last === "number" && Number.isSafeInteger(s.last)) f.last = Math.max(f.last, s.last);
    if (Array.isArray(s.events)) f.events = (s.events as Kept[]).filter((e) => isObj(e) && Number.isSafeInteger(e.id)).slice(-ARRAY_KEPT);
    if (f.events.length) f.last = Math.max(f.last, f.events[f.events.length - 1].id);
    if (Array.isArray(s.recent)) {
      for (const r of s.recent) if (Array.isArray(r) && typeof r[0] === "string" && Array.isArray(r[1])) f.recent.set(r[0], r[1]);
    }
    return f;
  }

  /** What the Directory writes to storage: the whole feed, as one value. */
  saved(): SavedFeed {
    return { last: this.last, events: this.events, recent: [...this.recent] };
  }

  /** A channel's events into the feed, as many as ARRAY_A_MINUTE leaves room for (the rest dropped); those kept. */
  add(channel: string, events: ArrayEvent[], now = Date.now()): Kept[] {
    for (const [c, t] of this.recent) if (now - t[t.length - 1] >= 60_000) this.recent.delete(c);
    const times = (this.recent.get(channel) || []).filter((t) => now - t < 60_000);
    const added: Kept[] = [];
    for (const e of events) {
      if (e.from === "update" && this.has(channel, e)) continue; // (Dink already told it as it happened: not again, late)
      if (times.length >= ARRAY_A_MINUTE) break;
      times.push(now);
      this.last = Math.max(now, this.last + 1);
      added.push({ id: this.last, at: now, channel, ...e });
    }
    this.events.push(...added);
    if (this.events.length > ARRAY_KEPT) this.events.splice(0, this.events.length - ARRAY_KEPT);
    if (times.length) this.recent.set(channel, times);
    return added;
  }

  /** Whether the feed holds this event from this channel already, whatever its time or mark (11/16/2026: a kill, a
   *  level or a clue Dink told as it happened, then worked out again from the next update). */
  has(channel: string, e: ArrayEvent): boolean {
    const same = (k: Kept) => {
      for (const [f, v] of Object.entries(e)) if (f !== "from" && k[f] !== v) return false;
      for (const f of Object.keys(k)) if (!["id", "at", "channel", "from"].includes(f) && !(f in e)) return false;
      return true;
    };
    for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].channel === channel && same(this.events[i])) return true;
    return false;
  }

  /** The keeper's backfill (arrayBackfill's events, for a channel handed out and listed): each put in its place by
   *  when it happened, with an id between its neighbours' (its own ms when that fits), so the feed stays in id order
   *  and every cursor still works. One with no room there (its neighbours' ids one apart) gets a new id at the end, as
   *  a new event would, and keeps its own time. Counted against nothing. None older than the oldest kept when the feed
   *  is full (it would go at once): the events kept, or why not (and nothing added). */
  backfill(channel: string, lost: Lost[], now = Date.now()): { events: Kept[] } | { error: string } {
    if (this.events.length >= ARRAY_KEPT && lost.some((e) => e.at < this.events[0].at)) {
      return { error: `older than the feed holds now (its oldest is from ${this.events[0].at})` };
    }
    const kept: Kept[] = [];
    for (const e of [...lost].sort((a, b) => a.at - b.at)) {
      const { at, ...rest } = e;
      let i = this.events.length;
      while (i > 0 && this.events[i - 1].at > at) i--;
      const lo = i > 0 ? this.events[i - 1].id : 0, hi = i < this.events.length ? this.events[i].id : Infinity;
      let id = Math.min(Math.max(at, lo + 1), hi - 1);
      if (id <= lo) { // (no room between its neighbours: a new id, at the end)
        id = this.last = Math.max(now, this.last + 1);
        i = this.events.length;
      }
      this.last = Math.max(this.last, id);
      const k = { id, at, channel, ...rest } as Kept;
      this.events.splice(i, 0, k);
      kept.push(k);
    }
    if (this.events.length > ARRAY_KEPT) this.events.splice(0, this.events.length - ARRAY_KEPT);
    return { events: kept };
  }

  /** GET /array/events: without since the last ARRAY_LATEST, with it the first ARRAY_PAGE after it; next, the cursor for
   *  the next read (the last event's id, or with none, since, or the newest id when since is past it). */
  read(since?: number): { events: Kept[]; next: number } {
    return feedRead(this.events, this.last, since);
  }

  /** The whole feed as GET /array/events reads it (the Directory's GET /array/all, 12/02/2026): its events and newest
   *  id, which feedRead answers any since from (the Worker's held copy, held.ts). */
  whole(): FeedWhole {
    return { events: this.events, last: this.last };
  }
}

/** The feed as the Worker holds it (held.ts): every event kept, oldest first, and the newest id given. */
export type FeedWhole = { events: Kept[]; last: number };

/** ArrayFeed.read on a feed's events and newest id: the Directory's own read, and the Worker's from its held copy, the
 *  same function, so a held read answers exactly as the Directory would have then. */
export function feedRead(events: Kept[], last: number, since?: number): { events: Kept[]; next: number } {
  const got = since === undefined ? events.slice(-ARRAY_LATEST)
    : events.filter((e) => e.id > since).slice(0, ARRAY_PAGE);
  const next = got.length ? got[got.length - 1].id : since === undefined ? last : Math.min(since, last);
  return { events: got, next };
}

/** One channel's events after since (GET /array/events?channel=, 12/04/2026: the profile's field reports, which read
 *  six pages of everyone's to find its own): every one of them still kept, compared without case; next, the newest id given (read on from there); channel, the
 *  one asked (lower case), so a page can tell its read was answered for one channel and needn't page on. */
export function feedReadOf(events: Kept[], last: number, since: number | undefined, channel: string): { events: Kept[]; next: number; channel: string } {
  const c = channel.toLowerCase(), from = since ?? 0;
  return { events: events.filter((e) => e.id > from && String(e.channel).toLowerCase() === c), next: last, channel: c };
}

/** since, from the read's address: undefined for none (or ""), null for one that isn't a cursor (400). */
export function arraySince(raw: string | null): number | undefined | null {
  if (!raw) return undefined;
  const n = Number(raw);
  return CURSOR.test(raw) && n <= Number.MAX_SAFE_INTEGER ? n : null;
}

/** The keeper's backfill (POST /admin/array, 11/10/2026, Jace: a pet lost to the Directory's sleeps, put back on the
 *  record): {"channel", "events": [{"kind", ...its fields, "at": <ms>}]}. Each event exactly as arrayEvents would have
 *  made it (the same kinds, the same fields, each field as it would have been: a name one line of ARRAY_WORD at most, a
 *  number whole; a kill's boss and count, a level's skill and level, and a drop's value of ARRAY_LOOT or more, needed;
 *  nothing else), with when it happened, not after now. ARRAY_BACKFILL at most at once. The events, or why not. */
export const ARRAY_BACKFILL = 50;
const KINDS: Record<string, [string, "word" | "whole" | "skill" | "loot", boolean][]> = {
  kill: [["boss", "word", true], ["kc", "whole", true]],
  level: [["skill", "skill", true], ["level", "whole", true]],
  pet: [["name", "word", false]],
  loot: [["name", "word", false], ["value", "loot", true]],
  clog: [["name", "word", false]],
  clue: [["tier", "word", false], ["count", "whole", false]],
};
export type Lost = ArrayEvent & { at: number };

export function arrayBackfill(body: unknown, now = Date.now()): { events: Lost[] } | { error: string } {
  const list = isObj(body) ? body.events : undefined;
  if (!Array.isArray(list) || !list.length) return { error: "events: a list of one event or more" };
  if (list.length > ARRAY_BACKFILL) return { error: `${ARRAY_BACKFILL} events at most at once` };
  const out: Lost[] = [];
  for (const [n, e] of list.entries()) {
    const no = (why: string) => ({ error: `event ${n + 1}: ${why}` });
    if (!isObj(e)) return no("not an event");
    const fields = typeof e.kind === "string" && Object.hasOwn(KINDS, e.kind) ? KINDS[e.kind] : undefined;
    if (!fields) return no("kind is one of " + Object.keys(KINDS).join(", "));
    const at = whole(e.at);
    if (at === undefined) return no("at: when it happened, in ms");
    if (at > now) return no("at is after now");
    for (const k of Object.keys(e)) if (k !== "kind" && k !== "at" && !fields.some(([f]) => f === k)) return no(`a ${e.kind} has no ${k}`);
    const ev: Record<string, string | number> = { kind: e.kind as string };
    for (const [f, what, needed] of fields) {
      const v = e[f];
      if (v === undefined) { if (needed) return no(`a ${e.kind} needs its ${f}`); continue; }
      const ok = what === "whole" ? whole(v) !== undefined
        : what === "loot" ? whole(v) !== undefined && (v as number) >= ARRAY_LOOT
        : typeof v === "string" && word(v) === v && (what !== "skill" || SKILL.test(v));
      if (!ok) {
        return no(what === "loot" ? `value: a whole number, ${ARRAY_LOOT} or more` : what === "whole" ? `${f}: a whole number`
                  : `${f}: one line of ${ARRAY_WORD} characters at most${what === "skill" ? ", a skill's name" : ""}`);
      }
      ev[f] = v as string | number;
    }
    out.push({ ...(ev as ArrayEvent), at });
  }
  return { events: out };
}

/** The read's answers: any page may read them (any origin), and they're never cached. */
export function arrayAnswer(body: unknown, status = 200): Response {
  const headers: Record<string, string> = { "access-control-allow-origin": "*", "cache-control": "no-cache" };
  if (body !== null) headers["content-type"] = "application/json";
  return new Response(body === null ? null : pyjson(body), { status, headers });
}
