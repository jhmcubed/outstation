// Recorded fights on a player's Outside page (11/20/2026; ghillie's claude/outstation.md, "Fight replays and trophies";
// Jace: "a section on your profile that lists recent encounters in case you want to watch one back"). A fight is an
// Encounter Recorder file (the Plugin Hub's plugin by Mr Gnome; its docs/FORMAT.md), dropped by the player on their own
// page and stripped there first (ghillie's strip.js: other players' names, other people's chat, exact XP, mouse
// presses), then played back on outside.wiki/<name>/fight/<id> in the page's own 2D and 3D replay. docs/protocol.md,
// "Recorded fights".
//
//   GET    /fights/<channel>?code=<watch code>       {"fights": [Fight, ...] newest first, "history": [TimeEntry, ...]
//                                                    oldest first, "public_default", "most", "days", "kept"} (the owner's,
//                                                    with Authorization: Bearer <tend token> or ?key=, also lists the
//                                                    fights they've kept to themselves, and their times)
//   POST   /fights/<channel>?key= | Bearer <tend>    multipart: "meta" (JSON), "fight" (the recording, gzipped JSON lines),
//                                                    and optionally "moment" (its scene moment, below) with "moment_tick"
//   GET    /fights/<channel>?with=<id>               the same, with that unlisted fight in it (and its trip's unlisted ones)
//   GET    /fights/<channel>/<id>.jsonl.gz           the recording (a fight kept to themselves: only with the owner's; an
//                                                    unlisted one: anyone's)
//   POST   /fights/<channel>/<id>?public=1|0|unlisted shown to anyone, kept to themselves, or unlisted (the owner's)
//          /fights/<channel>/<id>?featured=1|0       the fight the page features (its stage), one at a time (the owner's)
//          /fights/<channel>/<id>?kept=1|0           kept for good or not (the owner's; any of the three in one request)
//   DELETE /fights/<channel>/<id>                    taken down (the owner's)
//   POST   /fights/<channel>/<id>/moment?tick=<t>    the fight's scene moment (the owner's; the body the file, at most
//                                                    MAX_MOMENT; the tick also as the X-Moment-Tick header), one a fight
//   GET    /fights/<channel>/<id>/moment.bin         the moment (whoever may see the fight)
//   DELETE /fights/<channel>/<id>/moment             the moment taken away (the owner's)
//   GET    /fights/<channel>/<id>/card.gif|card.png  the moment drawn for a link's preview, when it has been: the
//                                                    plugin's turning GIF, or a still PNG (whoever may see the fight;
//                                                    12/05/2026, discord.ts's "The picture")
//   POST   /fights/<channel>?bestshow=...            410: the switch is gone (12/03/2026, below)
//   POST   /fights/<channel>/<id>?times=1            its kill times (the owner's; the body {"times": [FightTime, ...]},
//                                                    at most MAX_TIMES_BODY bytes, [] for "read: the game gave none")
//
// Kill times (11/22/2026; ghillie's replay/times.js): the game's own time lines in a recording ("Fight duration: 1:48.
// Personal best: 1:12", a raid's completion time...), read by the page from the file, since the relay can't unpack a
// whole recording in a request's few milliseconds (a 79-minute raid is 3.6 MB gzipped, 72 MB of lines). The page that
// has a recording open (its owner's, which reads each one that has no times yet) sends what it read, and the list
// carries it as `times`, so a visitor's page shows every encounter's time and each boss's best without downloading a
// recording. An upload's meta may carry them too (`times`, the same shape). Checked here for shape and size only: they're
// the owner's own words about their own recording, as the recording itself is.
//
// The scene moment (11/21/2026; ghillie's claude/outstation.md, "Encounters on Outside: the night's design"): a moment of
// a fight its owner kept, as dots sampled from the replay's 3D scene at a tick (ghillie's replay/3d/moment.js, its file
// "OMNT" gzipped), so the profile can show it with no game files. The relay checks only that it's gzip and starts "OMNT";
// it holds nothing but the scene's colours and places (never a name: the foes in its meta are NPCs).
//
// Kept for good (11/21/2026; ghillie's claude/outstation.md, "Encounters, round two": every encounter goes up by itself,
// so the player chooses a few to keep): a kept fight is never trimmed by FIGHTS_DAYS nor counted against FIGHTS_MOST; at
// most FIGHTS_KEPT (12) a page, keeping one past that refused (409) with the reason. Featuring a fight keeps it (the
// featured one is always kept: past the cap, featuring one not yet kept is refused alike); letting the featured one go
// (?kept=0) unfeatures it too, rather than refusing (the side tab's one press does what it says; the answer's
// "featured": false says so). A featured fight from before kept existed is spared by the trim all the same.
//
// One upload, the fight and its moment (11/21/2026): the Outside plugin sends each encounter by itself as it finishes,
// with the moment it captured from the client's own scene, so the multipart upload may carry a "moment" part (the same
// file as the moment route's, any version 1 to MOMENT_VERSION_MOST: looping moments are format 2) and its tick as a
// "moment_tick" part (or meta's moment_tick; else the tick in the moment's own meta). A bad moment refuses the whole
// upload, so nothing is half up. The hourly limits (FIGHTS_AN_HOUR, MOMENTS_AN_HOUR) were raised from 20 and 30 to 60
// for it: a raid splits into parts every 5,000 ticks (50 minutes, so two or three an hour), but a busy hour of short
// bosses (a 1-minute Zulrah or Vorkath, a 40-second Hunllef) can pass 40; 60 is one a minute, still a cap on a key run
// away. A 429 says when to try again (Retry-After), so the plugin can wait and send it then.
//
// The times' history (11/22/2026; Jace: "yes, build both"): a page's kill times outlive its recordings. Every timed kill
// is copied, as it's set (?times=1, or an upload's meta), into a history of its own in the channel's storage
// ("fightTimes": TimeEntry[], oldest first, at most HISTORY_MOST), which the trim never touches: a fight trimmed (its days
// up, or past the most) leaves its times there without its `id`, so a boss's record never shrinks and the page shows
// them unlinked. Taken down by its owner, a fight's times go with it (a take-down means gone); the page taken down, all
// of it. A time is shown as its fight was: one kept to themselves is in the owner's history only, and stays so once
// its fight is gone. Past HISTORY_MOST the oldest go first, never a boss's best nor a time whose fight is still up. The
// list carries it as `history` (historyShown). Fights that had times before the history existed are copied in the first
// time the list is read.
//
// Each boss's best kept (11/22/2026): the fight holding a boss's quickest time on file (per boss, and per team size when
// the time says it: a raid's) is spared by the trim as a kept one is, isn't counted against FIGHTS_MOST nor
// FIGHTS_KEPT, and is marked `"best": true` in the list (worked out here from the fights' own times each time the list
// is read: never stored, never set by the page). Beaten, it's let go and rejoins the trim; taken down, the next quickest
// still up holds it. A tie goes to the earlier.
//
// A boss's best with the kept ones (11/22/2026 to 12/03/2026): a switch, boss by boss, that put its best's tile with the
// kept ones at the top of the encounters. Gone (12/03/2026, Jace: "Yes you may remove the switch"): with each boss's best
// and every fight that filled a collection log slot kept by themselves, the page shows a best with its boss (entities
// slain) and a slot's fight in the collection log, the encounters themselves only the featured, the kept and the recent
// (docs/protocol.md, "Encounters organized"). ?bestshow= answers 410 with why, for a page from before; the keys it kept
// ("fightBestShown") are let go the next time the owner's list is read.
//
// Unlisted (12/02/2026; Jace kept two Nex fights to himself to take them off his page, and Debrief's 3D view of them, an
// outside.wiki/<name>/fight/<id>?embed=1 frame, went with them): a third way besides shown to anyone and kept to
// themselves. Whoever has the fight's link may open it: its recording and its moment are served by its id, and the list
// carries it for whoever asks `?with=<its id>` (the fight page's own read), with its trip's (or visit run's) other
// unlisted fights so a trip's link plays whole. But it's listed nowhere else: not in the page's list for anyone but the
// owner (who sees it marked `"unlisted": true`), not in the times' history (`hidden`, as one kept to themselves is), not
// on the front page's (the Array's). Stored as `public: false` with `unlisted: true`, so every place that lists by
// `public` keeps it out as it is; only what's served by the id asks openedBy. ?public=1 or 0 ends it. It trims, is kept
// for good, featured (named only to the owner) and taken down as any other.
//
// The owner is whoever holds the page's key (the Outside plugin, the outstation) or a tending token the plugin handed in
// with it (POST /tend/<channel>, channel.ts: the link the plugin opens to the player's own page, outside.wiki/<name>#tend=).
//
// Switches, all Jace's (wrangler.jsonc's vars; his calls in ghillie's lab): FIGHTS "on" or anything else for off (every
// route then 404s, and the page shows no section); FIGHTS_PUBLIC "1" if a new fight is shown to anyone unless the player
// says otherwise, else kept to themselves until they show it; FIGHTS_MOST a page's fights at most (the oldest going
// first); FIGHTS_DAYS how long one is kept (0: until the player takes it down or the page goes); FIGHTS_KEPT how many
// may be kept for good (12).
//
// What the relay checks: the file is gzip, its first line Encounter Recorder's header (format 1 to FORMAT_MOST), at most
// MAX_FIGHT. It can't unpack a whole file in a request's few milliseconds, so the stripping is the page's to do; the
// owner's own file either way.

export const MAX_FIGHT = 8 * 1024 * 1024;
export const FORMAT_MOST = 99;
export const FIGHT_ID = /^[A-Za-z0-9_-]{22}$/;
export const FIGHTS_AN_HOUR = 60;
export const MAX_MOMENT = 3 * 1024 * 1024; // (3 MB since 11/21/2026: looping moments carry each frame's moving dots)
export const MOMENT_VERSION_MOST = 9;
export const MOMENTS_AN_HOUR = 60;
const MOMENT_TOO_BIG = "a moment is 3 MB at most";

export interface Fight {
  id: string;
  foe: string; // who it was against (the NPC most of the damage went to, else the recording's label)
  label: string; // the recording's own label (Encounter Recorder's: the boss, or where)
  at: number; // when it began (unix ms, the recording's startedMs)
  ticks: number; // how long, in game ticks (0.6 s)
  died: boolean; // whether the player died in it
  taken: number; // damage on the player
  dealt: number; // damage they dealt
  size: number; // the file's bytes
  public: boolean; // shown to anyone, or kept to themselves
  unlisted?: true; // (with public false) opened by anyone with its link, listed for no one but its owner (12/02/2026)
  up: number; // when it was put up (unix ms)
  moment?: { tick: number; size: number; at: number }; // its scene moment, if its owner kept one (at: when, unix ms)
  card?: { size: number; at: number; type?: "gif"; linked?: true }; // (12/05/2026, discord.ts's "The picture") its moment drawn for a link's preview: a turning GIF from the plugin, else a still PNG
  kept?: true; // kept for good: never trimmed by days or the most (11/21/2026)
  featured?: true; // (in a list only: the one the page features)
  moment_missing?: string; // why the plugin sent it with no moment, in its own words (11/21/2026; the page may make one)
  times?: FightTime[]; // the game's kill times in it, as its page read them ([]: read, none); absent: not read yet (11/22/2026)
  best?: true; // (in a list only, worked out here: it holds a boss's best time on file, so it's kept; 11/22/2026)
  trip?: FightTrip; // the trip it's part of (update 8, 11/23/2026), as the plugin's header said
  // (12/03/2026, the chat's !outside: log.ts) the collection log slots the game said it added in it ("New item added to
  // your collection log: …", as the plugin's summary read them from the recording), and the last kill count it said
  slots?: string[];
  kc?: number;
  // (update 10, 12/04/2026) a glimpse, not a fight: a moment outside a fight the plugin caught from the game's own line
  // (a pet, a level, a collection log slot, a combat task), as its header said; absent for an encounter
  glimpse?: Glimpse;
  // (update 11, 12/05/2026) what else happened in it, each once: a glimpse's other kinds (a clue's big drop and its log
  // slot), an encounter's (a raid's purple, a kill count milestone, a big drop at a boss), so it goes up and to Discord once
  marks?: FightMark[];
}

// (update 11, 12/05/2026: a big drop, a raid purple, a kill count milestone, a clue, a quest, a diary, experience past
// 99, a death; ghillie: "or just build all of them and we can subtract from there")
export const GLIMPSES = ["pet", "level", "slot", "task", "drop", "purple", "kc", "clue", "quest", "diary", "xp", "death"] as const;
export type Glimpse = (typeof GLIMPSES)[number];
export interface FightMark {
  kind: Glimpse;
  what: string;
}
/** at most this many marks a fight carries (the plugin's MARKS_MOST) */
export const FIGHT_MARKS_MOST = 12;

/** at most this many collection log slots a fight names (a raid's chest names a few at most) */
export const FIGHT_SLOTS_MOST = 20;

/** A trip (update 8, 11/23/2026; Jace: "People consider instances with bosses that respawn a 'trip' with multiple kills
 *  in succession over a period of 1-3 hours"): a boss's instance's kills, each its own recording, the next begun as the
 *  last ended, so played end to end the trip is whole. The page puts a trip's fights together as one card. */
export interface FightTrip {
  id: string; // the trip's (the plugin's, random: TRIP_ID)
  no: number; // this recording's number in it, from 1
  end?: string; // how the trip ended, on the recording it ended with ("left", "died", "logged out"...)
}

export const TRIP_ID = /^[A-Za-z0-9_-]{8,22}$/;

/** Trips put together by the keeper (12/03/2026, Jace: "would it be possible for you to group my current nex kills that
 *  are on my profile into trips now that trips are implemented?"): fights sent before update 8 carry no trip, so the
 *  page shows each kill alone. Each group is a trip's fights, its kills in the order they were fought; each gets a new
 *  trip ({id, no} by time; no end: how it ended isn't known). Refused, with why, unless every group is 2 to 999 of the
 *  page's fights, each named once, each of one foe and in none yet. Answers the fights changed, or [status, why]. */
export function tripsTold(list: Fight[], body: unknown, newId: () => string): Fight[] | [number, string] {
  const groups = body && typeof body === "object" && !Array.isArray(body) ? (body as { trips?: unknown }).trips : undefined;
  if (!Array.isArray(groups) || !groups.length || groups.length > 100) return [400, "trips: [[fight id, …], …], 1 to 100 of them"];
  const byId = new Map(list.map((f) => [f.id, f])), seen = new Set<string>(), out: Fight[] = [];
  for (const g of groups) {
    if (!Array.isArray(g) || g.length < 2 || g.length > 999) return [400, "a trip is 2 to 999 fight ids"];
    const fs: Fight[] = [];
    for (const id of g) {
      if (typeof id !== "string" || !byId.has(id)) return [404, "no fight " + String(id).slice(0, 40) + " on this page"];
      if (seen.has(id)) return [400, "fight " + id + " named twice"];
      seen.add(id);
      const f = byId.get(id)!;
      if (f.trip) return [409, "fight " + id + " is in a trip already"];
      fs.push(f);
    }
    if (new Set(fs.map((f) => f.foe)).size !== 1) return [400, "a trip's fights are all of one foe"];
    fs.sort((a, b) => a.at - b.at);
    const tid = newId();
    fs.forEach((f, i) => out.push({ ...f, trip: { id: tid, no: i + 1 } }));
  }
  return out;
}

/** A trip as an upload's meta said it, checked: the trip, null for none, or why it's refused. */
export function readTrip(v: unknown): FightTrip | null | [number, string] {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object" || Array.isArray(v)) return [400, "a trip is {id, no, end?}"];
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string" || !TRIP_ID.test(o.id)) return [400, "a trip's id is 8 to 22 letters, digits, _ or -"];
  if (typeof o.no !== "number" || !Number.isInteger(o.no) || o.no < 1 || o.no > 999) return [400, "a trip's no is 1 to 999"];
  const t: FightTrip = { id: o.id, no: o.no };
  if (o.end !== undefined) {
    if (typeof o.end !== "string") return [400, "a trip's end is words"];
    const end = o.end.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 40);
    if (end) t.end = end;
  }
  return t;
}

/** A kill's time, as the game's chat line gave it (ghillie's replay/times.js, short()). */
export interface FightTime {
  boss: string | null; // whose (the kill count line's name, else null: the fight's own label stands for it)
  time: string; // the game's time, as written: "1:48", "28:28.80", "1:02:03"
  t: number; // the recording's tick of the line
  pb?: string; // the personal best the line named, when it isn't this time
  best?: true; // a personal best: a new one, or the same as the one it named
  team?: string; // a raid's team size, as the line said it ("3 players", "Solo")
  by?: "outside"; // (update 10, 12/04/2026) timed by Outside: no game line, its first hit to its death; never the game's
}

export const MAX_TIMES = 8;
export const MAX_TIMES_BODY = 4096;
const TIME_RE = /^\d{1,3}(?::\d{2}){1,2}(?:\.\d{1,3})?$/;

/** Kill times sent by the page (or an upload's meta), checked: at most MAX_TIMES, each its fields bounded; or why not. */
export function readTimes(v: unknown): FightTime[] | [number, string] {
  if (!Array.isArray(v)) return [400, "times is a list"];
  if (v.length > MAX_TIMES) return [400, `${MAX_TIMES} times at most`];
  const text = (x: unknown, most: number) => (typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, most) : "");
  const out: FightTime[] = [];
  for (const k of v) {
    if (!k || typeof k !== "object") return [400, "each time is an object"];
    const o = k as Record<string, unknown>;
    if (typeof o.time !== "string" || !TIME_RE.test(o.time)) return [400, "a time is the game's, like 1:48 or 28:28.80"];
    if (o.pb !== undefined && (typeof o.pb !== "string" || !TIME_RE.test(o.pb))) return [400, "a personal best is the game's, like 1:12"];
    const t: FightTime = { boss: text(o.boss, 48) || null, time: o.time, t: typeof o.t === "number" && Number.isInteger(o.t) && o.t >= 0 && o.t < 10_000_000 ? o.t : 0 };
    if (typeof o.pb === "string" && o.pb !== o.time) t.pb = o.pb;
    // (timed by Outside: its best is the relay's to say, from the page's own Outside times, never the sender's)
    if (o.by === "outside") t.by = "outside";
    else if (o.best === true) t.best = true;
    const team = text(o.team, 16);
    if (team) t.team = team;
    out.push(t);
  }
  return out;
}

/** Whether readTimes said no (its [status, words]) rather than giving times. */
export function timesRefused(x: FightTime[] | [number, string]): x is [number, string] {
  return x.length === 2 && typeof x[0] === "number";
}

/** The body of POST /<id>?times=1: {"times": [...]}, at most MAX_TIMES_BODY bytes; checked as readTimes does. */
export async function readTimesBody(request: Request): Promise<FightTime[] | [number, string]> {
  const n = parseInt(request.headers.get("content-length") || "0") || 0;
  if (n > MAX_TIMES_BODY) return [413, "times are 4 KB at most"];
  const body = await bodyAtMost(request, MAX_TIMES_BODY);
  if (!body) return [413, "times are 4 KB at most"];
  let j: unknown;
  try { j = JSON.parse(new TextDecoder().decode(body)); } catch { return [400, "times are JSON: {\"times\": [...]}"]; }
  return readTimes(j && typeof j === "object" ? (j as Record<string, unknown>).times : undefined);
}

export function fightKey(channel: string, id: string): string {
  return `fights/${channel}/${id}.jsonl.gz`;
}

export function momentKey(channel: string, id: string): string {
  return `fights/${channel}/${id}.moment.bin`;
}

/** How long a fight's picture is kept once drawn (12/06/2026, Jace: "make everything in the ecosystem as efficient and
 *  optimal as possible"): a Discord post carries its own copy (channel.ts's discordSend attaches it), so ours is only
 *  outside.wiki's link preview for the fight, which falls back to the player's card once it's gone. 480 MB of the
 *  bucket's 1.8 GB on 12/06/2026 were these pictures, about 2.9 MB each. Kept for good: a kept, featured or best fight's,
 *  and one a Discord post links to since attaching began (`linked`: a post whose attaching failed). The pictures drawn
 *  before attaching began (every post until 12/06/2026, which linked ours) go now, kept, featured and best fights' aside
 *  (12/06/2026, Jace: "i don't care to keep them"), so those old posts lose their picture. */
export const CARD_DAYS = 7;
/** Pictures drawn before this went to Discord by their address (every post until 12/06/2026): dropped at once. */
export const CARD_ATTACHED_FROM = Date.UTC(2026, 11, 6, 16, 45);

/** The fights whose picture goes now (their pictures only: the fights, their moments and their files stay). */
export function cardsToDrop(list: Fight[], now: number, featured: string | null, days = CARD_DAYS): Fight[] {
  const best = bestIds(list);
  return list.filter((f) => f.card && !f.kept && f.id !== featured && !best.has(f.id) && (f.card.at < CARD_ATTACHED_FROM || (!f.card.linked && now - f.card.at > days * 86_400_000)));
}

export function cardKey(channel: string, id: string, type: "png" | "gif" = "png"): string {
  return `fights/${channel}/${id}.card.${type}`;
}

/** A moment's picture's bytes at most (discord.ts's "The picture"). */
export const CARD_MOST = 4 * 1024 * 1024;

/** What a picture is: "png" for a 1200 by 630 PNG (its IHDR read), "gif" for a 400 by 210 GIF (the plugin's turning
 *  moment, its logical screen read; 480 by 252 and 600 by 315 as update 10's first builds drew it), else null. */
export function cardType(b: Uint8Array): "png" | "gif" | null {
  if (b.length < 33 || b.length > CARD_MOST) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((x, i) => b[i] === x)) return v.getUint32(16) === 1200 && v.getUint32(20) === 630 ? "png" : null;
  const gif = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]; // "GIF89a"
  if (gif.every((x, i) => b[i] === x)) {
    const w = v.getUint16(6, true), h = v.getUint16(8, true);
    return (w === 400 && h === 210) || (w === 480 && h === 252) || (w === 600 && h === 315) ? "gif" : null;
  }
  return null;
}

/** Whether bytes are a picture this relay keeps. */
export function isCard(b: Uint8Array): boolean {
  return cardType(b) !== null;
}

/** The list as a viewer sees it: every fight for the owner, the shown ones for anyone else, and for anyone who names an
 *  unlisted one (`withId`, ?with=), that one and its trip's unlisted ones too; the featured one marked, and named only if
 *  this viewer can see it in the page's own list (never by ?with=). */
export function listed(list: Fight[], owner: boolean, featuredId: string | null | undefined, withId: string | null = null): { fights: Fight[]; featured: string | null } {
  const linked = owner || !withId ? new Set<string>() : linkedBy(list, withId);
  const shown = owner ? list : list.filter((f) => f.public || linked.has(f.id));
  const featured = featuredId && shown.some((f) => f.id === featuredId && (owner || f.public)) ? featuredId : null;
  return { fights: shown.map((f) => (f.id === featured ? { ...f, featured: true } : f)), featured };
}

/** Whether a viewer may open a fight by its id (its recording, its moment): its owner always, anyone else a shown or an
 *  unlisted one (the header's "Unlisted"). */
export function openedBy(f: Fight, owner: boolean): boolean {
  return owner || f.public || f.unlisted === true;
}

/** The unlisted fights a link to one opens for anyone: that one, and the other unlisted ones of its trip or visit run
 *  (fightGroups), so the trip plays whole from its link; none when `id` isn't an unlisted fight. Never one kept to
 *  themselves, nor a shown one (those are in the list already). */
export function linkedBy(list: Fight[], id: string): Set<string> {
  const out = new Set<string>();
  const f = list.find((x) => x.id === id);
  if (!f || f.public || !f.unlisted) return out;
  const groups = fightGroups(list), g = groups.get(f.id);
  for (const x of list) if (!x.public && x.unlisted && (x.id === f.id || (g && groups.get(x.id) === g))) out.add(x.id);
  return out;
}

/** ?public= as the owner asked it (1: shown to anyone, 0: kept to themselves, unlisted), or null if it's none of them. */
export function shownAsked(v: string | null): { public: boolean; unlisted: boolean } | null {
  if (v === "1") return { public: true, unlisted: false };
  if (v === "0") return { public: false, unlisted: false };
  if (v === "unlisted") return { public: false, unlisted: true };
  return null;
}

/** A fight set shown to anyone, kept to themselves or unlisted (in place). */
export function setShown(f: Fight, s: { public: boolean; unlisted: boolean }): Fight {
  f.public = s.public;
  if (s.unlisted && !s.public) f.unlisted = true;
  else delete f.unlisted;
  return f;
}

export function newFightId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fightsOn(env: { FIGHTS?: string }): boolean {
  return (env.FIGHTS || "").trim().toLowerCase() === "on";
}

export function fightNumbers(env: { FIGHTS_PUBLIC?: string; FIGHTS_MOST?: string; FIGHTS_DAYS?: string; FIGHTS_KEPT?: string }) {
  const most = parseInt(env.FIGHTS_MOST || "");
  const days = parseFloat(env.FIGHTS_DAYS || "");
  const kept = parseInt(env.FIGHTS_KEPT || "");
  return {
    public_default: (env.FIGHTS_PUBLIC || "").trim() === "1",
    most: most > 0 ? Math.min(most, 500) : 20,
    days: isFinite(days) && days >= 0 ? days : 30,
    kept: kept >= 0 && /^\s*\d+\s*$/.test(env.FIGHTS_KEPT || "") ? Math.min(kept, 500) : 12,
  };
}

/** The `kept=` asked for with `featured=` (featuring keeps it): true, false or unchanged (null); or why not. */
export function keptAsked(kept: string | null, featured: string | null): boolean | null | [number, string] {
  if (kept === "0" && featured === "1") return [400, "a featured fight is always kept: kept=0 with featured=1 can't be"];
  if (kept === "1" || featured === "1") return true;
  return kept === "0" ? false : null;
}

/** The first line of a gzipped file, unpacked, or null (not gzip, or no line in its first 64 KB). */
export async function firstLine(file: Uint8Array): Promise<string | null> {
  if (file.length < 18 || file[0] !== 0x1f || file[1] !== 0x8b) return null;
  const reader = new Blob([file]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const dec = new TextDecoder();
  let text = "";
  try {
    while (text.length < 65536) {
      const { value, done } = await reader.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
      const nl = text.indexOf("\n");
      if (nl >= 0) return text.slice(0, nl);
    }
    return text.length && text.length < 65536 ? text : null;
  } catch {
    return null;
  } finally {
    reader.cancel().catch(() => {});
  }
}

/** The first `n` bytes of a gzipped file, unpacked, or null (not gzip, or shorter). */
export async function firstBytes(file: Uint8Array, n: number): Promise<Uint8Array | null> {
  if (file.length < 18 || file[0] !== 0x1f || file[1] !== 0x8b) return null;
  const reader = new Blob([file]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const got = new Uint8Array(n);
  let have = 0;
  try {
    while (have < n) {
      const { value, done } = await reader.read();
      if (done) break;
      const take = Math.min(n - have, value.length);
      got.set(value.subarray(0, take), have);
      have += take;
    }
    return have === n ? got : null;
  } catch {
    return null;
  } finally {
    reader.cancel().catch(() => {});
  }
}

/** Whether a file is a scene moment: gzip, unpacking to "OMNT", a version from 1 to MOMENT_VERSION_MOST. */
export async function isMoment(file: Uint8Array): Promise<boolean> {
  const b = await firstBytes(file, 12);
  return !!b && b[0] === 0x4f && b[1] === 0x4d && b[2] === 0x4e && b[3] === 0x54 && b[4] >= 1 && b[4] <= MOMENT_VERSION_MOST;
}

/** A request's body, at most `most` bytes (null if it's more). */
export async function bodyAtMost(request: Request, most: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > most) { reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** A moment's upload, checked: its file and tick, or why not (a status and words). `ticks`: the fight's length, 0 if
 *  unknown. */
export async function readMoment(request: Request, q: URLSearchParams, ticks: number): Promise<{ file: Uint8Array; tick: number } | [number, string]> {
  const n = parseInt(request.headers.get("content-length") || "0") || 0;
  if (n > MAX_MOMENT) return [413, MOMENT_TOO_BIG];
  const t = q.get("tick") ?? request.headers.get("x-moment-tick") ?? "";
  if (!/^\d{1,7}$/.test(t.trim())) return [400, "which tick? (?tick=)"];
  const tick = parseInt(t.trim());
  if (ticks > 0 && tick > ticks + 1) return [400, "that tick is past the fight's end"];
  const file = await bodyAtMost(request, MAX_MOMENT);
  if (!file) return [413, MOMENT_TOO_BIG];
  if (!(await isMoment(file))) return [415, "that isn't a scene moment (gzipped)"];
  return { file, tick };
}

/** The tick in a moment's own meta (the file's "OMNT", version, flags, the meta's length as a u16 at 6, the dots' count,
 *  then the meta's JSON at 12: ghillie's replay/3d/moment.js), or null if it can't be read. */
export async function momentTick(file: Uint8Array): Promise<number | null> {
  const head = await firstBytes(file, 12);
  if (!head) return null;
  const len = head[6] | (head[7] << 8);
  if (!len || len > 65535) return null;
  const all = await firstBytes(file, 12 + len);
  if (!all) return null;
  try {
    const t = (JSON.parse(new TextDecoder().decode(all.subarray(12))) as Record<string, unknown>).tick;
    return typeof t === "number" && Number.isInteger(t) && t >= 0 && t < 10_000_000 ? t : null;
  } catch {
    return null;
  }
}

/** Whether a line is Encounter Recorder's header: {"t": 0, "e": "header", "format": n, ...}. */
export function isHeader(line: string | null): boolean {
  if (!line) return false;
  try {
    const o = JSON.parse(line) as Record<string, unknown>;
    return o.e === "header" && typeof o.format === "number" && Number.isInteger(o.format) && o.format >= 1 && o.format <= FORMAT_MOST;
  } catch {
    return false;
  }
}

/** An upload's parts, checked: the fight's entry (without its id, public or up), how meta asked it shown (true, false,
 *  "unlisted" or null for the relay's default) and its file, or why not. */
export async function readFight(request: Request): Promise<{ meta: Omit<Fight, "id" | "public" | "up">; file: Uint8Array; public: boolean | "unlisted" | null; moment: { file: Uint8Array; tick: number } | null; card: Uint8Array | null } | [number, string]> {
  const n = parseInt(request.headers.get("content-length") || "0") || 0;
  if (n > MAX_FIGHT + MAX_MOMENT + CARD_MOST + 64 * 1024) return [413, "a recording is 8 MB at most (gzipped)"];
  let form: FormData;
  try { form = await request.formData(); } catch { return [400, "an upload is multipart: meta and fight"]; }
  const f = form.get("fight"), metaS = form.get("meta");
  if (!(f instanceof File) || typeof metaS !== "string") return [400, "an upload is multipart: meta and fight"];
  if (f.size > MAX_FIGHT) return [413, "a recording is 8 MB at most (gzipped)"];
  const file = new Uint8Array(await f.arrayBuffer());
  if (!isHeader(await firstLine(file))) return [415, "that isn't an Encounter Recorder recording (gzipped)"];
  let m: Record<string, unknown>;
  try { m = JSON.parse(metaS); } catch { return [400, "meta isn't JSON"]; }
  const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo);
  const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, most) : "");
  const now = Date.now();
  const meta = {
    foe: text(m.foe, 48) || text(m.label, 48) || "a fight", label: text(m.label, 48),
    at: num(m.at, 1_577_836_800_000, now + 60_000), ticks: num(m.ticks, 0, 1_000_000), died: m.died === true,
    taken: num(m.taken, 0, 100_000_000), dealt: num(m.dealt, 0, 100_000_000), size: file.length,
    ...(text(m.moment_missing, 120) ? { moment_missing: text(m.moment_missing, 120) } : {}),
  } as Omit<Fight, "id" | "public" | "up">;
  // (its kill times, if the sender read them: the same shape as POST /<id>?times=1's; bad ones refuse the upload)
  if (m.times !== undefined) {
    const times = readTimes(m.times);
    if (timesRefused(times)) return times;
    meta.times = times;
  }
  // (the collection log slots it filled and its kill count, if the sender read them: 12/03/2026; anything else left out)
  if (Array.isArray(m.slots)) {
    const slots = [...new Set(m.slots.slice(0, 5 * FIGHT_SLOTS_MOST).map((x) => text(x, 60)).filter(Boolean))].slice(0, FIGHT_SLOTS_MOST);
    if (slots.length) meta.slots = slots;
  }
  if (typeof m.kc === "number" && Number.isInteger(m.kc) && m.kc > 0 && m.kc <= 10_000_000) meta.kc = m.kc;
  // (a glimpse, update 10: one of its kinds, anything else left out)
  if (typeof m.glimpse === "string" && (GLIMPSES as readonly string[]).includes(m.glimpse)) meta.glimpse = m.glimpse as Glimpse;
  // (its marks, update 11: each of a kind, with its words; anything else left out)
  if (Array.isArray(m.marks)) {
    const marks: FightMark[] = [];
    for (const x of m.marks.slice(0, FIGHT_MARKS_MOST)) {
      const k = x && typeof x === "object" ? (x as Record<string, unknown>).kind : null;
      const w = x && typeof x === "object" ? text((x as Record<string, unknown>).what, 80) : "";
      if (typeof k === "string" && (GLIMPSES as readonly string[]).includes(k) && w) marks.push({ kind: k as Glimpse, what: w });
    }
    if (marks.length) meta.marks = marks;
  }
  // (its trip, if it's part of one: update 8; a bad one refuses the upload)
  const trip = readTrip(m.trip);
  if (Array.isArray(trip)) return trip;
  if (trip) meta.trip = trip;
  // (its moment, if it carries one: checked as the moment route checks it, and the whole upload refused if it's bad)
  let moment: { file: Uint8Array; tick: number } | null = null;
  const mf = form.get("moment");
  if (mf !== null) {
    if (!(mf instanceof File)) return [400, "the moment is a file part"];
    if (mf.size > MAX_MOMENT) return [413, MOMENT_TOO_BIG];
    const mfile = new Uint8Array(await mf.arrayBuffer());
    if (!(await isMoment(mfile))) return [415, "that isn't a scene moment (gzipped)"];
    const said = form.get("moment_tick") ?? (m.moment_tick !== undefined ? String(m.moment_tick) : null);
    let tick: number | null;
    if (said !== null) {
      if (typeof said !== "string" || !/^\d{1,7}$/.test(said.trim())) return [400, "which tick is the moment? (moment_tick)"];
      tick = parseInt(said.trim());
    } else tick = await momentTick(mfile);
    if (tick === null) return [400, "which tick is the moment? (moment_tick)"];
    if (meta.ticks > 0 && tick > meta.ticks + 1) return [400, "that tick is past the fight's end"];
    moment = { file: mfile, tick };
  }
  // (its moment's picture, update 10, 12/05/2026: discord.ts's "The picture"; with a moment only, and one that isn't a
  // 1200 by 630 PNG left out, never refusing the fight)
  let card: Uint8Array | null = null;
  const cf = form.get("card");
  if (moment && cf instanceof File && cf.size <= CARD_MOST) {
    const b = new Uint8Array(await cf.arrayBuffer());
    if (isCard(b)) card = b;
  }
  // (a turning GIF, 400 by 210, or a still PNG, 1200 by 630)
  // (meta's public: true, false, or "unlisted", 12/02/2026; anything else the relay's FIGHTS_PUBLIC)
  return { meta, file, public: typeof m.public === "boolean" || m.public === "unlisted" ? m.public : null, moment, card };
}

/** The list without what's too old or past the most, and what goes (whose files go too); newest first. days 0: none
 *  too old. A fight kept for good, the featured one, one holding a boss's best time (bestIds), or one that filled a
 *  collection log slot (12/03/2026: the chat's !outside names the kill each slot came from) always stays and isn't
 *  counted against the most. */
export function trimFights(list: Fight[], most: number, days: number, now = Date.now(), featured: string | null = null): { stay: Fight[]; gone: Fight[] } {
  const sorted = [...list].sort((a, b) => b.up - a.up);
  const best = bestIds(list);
  const group = fightGroups(list);
  const stay: Fight[] = [], gone: Fight[] = [];
  // (a trip, or a run of short visits to one boss, counts once against the most: 11/28/2026, the Corporeal Beast's)
  const counted = new Set<string>();
  for (const f of sorted) {
    const g = group.get(f.id) ?? f.id;
    if (f.kept || f.id === featured || best.has(f.id) || f.slots?.length) stay.push(f);
    else if ((counted.has(g) || counted.size < most) && (days <= 0 || now - f.up <= days * 86_400_000)) { stay.push(f); counted.add(g); }
    else gone.push(f);
  }
  return { stay, gone };
}

/** Visits (11/28/2026, Jace: "the meta strategy for killing the Corporeal Beast is to teleport in, lower his defence, and
 *  then teleport out, and repeat this many times ... How can we make it so these short trips don't spam someone's
 *  profile?"): a recording of a boss under VISIT_TICKS that the player survived, followed within VISIT_GAP_MS of its end
 *  by another of the same boss, is one visit of a run; the run ends with the first that isn't a short one (the kill, as a
 *  rule). Update 8's plugin gives such a run a trip of its own; this finds the ones sent before it (ghillie's fights.js,
 *  visitRuns, the same rule). */
export const VISIT_TICKS = 100, VISIT_GAP_MS = 10 * 60_000;

/** Each fight's group: its trip's id ("t:" + id), its visit run's ("v:" + its first fight's id), or none (its own id). */
export function fightGroups(list: Fight[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of list) if (f.trip && f.trip.id) out.set(f.id, "t:" + f.trip.id);
  const byTime = list.filter((f) => !(f.trip && f.trip.id)).sort((a, b) => a.at - b.at);
  let run: Fight[] = [];
  const close = () => { if (run.length > 1) for (const x of run) out.set(x.id, "v:" + run[0].id); run = []; };
  for (const f of byTime) {
    const last = run[run.length - 1];
    const joins = last && last.foe === f.foe && f.at - (last.at + last.ticks * 600) <= VISIT_GAP_MS && f.at >= last.at;
    if (!joins) close();
    if (!joins && !shortVisit(f)) continue;
    run.push(f);
    if (!shortVisit(f)) close();
  }
  close();
  return out;
}

/** A visit that's part of a run: short, and survived. */
export function shortVisit(f: Fight): boolean {
  return !f.died && f.ticks > 0 && f.ticks <= VISIT_TICKS;
}

// ---- the times' history and each boss's best (11/22/2026; the header's "The times' history" and "Each boss's best") --

export const HISTORY_MOST = 2000;

/** A timed kill on the page's record: kept apart from the list and never trimmed with it. */
export interface TimeEntry {
  key: string; // the boss's key (bossKey), the same as the page matches its kill rows by
  boss: string; // whose, as shown: the line's name, else its fight's label, else its foe
  at: number; // when its fight began (unix ms)
  t: number; // the line's tick in the recording
  time: string; // the game's time, as written
  pb?: string; // the personal best the line named, when it isn't this time
  best?: true; // the game called it a personal best
  team?: string; // a raid's team size, as the line said it
  by?: "outside"; // timed by Outside (update 10): kept apart from the game's times, its own bests
  id?: string; // its fight, while that's on the page
  hidden?: true; // its fight was kept to themselves, or unlisted (the owner's history only)
}

/** A boss's name as the page matches it (ghillie's fights.js and outside.js, bossKey): lower case, a leading "The" or
 *  "subdued" aside, anything not a letter or a digit a space, a trailing " mode" aside. */
export function bossKey(name: string): string {
  return String(name || "").toLowerCase().replace(/^(the|subdued) /, "").replace(/[^a-z0-9]+/g, " ").replace(/ mode$/, "").trim();
}

/** The game's time in seconds ("1:02:03.4"), as RuneLite's timeStringToSeconds (ghillie's replay/times.js, seconds). */
export function timeSeconds(s: string): number {
  const p = String(s).split(":");
  if (p.length === 2) return parseInt(p[0], 10) * 60 + parseFloat(p[1]);
  if (p.length === 3) return parseInt(p[0], 10) * 3600 + parseInt(p[1], 10) * 60 + parseFloat(p[2]);
  return parseFloat(s);
}

// (a time's group: its boss, and its team size when it says one; timed by Outside, a group of its own, update 10)
const groupOf = (key: string, team: string | undefined, by?: string) => key + (team ? "|" + team.toLowerCase() : "") + (by ? "|" + by : "");

/** A fight's times as history entries. */
export function historyOf(f: Fight, times: FightTime[] = f.times ?? []): TimeEntry[] {
  return times.map((k) => {
    const boss = k.boss || f.label || f.foe || "a fight";
    const e: TimeEntry = { key: bossKey(boss), boss, at: f.at, t: k.t, time: k.time };
    if (k.pb) e.pb = k.pb;
    if (k.best) e.best = true;
    if (k.team) e.team = k.team;
    if (k.by) e.by = k.by;
    e.id = f.id;
    if (!f.public) e.hidden = true;
    return e;
  });
}

/** The history with a fight's times put in (in place of any it had: times set again), oldest first, at most `most`. */
export function historyPut(history: TimeEntry[], f: Fight, times: FightTime[] = f.times ?? [], most = HISTORY_MOST): TimeEntry[] {
  const rest = history.filter((e) => e.id !== f.id);
  return historyCap(rest.concat(historyOf(f, times)), most);
}

/** Oldest first; past `most`, the oldest go, never a group's quickest nor a time whose fight is still up (unless
 *  nothing else is left to go). */
export function historyCap(history: TimeEntry[], most = HISTORY_MOST): TimeEntry[] {
  const all = [...history].sort((a, b) => a.at - b.at || a.t - b.t);
  if (all.length <= most) return all;
  const quickest = new Map<string, TimeEntry>();
  for (const e of all) {
    const g = groupOf(e.key, e.team, e.by), q = quickest.get(g);
    if (!q || timeSeconds(e.time) < timeSeconds(q.time) - 0.005) quickest.set(g, e);
  }
  const keep = new Set<TimeEntry>([...quickest.values()]);
  for (const e of all) if (e.id) keep.add(e);
  let over = all.length - most;
  const out: TimeEntry[] = [];
  for (const e of all) {
    if (over > 0 && !keep.has(e)) { over--; continue; }
    out.push(e);
  }
  // (only bests and fights still up left, and still too many: the oldest of them go too)
  return out.length > most ? out.slice(out.length - most) : out;
}

/** A new fight's times timed by Outside (update 10), each marked `best` when it's quicker than every Outside time the
 *  page already has for that boss: a personal best of Outside's own, never compared with the game's. The first one
 *  timed for a boss isn't a best (a player with hundreds of kills before has no record here to beat). */
export function outsideBests(history: TimeEntry[], f: Fight): FightTime[] | undefined {
  if (!f.times?.some((k) => k.by === "outside")) return f.times;
  return f.times.map((k) => {
    if (k.by !== "outside") return k;
    const { best: _, ...rest } = k;
    const key = bossKey(k.boss || f.label || f.foe || "a fight"), sec = timeSeconds(k.time);
    const before = history.filter((e) => e.by === "outside" && e.key === key && e.id !== f.id && !e.team);
    const quicker = before.length > 0 && isFinite(sec) && before.every((e) => sec < timeSeconds(e.time) - 0.005);
    return quicker ? { ...rest, best: true as const } : rest;
  });
}

/** The history once fights have gone: trimmed, their times stay without their ids; taken down, their times go. */
export function historyGone(history: TimeEntry[], ids: Iterable<string>, takenDown: boolean): TimeEntry[] {
  const gone = new Set(ids);
  if (takenDown) return history.filter((e) => !e.id || !gone.has(e.id));
  return history.map((e) => {
    if (!e.id || !gone.has(e.id)) return e;
    const { id: _, ...rest } = e;
    return rest;
  });
}

/** The history once a fight's been shown or kept to themselves: its times follow it. */
export function historyPublic(history: TimeEntry[], id: string, shown: boolean): TimeEntry[] {
  return history.map((e) => {
    if (e.id !== id) return e;
    const { hidden: _, ...rest } = e;
    return shown ? rest : { ...rest, hidden: true as const };
  });
}

/** The history as a viewer sees it: the owner's whole; anyone else's without the times of fights kept to themselves.
 *  An id only where its fight is in `list` (what this viewer is shown). */
export function historyShown(history: TimeEntry[], owner: boolean, list: Fight[]): TimeEntry[] {
  const up = new Set(list.map((f) => f.id));
  return history.filter((e) => owner || !e.hidden).map((e) => {
    let o = e;
    if (o.id && !up.has(o.id)) { const { id: _, ...rest } = o; o = rest; }
    if (!owner && o.hidden) { const { hidden: _, ...rest } = o; o = rest; }
    return o;
  });
}

/** The fights holding a boss's best time on file: per boss (and team size, when the time says one), the quickest of the
 *  fights' own times; a tie to the earlier. */
export function bestIds(list: Fight[]): Set<string> {
  return new Set(bestOf(list).keys());
}

/** The same, each with the bosses (their keys) it holds the best of. */
export function bestOf(list: Fight[]): Map<string, string[]> {
  const quickest = new Map<string, { id: string; key: string; sec: number; at: number }>();
  for (const f of list) {
    for (const k of f.times ?? []) {
      const sec = timeSeconds(k.time);
      if (!isFinite(sec)) continue;
      const key = bossKey(k.boss || f.label || f.foe || "a fight"), g = groupOf(key, k.team, k.by), q = quickest.get(g);
      if (!q || sec < q.sec - 0.005 || (Math.abs(sec - q.sec) <= 0.005 && f.at < q.at)) quickest.set(g, { id: f.id, key, sec, at: f.at });
    }
  }
  const out = new Map<string, string[]>();
  for (const q of quickest.values()) {
    const keys = out.get(q.id) ?? [];
    if (!keys.includes(q.key)) keys.push(q.key);
    out.set(q.id, keys);
  }
  return out;
}

/** The list with each fight holding a boss's best marked `best`. Copies; a stored `best` (or the gone switch's
 *  `with_kept`) never counts. */
export function markBest(list: Fight[]): Fight[] {
  const best = bestOf(list);
  return list.map((f) => {
    const { best: _, with_kept: __, ...rest } = f as Fight & { with_kept?: true };
    return best.has(f.id) ? { ...rest, best: true as const } : rest;
  });
}

/** ?bestshow= (the switch gone, 12/03/2026): why, for a page from before. */
export const BEST_SHOW_GONE = "a boss's best is shown with its boss now: the switch is gone";

// ---- the Array's fights (11/26/2026; Jace: "we should add a feature to the front page of Outside.wiki that shows the
// most recently uploaded encounters that have been recorded by people's plugins so people can see what others are up to
// at the moment and how active certain bosses/raids are") ----
//
//   GET <relay>/array/fights?limit=<n>   {"fights": [FeedFight with "name", ...] newest first by when each went up, at
//                                         most n (FEED_LATEST to begin with, FEED_PAGE at most), "bosses": [{"boss", "key",
//                                         "day", "week"}, ...] the busiest FEED_BOSSES first, "day" and "week" (every
//                                         boss's, in all), "days", "since", "at"}
//
// Only fights shown to anyone, on the open list's pages (GET /channels's: handed out, no watch code, not an invite
// waiting): never one kept to themselves, nor a friends-only page's. Kept up as they change, not gathered at each read
// (a read used to wake every channel for GET /channels, and that was undone for the same reason: index.ts's
// Directory.listed): each channel tells the Directory (Channel.tellFeed) whenever one of its fights goes up, is shown or
// kept to themselves, gets its moment or its times, is trimmed or taken down, and the Directory keeps the newest
// FEED_KEPT of the last FEED_DAYS in one row of its storage ("fightFeed"), read once a wake, as the Array's events are.
// A read asks no channel: the open list's rows say which pages are open now, so a page given a watch code drops out at
// once and comes back when it's taken off. Except the first read ever: with no feed stored, the Directory gathers each
// open page's shown fights once (FEED_SEED_MOST pages at most), so what was up before the feed began is in it.
//
// A trimmed fight (its page's days up, or past its most) stays counted for its boss without its id: its page is gone,
// so it isn't listed. Taken down, or kept to themselves, it goes from both. A boss is the fight's label (Encounter
// Recorder's: the boss, or the raid), else its foe, as the page's kill board names it (bossKey); each recording counts
// once, a trip's each. The counts are whole from `since` (FEED_DAYS ago, or later where the feed was full and its
// oldest went): the page says "this week" only when they are. Answered with cache-control max-age=60.

// (FEED_SEED_MOST: the first read's gathering wakes each page it asks, eight at a time, all in that one read's request)
export const FEED_KEPT = 500, FEED_DAYS = 7, FEED_LATEST = 24, FEED_PAGE = 60, FEED_BOSSES = 12, FEED_SEED_MOST = 40;
const FEED_DAY = 86_400_000;

/** A fight as the Array's feed keeps it: what its tile says, and its page's name. */
export interface FeedFight {
  channel: string;
  id?: string; // while its fight is on its page (a trimmed one keeps its count, not its link)
  foe: string;
  label: string;
  at: number; // when it began (unix ms)
  up: number; // when it went up (unix ms): the feed's order
  ticks: number;
  died: boolean;
  moment?: { tick: number }; // its scene moment, if it has one (GET /fights/<channel>/<id>/moment.bin)
  time?: string; // the game's kill time in it, the last it gave (its page's times), as written
  pb?: true; // that time a personal best
  trip?: FightTrip;
}

/** A fight in the feed's shape. */
export function feedOf(channel: string, f: Fight): FeedFight {
  const e: FeedFight = { channel, id: f.id, foe: f.foe, label: f.label, at: f.at, up: f.up, ticks: f.ticks, died: !!f.died };
  if (f.moment) e.moment = { tick: f.moment.tick };
  const k = f.times?.length ? f.times[f.times.length - 1] : null;
  if (k) { e.time = k.time; if (k.best) e.pb = true; }
  if (f.trip) e.trip = { ...f.trip };
  return e;
}

/** The boss a feed entry counts for (its label, else its foe), as shown. */
export function feedBoss(e: { label?: string; foe?: string }): string {
  const b = (e.label || "").trim() || (e.foe || "").trim() || "a fight", k = bossKey(b);
  // (the Nightmare's arena, by whichever name: the Nightmare or Phosani's, as the foe says; two entries on the hiscores.
  // 12/05/2026, Jace: "make sure there is a distincition between normal nightmare and phosanis nightmare")
  if (NIGHTMARE.has(k)) return /^phosani/i.test((e.foe || "").trim()) || k.startsWith("phosani") ? "Phosani's Nightmare" : "The Nightmare";
  return FEED_AS[k] || b;
}
const NIGHTMARE = new Set(["nightmare", "nightmare of ashihama", "sisterhood sanctuary", "phosani s nightmare"]);

/** A fight's name as the pages show it (ghillie's replay/strip.js, name; 12/09/2026, Jace of a Fortis Colosseum run
 *  titled "Serpent shaman, Jaguar warrior and 2 more"): where the foes are several and the recording has a label, the
 *  activity's own name, as feedBoss counts it; a lone foe keeps its own name (a label is often only a place). */
export function fightName(f: { label?: string; foe?: string }): string {
  const foe = (f.foe || "").trim(), label = (f.label || "").trim();
  if (!foe) return label ? feedBoss(f) : "a fight";
  return label && /, | and \d+ more$/.test(foe) ? feedBoss(f) : foe;
}

/** A place or a part the plugin names an encounter by, counted under the boss or raid it belongs to (12/05/2026,
 *  Jace: "shouldn't archive guardian be part of the TFA entry given its a boss from that raid?"): by bossKey. */
export const FEED_AS: Record<string, string> = {
  "archive guardian": "The Fractured Archive",
  "zul andra": "Zulrah",
  "poison waste": "Zulrah",
};

export interface FeedBoss { boss: string; key: string; day: number; week: number }

export interface FeedAnswer {
  fights: (FeedFight & { name: string })[];
  bosses: FeedBoss[];
  day: number; // every boss's over the last day (FEED_BOSSES are listed; these are all of them)
  week: number; // and over FEED_DAYS
  days: number;
  since: number;
  at: number;
}

/** The Array's fights, newest first (by `up`), the newest FEED_KEPT of the last FEED_DAYS. `seeded`: the open pages'
 *  shown fights gathered once (the Directory's first read). `cut`: when the newest one let go for room went up (0:
 *  none yet), so the counts are whole only from after it. */
export class FightFeed {
  list: FeedFight[] = [];
  seeded = false;
  cut = 0;

  static from(saved: unknown): FightFeed {
    const f = new FightFeed();
    if (saved && typeof saved === "object") {
      const s = saved as { list?: unknown; seeded?: unknown; cut?: unknown };
      if (Array.isArray(s.list)) f.list = (s.list as FeedFight[]).filter((e) => e && typeof e.channel === "string" && typeof e.up === "number");
      f.seeded = s.seeded === true;
      f.cut = typeof s.cut === "number" ? s.cut : 0;
    }
    f.list.sort((a, b) => b.up - a.up);
    return f;
  }

  saved(): { list: FeedFight[]; seeded: boolean; cut: number } {
    return { list: this.list, seeded: this.seeded, cut: this.cut };
  }

  /** A channel's fight as it now stands: in (or its entry brought up to date) if it's shown to anyone, else out (kept to
   *  themselves or unlisted: public false either way). Whether the feed changed. */
  put(channel: string, f: Fight, now = Date.now()): boolean {
    const i = this.list.findIndex((e) => e.channel === channel && e.id === f.id);
    if (!f.public) {
      if (i < 0) return false;
      this.list.splice(i, 1);
      return true;
    }
    const e = feedOf(channel, f);
    if (i >= 0) {
      if (JSON.stringify(this.list[i]) === JSON.stringify(e)) return false;
      this.list[i] = e;
    } else this.list.push(e);
    this.list.sort((a, b) => b.up - a.up);
    this.expire(now);
    return true;
  }

  /** A channel's fights gone from its page: trimmed (`takenDown` false: still counted, no longer listed) or taken down
   *  (gone from the feed). Whether the feed changed. */
  gone(channel: string, ids: Iterable<string>, takenDown: boolean): boolean {
    const set = new Set(ids);
    let changed = false;
    this.list = this.list.flatMap((e) => {
      if (e.channel !== channel || !e.id || !set.has(e.id)) return [e];
      changed = true;
      if (takenDown) return [];
      const { id: _, ...rest } = e;
      return [rest];
    });
    return changed;
  }

  /** A channel's every fight out (its page taken back or taken down). Whether the feed changed. */
  drop(channel: string): boolean {
    const n = this.list.length;
    this.list = this.list.filter((e) => e.channel !== channel);
    return this.list.length !== n;
  }

  /** What's older than FEED_DAYS out, and past FEED_KEPT the oldest (`cut` noting the newest of those). Whether the
   *  feed changed. */
  expire(now = Date.now()): boolean {
    const n = this.list.length, from = now - FEED_DAYS * FEED_DAY;
    this.list = this.list.filter((e) => e.up >= from);
    while (this.list.length > FEED_KEPT) this.cut = Math.max(this.cut, (this.list.pop() as FeedFight).up);
    return this.list.length !== n;
  }

  /** The answer for GET /array/fights: only the open pages' (`open`: each open channel and its name as the game shows
   *  it, null for none), the newest `limit` with their links, and every boss's count over the last day and FEED_DAYS. */
  read(open: Map<string, string | null>, now = Date.now(), limit = FEED_LATEST, boss = ""): FeedAnswer {
    const week = now - FEED_DAYS * FEED_DAY, day = now - FEED_DAY;
    const shown = this.list.filter((e) => open.has(e.channel) && e.up >= week);
    // (one boss's: as many as the feed keeps, not a page of them; 11/26/2026)
    const n = Math.max(1, Math.min(boss ? FEED_KEPT : FEED_PAGE, Math.floor(limit) || FEED_LATEST));
    // (?boss=: only that boss's, by the key the counts below go by; 11/26/2026, Jace: a boss's name under "busiest this
    // week" pressed "shows all of the recent kills/recorded encounters at that boss")
    const keyOf = (e: FeedFight) => { const b = feedBoss(e); return bossKey(b) || b.toLowerCase(); };
    const fights = shown.filter((e) => e.id && (!boss || keyOf(e) === boss)).slice(0, n).map((e) => ({ ...e, name: open.get(e.channel) || e.channel }));
    const bosses = new Map<string, FeedBoss & { last: number }>();
    let inDay = 0;
    for (const e of shown) {
      if (e.up >= day) inDay++;
      const boss = feedBoss(e), key = bossKey(boss) || boss.toLowerCase();
      let b = bosses.get(key);
      // (named as its newest says it: the list is newest first)
      if (!b) bosses.set(key, (b = { boss, key, day: 0, week: 0, last: e.up }));
      b.week++;
      if (e.up >= day) b.day++;
    }
    const top = [...bosses.values()].sort((a, b) => b.week - a.week || b.day - a.day || b.last - a.last).slice(0, FEED_BOSSES)
      .map(({ last: _, ...b }) => b);
    return { fights, bosses: top, day: inDay, week: shown.length, days: FEED_DAYS, since: Math.max(week, this.cut), at: now };
  }
}

// ---- every boss's encounters still up (12/05/2026; Jace: "expand the encounters directory so people can choose from
// any boss and see all of the available recorded encounters on the website/relay for said boss") ----
//
// The feed above keeps a week (and FEED_KEPT at most), so a boss pressed under "busiest" listed only that week's. This
// keeps every fight still on its page and shown to anyone, however old (a page's own keeping decides: FIGHTS_MOST,
// FIGHTS_DAYS, the kept ones), told by the same tellings as the feed (Channel.tellFeed), in the Directory's storage:
//   "up:<channel>"  that page's (FeedFight[], newest first; FIGHTS_MOST + FIGHTS_KEPT at most, so a small row)
//   "upSum"         {seeded, ch: {<channel>: {<boss key>: [boss as shown, how many, newest up]}}}: what each page has
//                   of each boss, so the every-boss list is one row's read and a boss's list reads only its pages' rows
// A trimmed or taken-down fight goes (it's no longer anywhere to open). Read with the open list as the feed is, so a
// page with a watch code or taken back drops out at once:
//   GET /array/fights's "every": [{"boss", "key", "n", "last"}] every boss with one up, by name (no extra request)
//   GET /array/fights?boss=<key>: that boss's every one still up, newest first (UP_BOSS_MOST at most)
// The first read with no "upSum" stored gathers every open page's shown fights once (UP_SEED_MOST pages at most).

export const UP_BOSS_MOST = 1000, UP_SEED_MOST = 400;

// (UP_SUM_V: how feedBoss names bosses; a stored upSum of another is made again from the rows: 2, FEED_AS and the
// Nightmare's two, 12/05/2026)
export const UP_SUM_V = 2;
export type UpSum = { seeded: boolean; v?: number; ch: Record<string, Record<string, [string, number, number]>> };

export function upSumFrom(saved: unknown): UpSum {
  const s = (saved && typeof saved === "object" ? saved : {}) as { seeded?: unknown; ch?: unknown };
  const ch = s.ch && typeof s.ch === "object" ? (s.ch as UpSum["ch"]) : {};
  return { seeded: s.seeded === true, v: typeof (s as { v?: unknown }).v === "number" ? (s as { v: number }).v : 1, ch };
}

/** The key a feed entry counts under (the busiest list's). */
export function feedKey(e: { label?: string; foe?: string }): string {
  const b = feedBoss(e);
  return bossKey(b) || b.toLowerCase();
}

/** A page's row with a fight as it now stands (in if shown to anyone and not a glimpse, else out): the new row, or null
 *  if it's unchanged. */
export function upPut(row: FeedFight[], channel: string, f: Fight): FeedFight[] | null {
  const i = row.findIndex((e) => e.id === f.id);
  if (!f.public || f.glimpse) {
    if (i < 0) return null;
    return row.filter((_, j) => j !== i);
  }
  const e = feedOf(channel, f), out = row.slice();
  if (i >= 0) {
    if (JSON.stringify(row[i]) === JSON.stringify(e)) return null;
    out[i] = e;
  } else out.push(e);
  return out.sort((a, b) => b.up - a.up);
}

/** A page's row without the fights gone (trimmed or taken down): the new row, or null if it's unchanged. */
export function upGone(row: FeedFight[], ids: Iterable<string>): FeedFight[] | null {
  const set = new Set(ids), out = row.filter((e) => !e.id || !set.has(e.id));
  return out.length === row.length ? null : out;
}

/** What a page's row has of each boss: {key: [boss as its newest names it, how many, newest up]}. */
export function upSummary(row: FeedFight[]): Record<string, [string, number, number]> {
  const out: Record<string, [string, number, number]> = {};
  for (const e of row) {
    if (!e.id) continue;
    const k = feedKey(e), had = out[k];
    if (!had) out[k] = [feedBoss(e), 1, e.up];
    else { had[1]++; if (e.up > had[2]) { had[2] = e.up; had[0] = feedBoss(e); } }
  }
  return out;
}

export interface EveryBoss { boss: string; key: string; n: number; last: number }

/** Every boss with an encounter up on an open page, by name (a leading "the" aside, as the key goes). */
export function everyBoss(sum: UpSum, open: Map<string, string | null>): EveryBoss[] {
  const all = new Map<string, EveryBoss>();
  for (const [ch, bosses] of Object.entries(sum.ch)) {
    if (!open.has(ch)) continue;
    for (const [key, [boss, n, last]] of Object.entries(bosses)) {
      const b = all.get(key);
      if (!b) all.set(key, { boss, key, n, last });
      else { b.n += n; if (last > b.last) { b.last = last; b.boss = boss; } }
    }
  }
  return [...all.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** The open pages whose rows have a boss's (to read only those). */
export function upPagesWith(sum: UpSum, open: Map<string, string | null>, key: string): string[] {
  return Object.keys(sum.ch).filter((ch) => open.has(ch) && sum.ch[ch][key]);
}

/** A boss's every encounter up, from its pages' rows, newest first, with each page's name. */
export function upBoss(rows: Map<string, FeedFight[]>, open: Map<string, string | null>, key: string, most = UP_BOSS_MOST): (FeedFight & { name: string })[] {
  const out: (FeedFight & { name: string })[] = [];
  for (const [ch, row] of rows) {
    if (!open.has(ch)) continue;
    for (const e of row) if (e.id && feedKey(e) === key) out.push({ ...e, name: open.get(ch) || ch });
  }
  return out.sort((a, b) => b.up - a.up).slice(0, most);
}
