// The portal's relay on Cloudflare: a Worker in front, a Durable Object per channel behind it (channel.ts).
//
//   ws(s)://<relay>/transmit/<channel>?key=<key>&code=<watch code>     the capture
//   ws(s)://<relay>/sound/<channel>?key=<key>                          the sound
//   ws(s)://<relay>/desk/<channel>?key=<key>&name=<name in the chat>   the chat window
//   ws(s)://<relay>/desk/<channel>?tend=<token>          the page tending its own chat (a token from POST /tend/<channel>)
//   ws(s)://<relay>/watch/<channel>?code=<watch code>                  a viewer (Outside)
//   ws(s)://<relay>/game/<channel>?key=<key>&v=<its version>           the Outside plugin: the player's game state (game.ts)
//   GET <relay>/game/<channel>?code=<watch code>                       the game state kept, and whether the plugin's connected
//   POST <relay>/game/<channel>?key=<key>                              the Hub's plugin: a snapshot, what they're doing (11/16/2026)
//   POST <relay>/dink/<channel>?key=<key>                              Dink, as to a Discord webhook (a fallback)
//   /clips/<channel>...                                                 clips on the player's Outside page (clips.ts)
//   /fights/<channel>...                                                recorded fights on the player's page, their scene moments (fights.ts)
//   POST <relay>/recap/<channel>/<id>[?code=]                           an encounter's recap from its ticks' facts, written by Workers AI and kept (recap.ts; 12/05/2026)
//   /keep/<channel>/<bank|model|clog>                                   their bank, their model and their collection log, for the page (keep.ts)
//   /keep/<channel>/layout                                              the page's arrangement and theme song (keep.ts; 11/21/2026)
//   /link/<channel>[/<other>]?key=<key>                                alts under one page: a code, claimed, shown, unlinked (link.ts; update 11)
//   GET <relay>/log/<channel>?page=<words>                              one page of their collection log and its kill counts, for the chat's !outside (log.ts; 12/03/2026),
//                                                                       with the recorded kill each slot came from; ?replay=<words>, their newest fight shown to anyone
//   POST|GET /edit/<channel>                                            a token to edit the page from the page (channel.ts)
//   /emotes/<channel>...                                                the broadcaster's own emotes (emotes.ts)
//
// Channels are handed out by the relay's owner (Authorization: Bearer <ADMIN_TOKEN>, a Worker secret):
//   POST   /admin/channels/<channel>    a new key for it: {"channel", "key", "code"} (code: the attach code)
//   DELETE /admin/channels/<channel>    taken back: its transmitter cut off, its key refused
//   GET    /admin/channels              the channels handed out (live, title, client: its last transmitter's version;
//                                       by: the channel whose invite it came from, null for the keeper's own)
// The attach code (the station key) is "outstation1:" ("portal1:" before 11/06/2026) and base64url JSON {"relay", "channel", "key"}: the client takes it in one paste.
//
// Invites (11/07/2026, Jace: "each of my friends being able to pass out a few keys so that way the platform propagates
// easier", "people earning more invites through streaming"): an outstation hands out channels of its own, as the keeper
// does, three to begin with and one more every 10 hours on air (channel.ts, invites):
//   GET    /invites/<channel>?key=<key>                       {"left", "earned", "used", "hours", "next_in_s"}
//   POST   /invites/<channel>  {"key", "player"}              a new channel for that player: {"channel", "key", "code", "left"}
// The new channel's row in the Directory says whose invite it came from ("by"), in GET /admin/channels and in the open
// outstations' list (GET /channels); the inviter's channel keeps the names it's invited. Taking a channel back takes
// nothing back from the channels it invited, or gives its inviter the invite back. Till its key is first used (an invite
// not taken up yet, 11/08/2026) the open outstations' list leaves it out and counts it under its inviter ("pending").
//
// Asking for a portal (11/06/2026), so nobody has to email the keeper for a code:
//   POST   /requests/<channel>  {"player", "note", "pickup"}   a friend's client asks for that player's channel
//   GET    /requests/<channel>?pickup=<secret>                waiting / given (the attach code, once) / turned down
//   DELETE /requests/<channel>?pickup=<secret>                the asker takes it back
//   GET    /admin/requests                                    the keeper's list of those waiting
//   POST   /admin/requests/<channel>                          handed out: the code waits for the asker's client
//   DELETE /admin/requests/<channel>                          turned down
// Only the pickup's SHA-256 is kept; the attach code is kept only until the asker's client collects it.
//
// Anomaly reports (11/06/2026, Jace: "build both routes"): a friend's outstation sends a report of something gone wrong
// (their words, and the station log with its keys, codes and webhook addresses taken out by the client), only when
// they press "send to the listening post"; the keeper reads them in his station's drawer.
//   POST   /reports  {"kind", "channel", "key", "name", "note", "log", "version", "windows"}   kind: "anomaly" (the
//                    default) or "requisition" (11/06/2026, Jace: "requests can also come straight to my outstation
//                    client": something wanted, a feature request, with no log)   (channel and key optional:
//                    with them the report says it's that channel's, checked; without, the name is as they typed it)
//   GET    /admin/reports              the reports, newest first
//   DELETE /admin/reports/<id>         one read and done with
// At most REPORTS_KEPT (50) and REPORT_DAYS (30) days each; REPORTS_AN_HOUR (5) from one address; a log at most
// REPORT_LOG (64 KB), a note at most 1,000 characters.
//
// A notice from the keeper to every portal (11/06/2026): one line every friend's client shows in its chat.
//   GET    /admin/notice              the notice now ({"notice": {"text", "at"}} or {"notice": null})
//   PUT    /admin/notice  {"text"}    a new one, sent at once to every desk connected and to each that connects
//   DELETE /admin/notice              taken down
//
// The aether (11/07/2026, Jace: "a global chat… reminds me of IRC and AOL Instant Messenger. i want this to feel like a
// real network people are joining"): one room for every outstation and visitor, one Durable Object (aether.ts):
//   ws(s)://<relay>/aether?name=<name>&device=<random id>          a visitor (its name not an outstation's: the Directory's)
//   ws(s)://<relay>/aether?channel=<channel>&key=<key>&v=<version>  an outstation, its key checked by its channel
//   GET    /aether                    the last 30 lines and how many are here, for a page before it joins
//   GET    /admin/aether              the keeper's: every line kept with who wrote it, and the bans
//   POST   /admin/aether/unsay {"id"}  /ban {"id"}  /unban {"who"}
//
// The Array's events (11/08/2026, Jace: each outstation on outside.wiki's front page should look alive, its icon popping
// "+1"; array.ts): a kill, a level, a pet, a big drop, a log slot or a clue, from each open outstation's field reports
// while it's live, kept in the Directory's storage (the last 500, since 11/10/2026; one channel adds 10 a minute at most):
//   GET    /array/events?since=<cursor>   {"events": [{"id", "at", "channel", "kind", ...}], "next": <cursor>}
//   POST   /admin/array  {"channel", "events": [{"kind", ..., "at"}]}   the keeper's: a real event the feed lost, put back
//
// The Array's fights (11/26/2026; fights.ts, "The Array's fights"): the newest encounters shown to anyone on the open
// outstations' pages, and the busiest bosses over the last day and week, for outside.wiki's front page; each channel
// tells the Directory as its fights change, kept in its storage ("fightFeed"):
//   GET    /array/fights?limit=<1-60>[&boss=<key>]   (boss: that boss's every one still up on a page, 12/05/2026; the counts all the same; "every": every boss with one up) {"fights": [{"channel", "name", "id", "foe", "label", "at", "up", "ticks", "died",
//                                       "moment"?, "time"?, "pb"?, "trip"?}], "bosses": [{"boss", "key", "day", "week"}],
//                                       "day", "week", "days", "since", "at"}
//
// Settling (11/08/2026 to 11/10/2026, gone): an outstation once chose where it stood on outside.wiki's globe. The globe
// now shows only real positions on the land, and every other outstation at the receiver, so homes have no use (Jace's
// decision, 11/10/2026). An app built between the two still has the button: its POST /settle, and anything else on
// /settle/<channel> or /home/<channel>, is answered 410 with a line it shows (SETTLING_GONE).
//
// Shooting stars (11/08/2026; stars.ts): the crashed stars the plugins have found, kept in the Directory's storage
// (11/10/2026; two hours each) with the outstation that found each first (11/09/2026), for the globe:
//   GET    /stars    {"stars": [{"world", "x", "y", "site", "tier", "found", "seen", "by", "reports"}]}
//
// The almanac (11/09/2026; almanac.ts): Jagex's news, the world list (its seasons) and the Wiki's prices (the day's
// movers), for the globe, each fetched by the relay alone on its own schedule and kept in the Directory's storage. The
// Cron Trigger (wrangler.jsonc, every 5 minutes: scheduled, below) asks it to refresh whatever's due:
//   GET    /almanac          {"at", "updates", "worlds", "market", "sources"}
//   GET    /admin/almanac    each source's schedule and last error; POST: every source asked now
//
// Supporters (12/03/2026; support.ts, docs/protocol.md "Supporters"): a thanks mark on a page, set by hand, unlocking
// nothing. GET /proof/<channel> carries it as {"supporter": {"since": "YYYY-MM-DD"}} while it lasts.
//   GET    /admin/supporters                                   every mark: [{channel, since, until, ended}]
//   GET    /admin/supporters/<channel>                         one page's mark as stored ({"supporter": … | null})
//   PUT    /admin/supporters/<channel>  {"since"?, "until"?}   set (since: a day, today if left out; until: epoch ms)
//   DELETE /admin/supporters/<channel>                         taken off
//
// Founders (12/03/2026; support.ts "Founders", docs/protocol.md "Founders"): the first 100 pages, numbered by when the
// relay first had each; the teal mark that was the field researcher's. GET /proof/<channel> carries it as
// {"founder": {"no", "since", "for"?}}. (/admin/researchers answers 410: the mark is this one now.)
//   GET    /admin/founders                                     the list: {founders: [{no, channel, since}], most}
//   GET    /admin/founders/<channel>                           the founder's line as stored ({"researcher": … | null})
//   PUT    /admin/founders/<channel>  {"for"}                  a line of what they did (120 at most)
//   DELETE /admin/founders/<channel>                           the line taken off (the number stays)
//
// The record badge raised by hand (12/03/2026; channel.ts badgesTold): the encounters a player recorded before the page
// counted them (the count began at the badges' ship from the fights then kept, which are trimmed). Never lowered.
//   PUT    /admin/badges/<channel>  {"record": n}              raised to n if higher; answers {"record": n} as kept
//
// Trips put together by hand (12/03/2026; fights.ts tripsTold): fights sent before update 8 have none, so each kill shows
// alone. Each group, of one foe and in no trip yet, gets a new trip numbered by time (no end: it isn't known).
//   PUT    /admin/trips/<channel>  {"trips": [[id, …], …]}     answers {"trips": [{id, fights: [id, …]}]}
//
// Your year (11/10/2026; record.ts, docs/record.md): each player's record of their own travels, sealed by their app
// with a key only their own computers hold (the relay stores ciphertext only), and the public summary they may post:
//   POST   /record/<channel>/token?key=<key>   {"read", "write"}   the record key's tokens, their SHA-256 kept
//   PUT    /record/<channel>/<id>?key=<key>    a sealed chunk;   DELETE /record/<channel>/<id>?key=   one gone
//   DELETE /record/<channel>?key=<key>         everything: the chunks, the tokens, the public summary
//   GET    /record/<channel>[?data=1&after=]   Authorization: Bearer <read token>
//   PUT, DELETE /year/<channel>   ?key=<key> or Authorization: Bearer <write token>;   GET /year/<channel>   anyone's (?brief=1: what an Outside page shows of it)
// Taking a channel back (DELETE /admin/channels/<channel>) deletes its record and summary too: nobody could manage them.

import { DurableObject } from "cloudflare:workers";
import { FILE_PREFIXES, foundersMoved } from "./move";
import { Channel, CLAIMS_AN_ADDRESS, CLAIMS_A_DAY, PLAYER, type Env, type Listing } from "./channel";
import { Aether } from "./aether";
import { type ArrayEvent, ArrayFeed, type FeedWhole, type Lost, arrayAnswer, arrayBackfill, arraySince, feedRead, feedReadOf } from "./array";
import { Held, type HeldAnswer, type Route, answerOf, holdMs, isOk, keptOf } from "./held";
import { PRESENCE_FRESH_MS, type StarReport, WHERE_FRESH_MS } from "./game";
import { StarList } from "./stars";
import { fileKey, serveFile, ID } from "./clips";
import { FEED_LATEST, FEED_SEED_MOST, FightFeed, fightsOn, type Fight, type FeedFight, type UpSum, UP_SEED_MOST, UP_SUM_V, everyBoss, feedBoss, upBoss, upGone, upPagesWith, upPut, upSumFrom, upSummary } from "./fights";
import { emoteKey } from "./emotes";
import { type PagesHeld, board, bosses, dropPage, goneFights, kills, putFight, ready, syncPages } from "./sql";
import { MIGRATIONS } from "./migrations";
const CORS_KEEP = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, POST, DELETE",
                    // (authorization: the page's own editing or tending token, for its layout; 11/21/2026)
                    "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400" };
import { attachCode, oneLine, pyjson, relayOf } from "./text";
import { Almanac, type Day, type Kept, freshKept, httpFetch, urls } from "./almanac";
import { LISTING_CHECK_MS, ListedRows, keptRow } from "./listed";
import { Records, CHUNK_ID, RECORD_CHUNK, YEAR_MOST, answer as recordAnswer, CORS as RECORD_CORS } from "./record";
import { Lookups } from "./lookups";
import { iconKey, want as lookupWant } from "./lookup";
import { BACKUP_DAYS, BACKUP_PREFIX, DAY_RE, type Written, backupDay, backupDue, backupStorage, daysToDrop, seal } from "./backup";
import { laneOf, tooMany, withinLimits } from "./limits";
import { recapFor } from "./recap";
import { type DroughtRow, droughtPut, droughtShown, readRow as droughtRow } from "./drought";
import { NEAR_MS } from "./playstyle";
import { type Book, type Ledger, type Side, call as forecastCall, earnFight, expire as forecastExpire, mine as forecastMine, openPut, purse, readForecast, settle as forecastSettle, settledLine, shown as forecastShown } from "./forecast";
const RECAP_BODY = 4096; // (a recap's facts: about 700 bytes)
import { type Support, FOUNDERS_MOST, founderNo, foundersFrom, supportList } from "./support";

export { Channel, Aether, Records, Lookups };

// the held answers (12/02/2026; held.ts): the Directory's public reads kept in this isolate's memory for a few seconds
// (the fights' own: their keys come from any ?boss=, and so many can't push /channels and the rest out)
const HELD = new Held<HeldAnswer>(), HELD_FIGHTS = new Held<HeldAnswer>();
const HELD_FEED = new Held<FeedWhole>(1);
/** The Directory's part of GET /globe (its own GET /globe), held by which parts were asked. */
type GlobeWhole = { channels: unknown[]; pending: unknown[]; feed: FeedWhole; stars?: unknown[]; almanac?: unknown };
const HELD_GLOBE = new Held<GlobeWhole>(4);

/** A public read of the Directory through the hold: the held answer while it's fresh, else `ask`'s (a 200 held for the
 *  route's time, HELD_SECONDS's if set; "0" holds nothing and asks every time, as before). */
async function heldRead(key: string, route: Route, env: Env, ask: () => Promise<Response>): Promise<Response> {
  const ms = holdMs(route, env.HELD_SECONDS);
  if (!(ms > 0)) return ask();
  return answerOf(await (route === "fights" ? HELD_FIGHTS : HELD).through(key, ms, async () => keptOf(await ask()), isOk));
}

const ROLES = new Set(["transmit", "watch", "desk", "sound", "game"]);
const NAME = /^[A-Za-z0-9_.~-]{1,64}$/;
/** What /settle and /home answer now settling's gone (11/10/2026): the old app shows a 410's "error" as it is. */
const SETTLING_GONE = "settling has gone: the globe now shows each outstation where it really is, or at the receiver";
const MAX_POST = 16 * 1024 * 1024;

const ASKS_AN_HOUR = 3; // requests from one address in an hour
const WAITING_MOST = 50; // requests waiting at once, everyone's
const WAIT_DAYS = 14, PICKUP_DAYS = 7; // a request not answered in this long goes; an answer not collected, too
const DAY = 86_400_000;
const REPORTS_KEPT = 50, REPORT_DAYS = 30, REPORTS_AN_HOUR = 5, REPORT_LOG = 64 * 1024, REPORT_NOTE = 1000;

interface Report {
  id: string;
  kind: "anomaly" | "requisition"; // something gone wrong, or something wanted (a feature request)
  at: number;
  channel: string; // checked against its key ("" when none was given, or it didn't match)
  name: string; // as they typed it (or the channel)
  note: string;
  log: string;
  version: string;
  windows: string;
}

interface Ask {
  channel: string;
  player: string; // the name as they typed it
  note: string; // how the keeper knows them (their words, one line)
  at: number;
  pickup: string; // the SHA-256 of the secret only the asker's client holds
  state: "waiting" | "given" | "turned down";
  code?: string; // the attach code, until it's collected
  decided?: number;
}

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// the channels handed out, for the owner's list; and the requests for one
/** How often each of the Array's players is updated on Wise Old Man (womTick), and how many a tick at most. */
const WOM_UPDATE_EVERY = 20 * 3_600_000, WOM_UPDATES_A_TICK = 4;

/** The names whose Wise Old Man update is due (never, or `every` ago), the longest waiting first, `most` at most. */
export function womDue(names: string[], last: Record<string, number>, now: number, every: number, most: number): string[] {
  const seen = new Set<string>();
  return names.filter((n) => { const k = n.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return now - (last[k] || 0) >= every; })
    .sort((a, b) => (last[a.toLowerCase()] || 0) - (last[b.toLowerCase()] || 0)).slice(0, most);
}

export class Directory extends DurableObject<Env> {
  asks = new Map<string, number[]>(); // an address -> when it asked (in memory: a sleep forgets, which only loosens it)
  reportsFrom = new Map<string, number[]>(); // an address -> when it sent a report (the same)
  // the channels handed out (their "c:" rows), each with whose invite it came from (null: the keeper's own), till one's
  // handed out or taken back
  given: Map<string, string | null> | null = null;
  // the open portals (GET /channels, 11/07/2026): each channel's row as it last told it (Channel.tellListing), or as it
  // answered when asked. A read used to ask every channel handed out for its status, waking each: a request to every
  // channel each time the outstations page (every 20 s while open) or any friend's client (every minute) read the list.
  // In storage ("listed") since 11/10/2026, read once a wake (listedRows; listed.ts): in memory only, the first read
  // after each sleep asked every channel again, and the Directory sleeps about 10 s after its last request. Following's
  // "where" and the "activity" are never written there, only held in memory with the row (SAFETY.md).
  listed: Promise<ListedRows> | null = null;
  // how many times each channel's been asked for its row since this wake (for the tests' GET /test/listed only)
  asked = new Map<string, number>();
  // the Array's events (11/08/2026; array.ts): each told by its channel (Channel.tellArray) while it's live and listed.
  // In storage ("array") since 11/10/2026, read once a wake (arrayFeed): the Directory holds no sockets or timers, so
  // Cloudflare puts it to sleep about 10 seconds after its last request, and in memory only the feed lasted that long.
  array: Promise<ArrayFeed> | null = null;
  // shooting stars (11/08/2026; stars.ts): each told by the channel whose plugin found it (Channel.takeStar), kept with
  // its first listed finder. In storage ("stars") since 11/10/2026, the same way (starList).
  stars: Promise<StarList> | null = null;
  // the almanac (11/09/2026; almanac.ts): what's kept is in storage ("alm:kept", the two days' prices "alm:latest" and
  // "alm:before", the names "alm:names"), read once a wake; refreshed by the Cron Trigger (POST /almanac/tick)
  alm: Promise<Almanac> | null = null;
  // the Array's fights (11/26/2026; fights.ts, "The Array's fights"): each told by its channel (Channel.tellFeed) as it
  // changes, in storage ("fightFeed"), read once a wake (fightFeed); the first read's gathering, while it runs (seeding)
  feed: Promise<FightFeed> | null = null;
  seeding: Promise<void> | null = null;
  // every boss's encounters still up (12/05/2026; fights.ts): each page's row ("up:<channel>") and what each has of each
  // boss ("upSum", read once a wake, upSumRead); the first read's gathering, while it runs (upSeeding)
  up: Promise<UpSum> | null = null;
  upSeeding: Promise<void> | null = null;
  // the hiscores and kill history in SQL (12/05/2026; sql.ts): what D1's pages table holds of the open list, as this
  // wake last wrote it (null: read it at the next sync), and the writes in order, one after another
  sqlHeld: PagesHeld | null = null;
  sqlChain: Promise<void> = Promise.resolve();

  /** A write to the SQL copy (sql.ts), after the ones before it. Never throws and never holds up what called it longer
   *  than its own write: unbound, or D1 failing (its Free plan's day used, a deploy before the schema), it's skipped. */
  sql(write: (db: D1Database) => Promise<unknown>): Promise<void> {
    const db = this.env.DB;
    if (!db) return Promise.resolve();
    this.sqlChain = this.sqlChain.then(async () => {
      try { await ready(db, MIGRATIONS); await write(db); }
      catch (e) { this.sqlHeld = null; console.warn("sql:", String(e)); }
    });
    return this.sqlChain;
  }

  /** The first page to put up a kill of each boss ({boss, lowercased: {channel, at}}; the pathfinder badge, 12/08/2026).
   *  The first time it's asked for, from the SQL copy's kills (the earliest of each boss), and each of those pages told
   *  how many are theirs (POST /_badges {first: n}); with no SQL copy, from now on. */
  async firstsSeeded(): Promise<Record<string, { channel: string; at: number }>> {
    const had = await this.ctx.storage.get<Record<string, { channel: string; at: number }>>("firsts");
    if (had) return had;
    const firsts: Record<string, { channel: string; at: number }> = {};
    const db = this.env.DB;
    if (db) {
      try {
        await ready(db, MIGRATIONS);
        const r = await db.prepare("SELECT f.boss AS boss, f.channel AS channel, MIN(f.started_at) AS at FROM fights f JOIN kill_times t ON t.channel = f.channel AND t.fight_id = f.id WHERE f.died = 0 GROUP BY f.boss_key").all<{ boss: string; channel: string; at: number }>();
        for (const row of r.results || []) if (row && row.boss && row.channel) firsts[String(row.boss).toLowerCase()] = { channel: row.channel, at: row.at };
      } catch (e) { console.warn("firsts:", String(e)); }
    }
    await this.ctx.storage.put("firsts", firsts);
    const per: Record<string, number> = {};
    for (const v of Object.values(firsts)) per[v.channel] = (per[v.channel] || 0) + 1;
    for (const [ch, n] of Object.entries(per)) {
      this.ctx.waitUntil(this.env.CHANNEL.get(this.env.CHANNEL.idFromName(ch)).fetch(new Request("https://channel/_badges",
        { method: "POST", headers: { "x-channel": ch, "content-type": "application/json" }, body: JSON.stringify({ first: n }) })).then(() => undefined, () => undefined));
    }
    return firsts;
  }

  /** The SQL copy's pages brought to the open list as it stands (nothing asked of any channel: one with no row yet is
   *  left closed till it tells its row). Writes only a change. */
  sqlPages(): Promise<void> {
    return this.sql(async (db) => { this.sqlHeld = await syncPages(db, await this.openNames(false), this.sqlHeld); });
  }

  /** The open portals' rows, read from storage once a wake (a failed read is tried again by the next request). */
  listedRows(): Promise<ListedRows> {
    this.listed ??= this.ctx.storage.get("listed").then((saved) => ListedRows.from(saved), (e) => { this.listed = null; throw e; });
    return this.listed;
  }

  /** The rows written to storage if they've changed (ListedRows.changed): one row. Nothing's waited on between the
   *  change and this, so each write is the whole list as it stands; saved() leaves "where" and "activity" out. */
  saveListed(rows: ListedRows): Promise<void> | undefined {
    if (!rows.changed(this.listingCheck())) return;
    // (and the SQL copy's open pages, if a row's change opened or closed one: sql.ts)
    return this.ctx.storage.put("listed", rows.saved()).then(() => this.sqlPages());
  }

  /** How old a live row may be before it's asked for again (LISTING_CHECK_MS; the tests' LISTING_CHECK_SECONDS). */
  listingCheck(): number {
    return (parseFloat(this.env.LISTING_CHECK_SECONDS || "") * 1000) || LISTING_CHECK_MS;
  }

  /** The Array's feed, read from storage once a wake (a failed read is tried again by the next request). */
  arrayFeed(): Promise<ArrayFeed> {
    this.array ??= this.ctx.storage.get("array").then((saved) => ArrayFeed.from(saved), (e) => { this.array = null; throw e; });
    return this.array;
  }

  /** The feed as anyone may read it (12/25/2026): without the events of a page that's friends only now, those told while
   *  it was still open among them (sburb's old kills had stayed on the front page after he closed his page). Left out as
   *  it's read, so a page opened again has them back. */
  async arrayShown(): Promise<FeedWhole> {
    const { events, last } = (await this.arrayFeed()).whole(), { rows } = await this.listedRows();
    return { events: events.filter((e) => !rows.get(e.channel)?.row.code), last };
  }

  /** The shooting stars, read from storage once a wake (the same). */
  starList(): Promise<StarList> {
    this.stars ??= this.ctx.storage.get("stars").then((saved) => StarList.from(saved), (e) => { this.stars = null; throw e; });
    return this.stars;
  }

  /** The stars written to storage if they've changed (a report taken, or one past its time gone): one row. Nothing's
   *  waited on between the change and this, so each write is the whole list as it stands, in the order they came. */
  saveStars(list: StarList): Promise<void> | undefined {
    if (!list.changed) return;
    list.changed = false;
    return this.ctx.storage.put("stars", list.saved());
  }

  almanac(): Promise<Almanac> {
    this.alm ??= (async () => {
      const got = await this.ctx.storage.get<unknown>(["alm:kept", "alm:latest", "alm:before", "alm:names"]);
      return new Almanac((got.get("alm:kept") as Kept | undefined) ?? freshKept(), (got.get("alm:latest") as Day | undefined) ?? null,
                         (got.get("alm:before") as Day | undefined) ?? null, (got.get("alm:names") as Record<string, string> | undefined) ?? {},
                         httpFetch, urls(this.env.ALMANAC_UPSTREAM));
    })();
    return this.alm;
  }

  /** The almanac refreshed (every source, with force; else what's due), and what changed written. */
  async almanacRefresh(force: boolean): Promise<Almanac> {
    const a = await this.almanac();
    await a.refresh(force);
    const out: Record<string, unknown> = {};
    for (const k of a.dirty) out["alm:" + k] = k === "kept" ? a.kept : a[k];
    a.dirty.clear();
    if (Object.keys(out).length) await this.ctx.storage.put(out);
    return a;
  }

  /** The day's backup (backup.ts): this object's storage, the aether's and every channel handed out, the bucket's
   *  inventory, the manifest; then days older than BACKUP_DAYS let go. Each part's failure is written down, never fatal. */
  async backupNow(): Promise<Record<string, unknown>> {
    const env = this.env, bucket = env.CLIPS, token = env.ADMIN_TOKEN || "";
    const day = backupDay(Date.now()), at = BACKUP_PREFIX + day + "/", files: Written[] = [];
    if (!bucket || token.length < 16) return { day, error: "no ADMIN_TOKEN or bucket: no backups" };
    const step = async (file: string, run: () => Promise<Written>) => {
      try { files.push(await run()); } catch (e) { files.push({ file, bytes: 0, error: String(e).slice(0, 200) }); }
    };
    await step("directory.obk", () => backupStorage(this.ctx.storage, env, day, "directory.obk"));
    await step("aether.obk", async () => (await env.AETHER.get(env.AETHER.idFromName("aether")).fetch("https://aether/backup?day=" + day, { method: "POST" })).json<Written>());
    const names = [...(await this.ctx.storage.list({ prefix: "c:" })).keys()].map((k) => k.slice(2)).filter((n) => NAME.test(n));
    for (const n of names) {
      await step("channels/" + n + ".obk", async () => {
        const r = await channelStub(env, n).fetch(new Request("https://channel/_backup?day=" + day, { method: "POST", headers: { "x-channel": n } }));
        return r.ok ? r.json<Written>() : { file: "channels/" + n + ".obk", bytes: 0, error: "HTTP " + r.status };
      });
    }
    await step("r2.obk", async () => {
      const inv: { key: string; size: number; etag: string; uploaded: number }[] = [];
      let cursor: string | undefined;
      do {
        const l = await bucket.list({ cursor, limit: 1000 });
        for (const o of l.objects) if (!o.key.startsWith(BACKUP_PREFIX)) inv.push({ key: o.key, size: o.size, etag: o.etag, uploaded: o.uploaded.getTime() });
        cursor = l.truncated ? l.cursor : undefined;
      } while (cursor);
      const bytes = await seal(token, inv);
      await bucket.put(at + "r2.obk", bytes);
      return { file: "r2.obk", bytes: bytes.length, keys: inv.length };
    });
    // (the days past keeping, let go)
    const dropped: string[] = [];
    try {
      const days: string[] = [];
      let cursor: string | undefined;
      do {
        const l = await bucket.list({ prefix: BACKUP_PREFIX, delimiter: "/", cursor });
        days.push(...l.delimitedPrefixes.map((p) => p.slice(BACKUP_PREFIX.length).replace(/\/$/, "")));
        cursor = l.truncated ? l.cursor : undefined;
      } while (cursor);
      for (const d of daysToDrop(days, day, parseInt(env.BACKUP_DAYS || "") || BACKUP_DAYS)) {
        let c: string | undefined;
        do {
          const l = await bucket.list({ prefix: BACKUP_PREFIX + d + "/", cursor: c, limit: 1000 });
          if (l.objects.length) await bucket.delete(l.objects.map((o) => o.key));
          c = l.truncated ? l.cursor : undefined;
        } while (c);
        dropped.push(d);
      }
    } catch (e) {
      dropped.push("error: " + String(e).slice(0, 200));
    }
    const manifest = { day, at: Date.now(), channels: names.length, bytes: files.reduce((a, f) => a + f.bytes, 0), files, failed: files.filter((f) => f.error).length, dropped };
    await bucket.put(at + "manifest.json", JSON.stringify(manifest), { httpMetadata: { contentType: "application/json" } });
    return manifest;
  }

  // ---- intel and forecasts (12/06/2026; forecast.ts) ----

  async book(): Promise<Book> { return (await this.ctx.storage.get<Book>("forecasts")) || { open: [], settled: [] }; }
  async ledger(): Promise<Ledger> { return (await this.ctx.storage.get<Ledger>("intel")) || {}; }

  /** PUT /forecast from a page's channel object ({channel, open} | {channel, settle: {id, side, kills}} | {channel, off});
   *  POST /forecast/call {channel, id, side} and GET /intel?channel= from the aether's socket, which knew the page by its
   *  key. A settled one (not called off) is a line in the aether. */
  async forecastRoute(request: Request, url: URL): Promise<Response> {
    if (this.env.FORECASTS !== "1") return new Response(null, { status: 404 });
    const now = Date.now(), book = await this.book(), l = await this.ledger();
    const save = async () => { await this.ctx.storage.put({ forecasts: book, intel: l }); };
    if (url.pathname === "/intel" && request.method === "GET") {
      const ch = url.searchParams.get("channel") || "";
      if (!/^[A-Za-z0-9_.~-]{1,64}$/.test(ch)) return new Response(null, { status: 400 });
      const had = !!l[ch], m = forecastMine(book, l, ch, now);
      if (!had) await save();
      return Response.json(m);
    }
    const b = (await request.json().catch(() => null)) as { channel?: unknown; open?: unknown; settle?: { id?: unknown; side?: unknown; kills?: unknown }; off?: unknown; id?: unknown; side?: unknown } | null;
    const ch = typeof b?.channel === "string" && /^[A-Za-z0-9_.~-]{1,64}$/.test(b.channel) ? b.channel : "";
    if (!b || !ch) return new Response(null, { status: 400 });
    if (url.pathname === "/forecast/call" && request.method === "POST") {
      const side = b.side === "hit" || b.side === "miss" ? (b.side as Side) : null;
      if (typeof b.id !== "string" || !side) return new Response(null, { status: 400 });
      const got = forecastCall(book, l, ch, b.id, side, now);
      if (!("no" in got)) await save();
      return Response.json(got);
    }
    if (url.pathname !== "/forecast" || request.method !== "PUT") return new Response(null, { status: 405 });
    let line = "";
    if (b.open !== undefined) {
      const f = readForecast(b.open);
      if (!f || f.channel !== ch) return new Response(null, { status: 400 });
      openPut(book, l, f, now);
    } else if (b.settle) {
      const side = b.settle.side === "hit" || b.settle.side === "miss" ? (b.settle.side as Side) : null;
      if (typeof b.settle.id !== "string" || !side || !book.open.some((o) => o.id === b.settle!.id && o.channel === ch)) return new Response(null, { status: 404 });
      const s = forecastSettle(book, l, b.settle.id, side, now, typeof b.settle.kills === "number" ? b.settle.kills : undefined);
      if (s) line = settledLine(s);
    } else if (typeof b.off === "boolean") {
      const p = purse(l, ch, now);
      if (b.off) { p.off = true; for (const o of book.open.filter((x) => x.channel === ch)) forecastSettle(book, l, o.id, "off", now); }
      else delete p.off;
    } else return new Response(null, { status: 400 });
    forecastExpire(book, l, now);
    await save();
    // (a line in the aether, only for a page on the open list)
    if (line && (await this.openNames(false)).has(ch)) {
      this.ctx.waitUntil(this.env.AETHER.get(this.env.AETHER.idFromName("aether")).fetch("https://aether/_forecast",
        { method: "POST", body: JSON.stringify({ page: ch, text: line }) }).then(() => undefined, () => undefined));
    }
    return new Response(null, { status: 204 });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url), name = url.searchParams.get("name") || "";
    if (url.pathname === "/channels") return this.openPortals();
    // the day's backup (12/05/2026; backup.ts): the cron's at BACKUP_HOUR, or the keeper's POST /admin/backups
    if (url.pathname === "/backup" && request.method === "POST") return Response.json(await this.backupNow());
    // the globe's one read (12/04/2026; held.ts, "The globe's one read"): the open list, the whole Array feed and, when
    // asked, the stars and the almanac, in one request to the Directory instead of four
    if (url.pathname === "/globe" && request.method === "GET") {
      const out: Record<string, unknown> = { ...(await this.openPortalsRead()), feed: await this.arrayShown() };
      // (the drought, 12/06/2026: the Array's dry board, for the front page's chatbox; drought.ts)
      try {
        const rows = (await this.ctx.storage.get<DroughtRow[]>("drought")) || [];
        if (rows.length) out.drought = droughtShown(rows, new Set((await this.openNames(false)).keys()), Date.now());
      } catch { /* (the globe without it) */ }
      // (the forecasts, 12/06/2026: the front page's forecasts stone; forecast.ts)
      try {
        const book = await this.book();
        if (this.env.FORECASTS === "1" && (book.open.length || book.settled.length)) out.forecasts = forecastShown(book, new Set((await this.openNames(false)).keys()), Date.now());
      } catch { /* (the globe without them) */ }
      if (url.searchParams.get("stars") === "1") {
        const list = await this.starList(), read = list.read();
        await this.saveStars(list); // (as GET /stars: one gone past its time meanwhile, out of storage too)
        out.stars = read.stars;
      }
      if (url.searchParams.get("almanac") === "1") {
        let a = await this.almanac();
        if (a.cold()) a = await this.almanacRefresh(false);
        out.almanac = a.read();
      }
      return Response.json(out, { headers: { "cache-control": "no-cache" } });
    }
    if (url.pathname === "/almanac") {
      // (a read: never a source asked, except while it's cold, the one refresh shared by every read meanwhile)
      let a = await this.almanac();
      if (a.cold()) a = await this.almanacRefresh(false);
      return almanacAnswer(a.read());
    }
    if (url.pathname === "/almanac/tick") {
      // (and the stars past their two hours taken out of storage, though nobody's read or told of one since)
      const list = await this.starList();
      list.expire(Date.now());
      await this.saveStars(list);
      await this.womTick();
      return Response.json((await this.almanacRefresh(false)).status());
    }
    if (url.pathname === "/almanac/force") return Response.json((await this.almanacRefresh(true)).status());
    if (url.pathname === "/almanac/status") return Response.json((await this.almanac()).status());
    // the whole feed (12/02/2026): for the Worker's held copy, which answers every GET /array/events from it (held.ts)
    if (url.pathname === "/array/all" && request.method === "GET") return Response.json(await this.arrayShown());
    if (url.pathname === "/array") {
      if (request.method === "PUT") {
        const { channel, events } = (await request.json()) as { channel: string; events: ArrayEvent[] };
        const feed = await this.arrayFeed();
        // (the whole feed, one row, written with each report that adds to it: a report's several events are one write.
        // Nothing's waited on between the add and the put, so two reports can't race: each write has every event before
        // it, and the answer waits for the write.)
        if (feed.add(channel, events).length) await this.ctx.storage.put("array", feed.saved());
        return new Response(null, { status: 204 });
      }
      const shown = await this.arrayShown();
      return arrayAnswer(feedRead(shown.events, shown.last, arraySince(url.searchParams.get("since")) ?? undefined));
    }
    if (url.pathname === "/array/backfill" && request.method === "PUT") {
      // the keeper's (admin(), its events already checked): only for a channel handed out
      const { channel, events } = (await request.json()) as { channel: string; events: Lost[] };
      if (!(await this.givenNames()).has(channel)) return Response.json({ error: "no outstation called that here" }, { status: 404 });
      const feed = await this.arrayFeed(), got = feed.backfill(channel, events);
      if ("error" in got) return Response.json(got, { status: 400 });
      await this.ctx.storage.put("array", feed.saved());
      return Response.json(got);
    }
    if (url.pathname === "/stars") {
      const list = await this.starList();
      if (request.method === "PUT") {
        const { channel, star, listed } = (await request.json()) as { channel: string; star: StarReport; listed: boolean };
        const now = Date.now();
        list.add(channel, star, !!listed, now);
        await this.saveStars(list);
        // (found first, with the credit, just now: the finder's stars badge; playstyle.ts, 12/06/2026)
        const s = "gone" in star ? undefined : list.stars.get(star.world + ":" + star.x + ":" + star.y);
        return Response.json({ first: !!s && s.by === channel && s.found === now });
      }
      const read = list.read();
      await this.saveStars(list); // (one gone past its time meanwhile: out of storage too)
      return arrayAnswer(read);
    }
    if (url.pathname === "/drought" && request.method === "PUT") {
      // (a page's driest, as it changed: the Array's dry board; drought.ts, 12/06/2026)
      const now = Date.now(), row = droughtRow(await request.json().catch(() => null), now);
      if (!row) return new Response(null, { status: 400 });
      await this.ctx.storage.put("drought", droughtPut((await this.ctx.storage.get<DroughtRow[]>("drought")) || [], row, now));
      return new Response(null, { status: 204 });
    }
    if (url.pathname.startsWith("/forecast") || url.pathname === "/intel") return this.forecastRoute(request, url);
    if (url.pathname === "/fights-feed") {
      // the Array's fights (fights.ts): a channel's telling (PUT {channel, fight} as it now stands, or {channel, gone,
      // taken_down}), or the read (GET ?limit=; index.ts's GET /array/fights). As the Array's events: the whole feed, one
      // row, written with each telling that changes it, nothing waited on between the change and the put.
      if (request.method === "PUT") {
        const b = (await request.json()) as { channel?: string; fight?: Fight; gone?: string[]; taken_down?: boolean };
        const feed = await this.fightFeed(), ch = typeof b.channel === "string" ? b.channel : "";
        if (!ch) return new Response(null, { status: 400 });
        const isNew = !!b.fight && !b.fight.glimpse && !feed.list.some((e) => e.channel === ch && e.id === b.fight!.id);
        const changed = b.fight ? feed.put(ch, b.fight) : Array.isArray(b.gone) ? feed.gone(ch, b.gone, b.taken_down === true) : false;
        if (changed) await this.ctx.storage.put("fightFeed", feed.saved());
        // (a new fight put up earns its page intel, up to a day's most: forecast.ts; 12/06/2026)
        if (isNew && this.env.FORECASTS === "1") { const l = await this.ledger(); if (earnFight(l, ch, Date.now())) await this.ctx.storage.put("intel", l); }
        // (and every boss's still up: fights.ts, "every boss's encounters still up"; 12/05/2026)
        if (b.fight || Array.isArray(b.gone)) await this.upTell(ch, (row) => (b.fight ? upPut(row, ch, b.fight) : upGone(row, b.gone as string[])));
        // (and the hiscores and kill history in SQL, 12/05/2026: sql.ts; after everything above, which never waits on it)
        if (b.fight || Array.isArray(b.gone)) {
          if (!this.sqlHeld) await this.sqlPages();
          await this.sql((db) => (b.fight ? putFight(db, ch, b.fight) : goneFights(db, ch, b.gone as string[], b.taken_down === true)));
        }
        // (a fight: the Array's other pages that fought its boss within the hour, for its page's neighbour badge;
        // playstyle.ts, 12/06/2026)
        if (b.fight && !b.fight.died && typeof b.fight.at === "number") {
          const f = b.fight, boss = feedBoss(f);
          const near = feed.list.filter((e) => e.channel !== ch && Math.abs(e.at - f.at) <= NEAR_MS && feedBoss(e) === boss)
            .slice(0, 20).map((e) => ({ channel: e.channel, at: e.at, boss }));
          // (the first on the Array to put up a kill of this boss: the pathfinder badge, 12/08/2026; a kill is a fight
          // with a kill time)
          let first = false;
          if (isNew && f.public && Array.isArray(f.times) && f.times.length) {
            const firsts = await this.firstsSeeded(), k = boss.toLowerCase();
            if (!firsts[k]) { firsts[k] = { channel: ch, at: f.at }; await this.ctx.storage.put("firsts", firsts); first = true; }
          }
          if (near.length || first) return Response.json({ ...(near.length ? { near } : {}), ...(first ? { first } : {}) });
        }
        return new Response(null, { status: 204 });
      }
      const feed = await this.fightFeedSeeded(), now = Date.now();
      if (feed.expire(now)) await this.ctx.storage.put("fightFeed", feed.saved());
      const open = await this.openNames(), boss = (url.searchParams.get("boss") || "").slice(0, 120);
      const read: ReturnType<FightFeed["read"]> & { every?: ReturnType<typeof everyBoss> } = feed.read(open, now, parseInt(url.searchParams.get("limit") || "") || FEED_LATEST, boss);
      try {
        const sum = await this.upSumSeeded();
        if (boss) {
          // (a boss's: every one still on its page, not only the week's)
          const pages = upPagesWith(sum, open, boss), rows = new Map<string, FeedFight[]>();
          for (const ch of pages) rows.set(ch, (await this.ctx.storage.get<FeedFight[]>("up:" + ch)) ?? []);
          read.fights = upBoss(rows, open, boss);
        } else read.every = everyBoss(sum, open);
      } catch { /* (the week's, as before) */ }
      return new Response(JSON.stringify(read), { headers: { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "public, max-age=60" } });
    }
    if (url.pathname === "/sql-seed" && request.method === "POST") {
      // the SQL copy filled from the pages themselves (sql.ts; the keeper's POST /admin/sql/seed): once after it's first
      // deployed, or to mend it after D1 failed for a while. One request to each open page (UP_SEED_MOST at most), a few
      // at a time; a page that doesn't answer is left as it was. Answers how many pages and fights it put in.
      if (!this.env.DB) return Response.json({ error: "no database bound" }, { status: 503 });
      const names = [...(await this.openNames()).keys()].slice(0, UP_SEED_MOST);
      this.sqlHeld = null;
      await this.sqlPages();
      let pages = 0, fights = 0;
      for (let i = 0; i < names.length; i += 8) {
        await Promise.all(names.slice(i, i + 8).map(async (n) => {
          try {
            const r = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(n)).fetch(new Request("https://channel/_fights", { headers: { "x-channel": n } }));
            if (!r.ok) return;
            const j = (await r.json()) as { fights?: Fight[] };
            const shown = (Array.isArray(j.fights) ? j.fights : []).filter((f) => f && typeof f.id === "string" && f.public === true && !f.glimpse);
            for (const f of shown) await this.sql((db) => putFight(db, n, f));
            pages++; fights += shown.length;
          } catch { /* (left as it was) */ }
        }));
      }
      return Response.json({ pages, fights });
    }
    if (url.pathname === "/forget" && request.method === "POST" && this.env.TEST_FORGET === "1") {
      // (tests only, under `wrangler dev` with TEST_FORGET: this object put to sleep as Cloudflare does it, everything in
      // its memory gone, so a test can see what its storage brings back; never set on Cloudflare)
      this.ctx.abort("forgotten, for a test");
      return new Response(null, { status: 204 }); // (not reached: abort throws)
    }
    if (url.pathname === "/listed" && request.method === "PUT") {
      const row = (await request.json()) as Listing, rows = await this.listedRows();
      rows.heard(row);
      await this.saveListed(rows); // (only if what's stored of it changed: a new "where" alone writes nothing)
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/test-feed" && request.method === "DELETE" && this.env.TEST_FORGET === "1") {
      // (tests only, with TEST_FORGET: the Array's fights as before they began, nothing stored, so the next read gathers
      // the open pages' shown fights as the first read after the deploy will. Never set on Cloudflare)
      await this.seeding?.catch(() => null);
      await this.upSeeding?.catch(() => null);
      await this.ctx.storage.delete("fightFeed");
      this.feed = null;
      await this.ctx.storage.delete([...(await this.ctx.storage.list({ prefix: "up:" })).keys(), "upSum"]);
      this.up = null;
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/test-listed" && this.env.TEST_FORGET === "1") {
      // (tests only, with TEST_FORGET: what storage holds of a channel's row and how often it's been asked since this
      // wake; a POST's fields put into its row as if the channel had told them (a telling lost, for the staleness
      // test), its "seen" left as it was. Never set on Cloudflare)
      const rows = await this.listedRows();
      if (request.method === "POST") {
        const e = rows.rows.get(name);
        if (!e) return new Response(null, { status: 404 });
        e.row = { ...e.row, ...keptRow({ ...((await request.json()) as Listing), channel: name }) };
        await this.ctx.storage.put("listed", rows.saved());
      }
      const saved = (await this.ctx.storage.get<{ rows: { row: Listing; seen: number }[] }>("listed"))?.rows ?? [];
      return Response.json({ stored: saved.find((r) => r.row.channel === name) ?? null, asked: this.asked.get(name) ?? 0 });
    }
    if (url.pathname === "/requests") return this.requests(request, url);
    if (url.pathname === "/reports") return this.reports(request, url);
    if (url.pathname === "/claim") return this.claim(url);
    if (url.pathname === "/taken") {
      // the aether's (11/07/2026, aether.ts): whether a visitor's name, in a channel's form (lower case, no spaces), is
      // a channel handed out's, whatever its case
      // (since 11/16/2026 a channel's form keeps the name's spaces as "_"; one made before, without them, counts too)
      // (11/18/2026: and which channel it is, so the aether can check that channel's key for its owner)
      const form = url.searchParams.get("name") || "", flat = form.replace(/_/g, "");
      const channel = [...(await this.givenNames()).keys()].find((n) => { const l = n.toLowerCase(); return l === form || (l.indexOf("_") < 0 && l === flat); });
      return Response.json({ taken: channel !== undefined, channel: channel ?? null });
    }
    if (url.pathname === "/supporters") {
      // the keeper's list of supporter marks (12/03/2026; support.ts): told by /admin/supporters as each is set or taken
      // off, and when a name is taken back or taken down. Each mark itself lives on its channel (its meta).
      const rows = ((await this.ctx.storage.get("supporters")) as Record<string, Support> | undefined) || {};
      const ch = url.searchParams.get("channel");
      if (ch && request.method === "PUT") {
        rows[ch] = (await request.json()) as Support;
        await this.ctx.storage.put("supporters", rows);
      } else if (ch && request.method === "DELETE" && ch in rows) {
        delete rows[ch];
        await this.ctx.storage.put("supporters", rows);
      }
      return Response.json({ supporters: supportList(rows, Date.now()) });
    }
    if (url.pathname === "/founder") {
      // a page's founder number (12/03/2026; support.ts "Founders"): {no, since: "YYYY-MM-DD", full}; no 0 for none
      const ch = url.searchParams.get("channel") || "", list = await this.founders();
      const no = founderNo(list, ch), row = no ? await this.ctx.storage.get<{ since?: number }>("c:" + ch) : null;
      return Response.json({ no, since: row?.since ? new Date(row.since).toISOString().slice(0, 10) : null, full: list.length >= FOUNDERS_MOST });
    }
    if (url.pathname === "/founders") {
      // the keeper's list: [{no, channel, since}], a place left empty by a page taken back with channel ""
      const list = await this.founders(), out = [];
      for (let i = 0; i < list.length; i++) {
        const row = list[i] ? await this.ctx.storage.get<{ since?: number }>("c:" + list[i]) : null;
        out.push({ no: i + 1, channel: list[i], since: row?.since ? new Date(row.since).toISOString().slice(0, 10) : null });
      }
      return Response.json({ founders: out, most: FOUNDERS_MOST });
    }
    // alts' codes (update 11, link.ts): a code's SHA-256 beside the main it's for, till it's taken or runs out
    if (url.pathname === "/linkcode" && request.method === "PUT") {
      const { hash, main, until } = (await request.json()) as { hash: string; main: string; until: number };
      const now = Date.now(), old = await this.ctx.storage.list<{ until: number }>({ prefix: "linkcode:" });
      const gone = [...old].filter(([, v]) => !v || v.until < now).map(([k]) => k);
      if (gone.length) await this.ctx.storage.delete(gone.slice(0, 128));
      await this.ctx.storage.put("linkcode:" + hash, { main, until });
      return Response.json({ ok: true });
    }
    if (url.pathname === "/linkcode/take" && request.method === "POST") {
      const { hash } = (await request.json()) as { hash: string };
      const k = "linkcode:" + hash, c = await this.ctx.storage.get<{ main: string; until: number }>(k);
      if (!c) return Response.json({ error: "no such code" }, { status: 404 });
      await this.ctx.storage.delete(k);
      if (c.until < Date.now()) return Response.json({ error: "no such code" }, { status: 404 });
      return Response.json({ main: c.main });
    }
    if (url.pathname === "/move" && request.method === "POST") {
      // a page moved to a new name (12/08/2026; move.ts): its row (the earlier since), its founder number and its
      // supporter mark go to the new name; the old name's row, open-list row, fights on the Array and SQL rows go
      const from = url.searchParams.get("from") || "", to = url.searchParams.get("to") || "";
      if (!NAME.test(from) || !NAME.test(to) || from === to) return Response.json({ error: "from and to" }, { status: 400 });
      const was = await this.ctx.storage.get<{ since: number; by?: string | null; claimed?: boolean }>("c:" + from);
      const had = await this.ctx.storage.get<{ since: number; by?: string | null; claimed?: boolean }>("c:" + to);
      const row = had ? { ...had, since: Math.min(had.since || Infinity, was?.since || Infinity) } : (was || { since: Date.now(), by: null, claimed: true });
      await this.ctx.storage.put("c:" + to, row);
      await this.ctx.storage.delete("c:" + from);
      this.given = null;
      const list = await this.founders(), moved = foundersMoved(list, from, to);
      if (moved !== list) await this.ctx.storage.put("founders", moved);
      else if (!had) await this.founderAdd(to);
      const sup = ((await this.ctx.storage.get("supporters")) as Record<string, Support> | undefined) || {};
      if (from in sup) {
        if (!(to in sup)) sup[to] = sup[from];
        delete sup[from];
        await this.ctx.storage.put("supporters", sup);
      }
      const rows = await this.listedRows();
      const dropped = [rows.drop(from), rows.drop(to)];
      if (dropped.some(Boolean)) await this.saveListed(rows);
      const feed = await this.fightFeed();
      if (feed.drop(from)) await this.ctx.storage.put("fightFeed", feed.saved());
      await this.upTell(from, (r) => (r.length ? [] : null));
      await this.sql((db) => dropPage(db, from));
      await this.sqlPages();
      return Response.json({ row, founder: founderNo(moved, to) });
    }
    if (url.pathname === "/notice") {
      if (request.method === "PUT") {
        const { text } = (await request.json()) as { text: string };
        await this.ctx.storage.put("notice", { text, at: Date.now() });
      } else if (request.method === "DELETE") {
        await this.ctx.storage.delete("notice");
      }
      return Response.json({ notice: (await this.ctx.storage.get("notice")) || null });
    }
    // a channel handed out: its row is {since, by}. "by" (11/07/2026) is the channel whose invite it came from, and
    // null for the keeper's own; a new key from the keeper keeps it. An invite (?by=) takes only a name nobody has:
    // the read and the write here can't be split by another request (nothing but storage is waited on between them),
    // so two invites for one name, or an invite and the keeper, never both get it.
    const k = "c:" + name, by = url.searchParams.get("by");
    // (12/03/2026: never a row with no name. One was made that day, when a new route reached this object while it still
    // ran the code before the deploy and fell through to here; the list below takes it away)
    if (!name && (request.method === "PUT" || request.method === "DELETE")) return Response.json({ error: "which channel?" }, { status: 400 });
    if (request.method === "PUT") {
      const had = await this.ctx.storage.get<{ since: number; by?: string | null }>(k);
      if (by !== null && had) return Response.json({ error: "that name has an outstation already" }, { status: 409 });
      await this.ctx.storage.put(k, { since: Date.now(), by: by ?? had?.by ?? null });
      if (!had) await this.founderAdd(name);
    } else if (request.method === "DELETE") { await this.ctx.storage.delete(k); await this.founderGone(name); }
    if (request.method === "PUT" || request.method === "DELETE") {
      this.given = null;
      const rows = await this.listedRows(); // (a new key: whatever it said before, it's asked again; taken back: gone)
      if (rows.drop(name)) await this.saveListed(rows);
      // (taken back, or its page taken down: its fights out of the Array's, 11/26/2026)
      if (request.method === "DELETE") {
        const feed = await this.fightFeed();
        if (feed.drop(name)) await this.ctx.storage.put("fightFeed", feed.saved());
        await this.upTell(name, (row) => (row.length ? [] : null));
        await this.sql((db) => dropPage(db, name)); // (sql.ts)
      }
      await this.sqlPages(); // (a new or taken-back channel: the SQL copy's open pages, sql.ts)
      if (request.method === "PUT" && by !== null) return new Response(null, { status: 204 }); // (an invite's: no list)
    }
    const all = await this.ctx.storage.list({ prefix: "c:" });
    if (all.has("c:")) { await this.ctx.storage.delete("c:"); all.delete("c:"); this.given = null; } // (the nameless row, above)
    return Response.json([...all.entries()].map(([k, v]) => ({ channel: k.slice(2), by: null, ...(v as object) })));
  }

  /** The founders (support.ts "Founders"): kept as "founders", begun the first time from every row there is then. */
  async founders(): Promise<string[]> {
    const had = await this.ctx.storage.get<string[]>("founders");
    if (had) return had;
    const rows = [...(await this.ctx.storage.list<{ since?: number }>({ prefix: "c:" })).entries()].map(([k, v]) => ({ channel: k.slice(2), since: v?.since }));
    const list = foundersFrom(rows);
    await this.ctx.storage.put("founders", list);
    return list;
  }
  /** A page new here: the next founder, while there are places left. */
  async founderAdd(name: string): Promise<void> {
    const list = await this.founders();
    if (!name || list.length >= FOUNDERS_MOST || list.includes(name)) return;
    list.push(name);
    await this.ctx.storage.put("founders", list);
  }
  /** A page taken back: its place left empty, never given again (and never to a page that takes the name later). */
  async founderGone(name: string): Promise<void> {
    const list = await this.founders(), i = list.indexOf(name);
    if (i < 0) return;
    list[i] = "";
    await this.ctx.storage.put("founders", list);
  }

  /** A name claimed by the Outside plugin (11/15/2026, docs/protocol.md "Claiming a name"): only one nobody has, at most
   *  CLAIMS_AN_ADDRESS a day from one address (kept as a hash) and CLAIMS_A_DAY in all; only the claims that take a
   *  name count. As an invite's, the read and the write can't be split by another request. 204, 409 or 429. */
  async claim(url: URL): Promise<Response> {
    const name = url.searchParams.get("name") || "", from = url.searchParams.get("from") || "", now = Date.now();
    const day = ((await this.ctx.storage.get<{ from: string; at: number }[]>("claims")) || []).filter((c) => now - c.at < 86_400_000);
    if (day.length >= CLAIMS_A_DAY) return Response.json({ error: "enough names have been claimed today: try again tomorrow" }, { status: 429 });
    if (day.filter((c) => c.from === from).length >= CLAIMS_AN_ADDRESS) {
      return Response.json({ error: `${CLAIMS_AN_ADDRESS} names a day at most from one place: try again tomorrow` }, { status: 429 });
    }
    if (url.searchParams.get("counted") === "1") {
      // (a challenge given: counted against the day, no name taken)
      day.push({ from, at: now });
      await this.ctx.storage.put("claims", day);
      return new Response(null, { status: 204 });
    }
    if (await this.ctx.storage.get("c:" + name)) return Response.json({ error: "that name has an outstation already" }, { status: 409 });
    await this.ctx.storage.put("c:" + name, { since: now, by: null, claimed: true });
    await this.founderAdd(name);
    day.push({ from, at: now });
    await this.ctx.storage.put("claims", day);
    this.given = null;
    const rows = await this.listedRows();
    if (rows.drop(name)) await this.saveListed(rows);
    return new Response(null, { status: 204 });
  }

  /** Wise Old Man kept current for the Array's own players (11/17/2026, Jace: friends new to the game "haven't bought
   *  into the runeprofile ecosystem yet. how can we capture those people?"): each tick (every 5 minutes) a few of those
   *  on the open list whose update is due (womDue: WOM_UPDATE_EVERY apart) are updated there through the lookups'
   *  object, which starts tracking a player Wise Old Man didn't know, and gives everyone a week's gains to read. Only
   *  the open list's: never a friends-only outstation (a watch code) or an invite not taken up. A refusal (a 429, its
   *  minute used up) tries again next tick; anything else waits its day. */
  async womTick(): Promise<void> {
    // (one at a time: a tick's asks wait on Wise Old Man, and a tick that came meanwhile would read the same names as
    // due and ask them again)
    if (!this.env.LOOKUPS || this.womBusy) return;
    this.womBusy = true;
    try { await this.womTickNow(); } finally { this.womBusy = false; }
  }
  womBusy = false;
  async womTickNow(): Promise<void> {
    if (!this.env.LOOKUPS) return;
    const given = await this.givenNames(), listed = await this.listedRows(), now = Date.now();
    const open = [...given.keys()].map((n) => listed.rows.get(n)?.row).filter((r): r is Listing => !!r && r.set && !r.code && !r.pending)
      .map((r) => (typeof r.name === "string" && r.name ? r.name : r.channel));
    const last = (await this.ctx.storage.get<Record<string, number>>("wom:updated")) || {};
    const every = (parseFloat(this.env.WOM_UPDATE_EVERY_SECONDS || "") * 1000) || WOM_UPDATE_EVERY;
    const due = womDue(open, last, now, every, WOM_UPDATES_A_TICK);
    if (!due.length) return;
    const lookups = this.env.LOOKUPS.get(this.env.LOOKUPS.idFromName("lookups"));
    for (const name of due) {
      let status = 0;
      try {
        const r = await lookups.fetch(new Request("https://lookups/track/wom/" + encodeURIComponent(name), { method: "POST" }));
        status = ((await r.json()) as { status: number }).status;
      } catch { status = 0; }
      if (status !== 429) last[name.toLowerCase()] = now;
    }
    // (only the names still on the list kept)
    const keep: Record<string, number> = {};
    for (const n of open) if (last[n.toLowerCase()]) keep[n.toLowerCase()] = last[n.toLowerCase()];
    await this.ctx.storage.put("wom:updated", keep);
  }

  /** The channels handed out, each with whose invite it came from: read from storage once, till one's handed out or
   *  taken back. */
  async givenNames(): Promise<Map<string, string | null>> {
    if (!this.given) {
      const rows = await this.ctx.storage.list<{ by?: string | null }>({ prefix: "c:" });
      this.given = new Map([...rows].map(([k, v]) => [k.slice(2), v.by ?? null]));
    }
    return this.given;
  }

  /** A channel asked for its row on the open list (one it hasn't told, or an old one), and the answer put in. */
  async askListing(n: string, listed: ListedRows): Promise<void> {
    this.asked.set(n, (this.asked.get(n) ?? 0) + 1);
    try {
      const r = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(n))
        .fetch(new Request("https://channel/_listing", { headers: { "x-channel": n } }));
      listed.heard((await r.json()) as Listing);
    } catch { /* (left out this time, and asked again at the next read) */ }
  }

  /** The open list's channels as they stand (GET /channels's: handed out, its row set, no watch code, not an invite
   *  waiting), each with its name as the game shows it (null: none told). For the Array's fights: only a channel with
   *  no row at all is asked (each tells its own as it changes, and GET /channels asks the old ones). */
  async openNames(ask = true): Promise<Map<string, string | null>> {
    const given = await this.givenNames(), listed = await this.listedRows(), out = new Map<string, string | null>();
    const missing = ask ? [...given.keys()].filter((n) => !listed.rows.has(n)) : []; // (ask false: those left out)
    if (missing.length) {
      await Promise.all(missing.map((n) => this.askListing(n, listed)));
      await this.saveListed(listed);
    }
    for (const n of given.keys()) {
      const r = listed.rows.get(n)?.row;
      if (!r || !r.set || r.code || (r.pending && (given.get(n) ?? null) !== null)) continue;
      out.set(n, typeof r.name === "string" && r.name ? r.name : null);
    }
    return out;
  }

  /** The Array's fights (fights.ts, "The Array's fights"), read from storage once a wake (a failed read is tried again
   *  by the next request). */
  fightFeed(): Promise<FightFeed> {
    this.feed ??= this.ctx.storage.get("fightFeed").then((saved) => FightFeed.from(saved), (e) => { this.feed = null; throw e; });
    return this.feed;
  }

  /** The feed, its open pages' shown fights gathered into it once if they never have been (the first read after it
   *  began: what was up before it), FEED_SEED_MOST pages at most (those heard from most lately), a few at a time; a page that doesn't answer is left
   *  out, not asked again. One gathering shared by the reads that come meanwhile. */
  async fightFeedSeeded(): Promise<FightFeed> {
    const feed = await this.fightFeed();
    if (feed.seeded) return feed;
    this.seeding ??= (async () => {
      // (the pages heard from most lately first, if there are more than it asks)
      const listed = await this.listedRows(), seen = (n: string) => listed.rows.get(n)?.seen ?? 0;
      const names = [...(await this.openNames()).keys()].sort((a, b) => seen(b) - seen(a)).slice(0, FEED_SEED_MOST);
      for (let i = 0; i < names.length; i += 8) {
        await Promise.all(names.slice(i, i + 8).map(async (n) => {
          try {
            const r = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(n))
              .fetch(new Request("https://channel/_fights", { headers: { "x-channel": n } }));
            if (!r.ok) return;
            const j = (await r.json()) as { fights?: Fight[] };
            for (const f of Array.isArray(j.fights) ? j.fights : []) if (f && typeof f.id === "string" && f.public === true) feed.put(n, f);
          } catch { /* (left out) */ }
        }));
      }
      feed.seeded = true;
      await this.ctx.storage.put("fightFeed", feed.saved());
    })().finally(() => { this.seeding = null; });
    await this.seeding;
    return feed;
  }

  /** What each page has of each boss (fights.ts, "every boss's encounters still up"), read once a wake. */
  upSumRead(): Promise<UpSum> {
    this.up ??= this.ctx.storage.get("upSum").then(async (saved) => {
      const sum = upSumFrom(saved);
      if (sum.seeded && sum.v !== UP_SUM_V) {
        // (named another way when it was stored: each page's summary made again from its row, one list of them)
        sum.ch = {};
        for (const [k, row] of await this.ctx.storage.list<FeedFight[]>({ prefix: "up:" })) {
          const s = upSummary(row);
          if (Object.keys(s).length) sum.ch[k.slice(3)] = s;
        }
        sum.v = UP_SUM_V;
        await this.ctx.storage.put("upSum", sum);
      }
      return sum;
    }, (e) => { this.up = null; throw e; });
    return this.up;
  }

  /** A page's row changed by `change` (the new row, or null for unchanged), written with what upSum says of it. */
  async upTell(ch: string, change: (row: FeedFight[]) => FeedFight[] | null) {
    const sum = await this.upSumRead(), row = (await this.ctx.storage.get<FeedFight[]>("up:" + ch)) ?? [];
    const next = change(row);
    if (!next) return;
    if (next.length) await this.ctx.storage.put("up:" + ch, next); else await this.ctx.storage.delete("up:" + ch);
    const s = upSummary(next);
    if (Object.keys(s).length) sum.ch[ch] = s; else delete sum.ch[ch];
    await this.ctx.storage.put("upSum", sum);
  }

  /** upSum, every open page's shown fights gathered into it once if they never have been (the first read after it
   *  began), UP_SEED_MOST pages at most, eight at a time; a page that doesn't answer is left out, not asked again. */
  async upSumSeeded(): Promise<UpSum> {
    const sum = await this.upSumRead();
    if (sum.seeded) return sum;
    this.upSeeding ??= (async () => {
      const listed = await this.listedRows(), seen = (n: string) => listed.rows.get(n)?.seen ?? 0;
      const names = [...(await this.openNames()).keys()].sort((a, b) => seen(b) - seen(a)).slice(0, UP_SEED_MOST);
      for (let i = 0; i < names.length; i += 8) {
        await Promise.all(names.slice(i, i + 8).map(async (n) => {
          try {
            const r = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(n))
              .fetch(new Request("https://channel/_fights", { headers: { "x-channel": n } }));
            if (!r.ok) return;
            const j = (await r.json()) as { fights?: Fight[] };
            const fights = (Array.isArray(j.fights) ? j.fights : []).filter((f) => f && typeof f.id === "string" && f.public === true);
            await this.upTell(n, (row) => { let out = row, any = false; for (const f of fights) { const x = upPut(out, n, f); if (x) { out = x; any = true; } } return any ? out : null; });
          } catch { /* (left out) */ }
        }));
      }
      sum.seeded = true;
      sum.v = UP_SUM_V;
      await this.ctx.storage.put("upSum", sum);
    })().finally(() => { this.upSeeding = null; });
    await this.upSeeding;
    return sum;
  }

  /** GET /channels: every channel handed out that has no watch code, live ones first. Only a channel whose row is
   *  missing or old, or that's live with the plugin and not heard since this wake, is asked (listed.ts's due).
   *  "pending" (11/08/2026, for the keys beside an inviter on outside.wiki's globe): the invites not taken up yet,
   *  counted under each inviter, [{"by", "n"}] sorted by "by". Never the invited names (the inviter typed them; the
   *  friends haven't agreed to anything), and only under an inviter that's on the list itself (no watch code), so
   *  nothing's said of a hidden outstation.
   *  "where" (11/08/2026, following; game.ts): the square the plugin last said, {"x", "y"} (and "world", with "and my
   *  world" on), only while the channel's live and on the list, and only if it came within WHERE_FRESH_MS; else null.
   *  "activity" (11/08/2026; game.ts): what they were doing, the same way. Nowhere else. */
  async openPortals(): Promise<Response> {
    return new Response(JSON.stringify(await this.openPortalsRead()), { headers: { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "no-cache" } });
  }

  /** What GET /channels answers ({channels, pending}), for it and for the globe's one read (GET /globe). */
  async openPortalsRead(): Promise<{ channels: unknown[]; pending: { by: string; n: number }[] }> {
    const given = await this.givenNames(), names = [...given.keys()], now = Date.now(); // (one handed out meanwhile: in the next read)
    const listed = await this.listedRows();
    for (const n of [...listed.rows.keys()]) if (!given.has(n)) listed.drop(n); // (no longer handed out)
    await Promise.all(listed.due(names, now, this.listingCheck()).map((n) => this.askListing(n, listed)));
    await this.saveListed(listed); // (what the asks changed, all of it in one write)
    // (an invite not taken up: only an invite's channel, which has an inviter, is ever pending)
    const waits = (r: Listing) => !!r.pending && (given.get(r.channel) ?? null) !== null;
    const rows = names.map((n) => listed.rows.get(n)?.row).filter((r): r is Listing => !!r && r.set);
    const fresh = (parseFloat(this.env.WHERE_FRESH_SECONDS || "") * 1000) || WHERE_FRESH_MS, at = Date.now();
    // (while it transmits, or its plugin's connected: 11/15/2026, the plugin first)
    const whereOf = (r: Listing) => ((r.live || r.game) && r.where && at - (r.whereAt || 0) <= fresh ? { ...r.where } : null);
    const activityOf = (r: Listing) => ((r.live || r.game) && r.activity && at - (r.activityAt || 0) <= fresh ? { ...r.activity } : null);
    // (the Hub's plugin, 11/16/2026: heard from while it posted within PRESENCE_FRESH_MS and hasn't logged out; what
    // they're doing as Discord shows it, while the plugin's heard from or the channel's live)
    const pfresh = (parseFloat(this.env.PRESENCE_FRESH_SECONDS || "") * 1000) || PRESENCE_FRESH_MS;
    const heard = (r: Listing) => !!r.game || (!!r.seenAt && at - r.seenAt <= pfresh);
    const presenceOf = (r: Listing) => ((r.live || heard(r)) && r.presence ? { ...r.presence } : null);
    const open = rows.filter((r) => !r.code && !waits(r))
      .map((r) => ({ channel: r.channel, live: !!r.live, open: !!r.open, static: !!r.static, viewers: r.viewers || 0,
                     title: r.title || "", doing: r.doing || null, by: given.get(r.channel) ?? null, game: heard(r),
                     where: whereOf(r), activity: activityOf(r), presence: presenceOf(r),
                     name: typeof r.name === "string" ? r.name : null }));
    open.sort((a, b) => Number(b.live) - Number(a.live) || a.channel.localeCompare(b.channel));
    const shown = new Set(open.map((r) => r.channel)), counts = new Map<string, number>();
    for (const r of rows) {
      const by = given.get(r.channel) ?? null;
      if (waits(r) && by !== null && shown.has(by)) counts.set(by, (counts.get(by) || 0) + 1);
    }
    const pending = [...counts].map(([by, n]) => ({ by, n })).sort((a, b) => (a.by < b.by ? -1 : a.by > b.by ? 1 : 0));
    return { channels: open, pending };
  }

  // anomaly reports: "add" (a friend's outstation, its channel already checked by the Worker), "list" and "delete" (the
  // keeper, already let through by admin())
  async reports(request: Request, url: URL): Promise<Response> {
    const what = url.searchParams.get("what") || "", now = Date.now();
    const all = await this.ctx.storage.list<Report>({ prefix: "r:" });
    const live: Report[] = [];
    for (const [k, r] of all) {
      if (now - r.at > REPORT_DAYS * DAY) await this.ctx.storage.delete(k);
      else live.push(r);
    }
    live.sort((a, b) => b.at - a.at);
    if (what === "list") return Response.json(live);
    if (what === "delete") {
      await this.ctx.storage.delete("r:" + (url.searchParams.get("id") || ""));
      return new Response(null, { status: 204 });
    }
    if (what !== "add") return new Response(null, { status: 400 });
    const ip = request.headers.get("cf-connecting-ip") || "";
    const times = (this.reportsFrom.get(ip) || []).filter((t) => now - t < 3_600_000);
    if (times.length >= (parseInt(this.env.REPORTS_AN_HOUR || "") || REPORTS_AN_HOUR)) {
      return Response.json({ error: "too many reports from here: try again in an hour, or write to research@ghillie.wiki" }, { status: 429 });
    }
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return Response.json({ error: "a report is JSON: name, note, log, version" }, { status: 400 });
    const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/\u0000/g, "").slice(0, most) : "");
    const note = text(body.note, REPORT_NOTE).trim(), log = text(body.log, REPORT_LOG);
    if (!note && !log) return Response.json({ error: "say what happened, or send the station log" }, { status: 400 });
    times.push(now);
    this.reportsFrom.set(ip, times);
    const r: Report = { id: crypto.randomUUID().replace(/-/g, "").slice(0, 16), kind: body.kind === "requisition" ? "requisition" : "anomaly", at: now, channel: text(url.searchParams.get("checked"), 64),
                        name: oneLine(body.name, 40), note, log, version: oneLine(body.version, 20), windows: oneLine(body.windows, 60) };
    await this.ctx.storage.put("r:" + r.id, r);
    for (const old of live.slice(REPORTS_KEPT - 1)) await this.ctx.storage.delete("r:" + old.id);
    return Response.json({ id: r.id }, { status: 201 });
  }

  // what's asked, by whom: "ask" (a friend's client), "check" and "cancel" (with the pickup), "list", "give" and
  // "turn down" (the keeper, already let through by admin())
  async requests(request: Request, url: URL): Promise<Response> {
    const what = url.searchParams.get("what") || "", channel = url.searchParams.get("name") || "";
    const now = Date.now();
    const stale = (a: Ask) => now - a.at > WAIT_DAYS * DAY || (a.decided !== undefined && now - a.decided > PICKUP_DAYS * DAY);
    if (what === "list") {
      const all = await this.ctx.storage.list<Ask>({ prefix: "q:" });
      const rows = [];
      for (const [k, a] of all) {
        if (stale(a)) { await this.ctx.storage.delete(k); continue; }
        if (a.state !== "waiting") continue;
        const given = (await this.ctx.storage.get("c:" + a.channel)) !== undefined;
        rows.push({ channel: a.channel, player: a.player, note: a.note, at: a.at, given });
      }
      rows.sort((x, y) => x.at - y.at);
      return Response.json(rows);
    }
    const k = "q:" + channel;
    const a = await this.ctx.storage.get<Ask>(k);
    const live = a && !stale(a) ? a : undefined;
    if (what === "ask") {
      const body = (await request.json().catch(() => null)) as { player?: unknown; note?: unknown; pickup?: unknown } | null;
      const pickup = typeof body?.pickup === "string" ? body.pickup : "";
      if (pickup.length < 32 || pickup.length > 128) return Response.json({ error: "a pickup of 32 to 128 characters" }, { status: 400 });
      const hash = await sha256(pickup);
      if (live && live.pickup !== hash && live.state !== "turned down") {
        return Response.json({ error: "someone has already asked for this name: the keeper will answer them first" }, { status: 409 });
      }
      if (live && live.pickup === hash && live.state !== "waiting") {
        return Response.json({ state: live.state }); // (already answered: collected with a check, never reset)
      }
      if (!live || live.pickup !== hash) {
        const ip = request.headers.get("cf-connecting-ip") || "";
        const times = (this.asks.get(ip) || []).filter((t) => now - t < 3_600_000);
        if (times.length >= (parseInt(this.env.ASKS_AN_HOUR || "") || ASKS_AN_HOUR)) return Response.json({ error: "too many requests from here: try again in an hour" }, { status: 429 });
        const waiting = [...(await this.ctx.storage.list<Ask>({ prefix: "q:" })).values()].filter((x) => x.state === "waiting" && !stale(x)).length;
        if (waiting >= WAITING_MOST) return Response.json({ error: "too many requests waiting: try again in a few days" }, { status: 503 });
        times.push(now);
        this.asks.set(ip, times);
      }
      const ask: Ask = { channel, player: oneLine(body?.player, 12) || channel, note: oneLine(body?.note, 200), at: live && live.pickup === hash ? live.at : now,
                         pickup: hash, state: "waiting" };
      await this.ctx.storage.put(k, ask);
      return Response.json({ state: "waiting", given: (await this.ctx.storage.get("c:" + channel)) !== undefined }, { status: 201 });
    }
    if (what === "check" || what === "cancel") {
      const pickup = url.searchParams.get("pickup") || "";
      if (!live || pickup.length < 32 || live.pickup !== (await sha256(pickup))) return Response.json({ state: "none" }, { status: 404 });
      if (what === "cancel") { await this.ctx.storage.delete(k); return new Response(null, { status: 204 }); }
      if (live.state === "waiting") return Response.json({ state: "waiting" });
      await this.ctx.storage.delete(k); // an answer is collected once
      return Response.json(live.state === "given" ? { state: "given", code: live.code } : { state: "turned down" });
    }
    if (what === "give" || what === "turn down") {
      if (!live || live.state !== "waiting") return Response.json({ error: "nobody is waiting for that name" }, { status: 404 });
      live.state = what === "give" ? "given" : "turned down";
      live.decided = now;
      if (what === "give") live.code = url.searchParams.get("code") || "";
      await this.ctx.storage.put(k, live);
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 400 });
  }
}


function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function channelStub(env: Env, name: string) {
  return env.CHANNEL.get(env.CHANNEL.idFromName(name));
}

function toChannel(request: Request, name: string, path: string): Request {
  const url = new URL(request.url);
  url.pathname = path;
  const headers = new Headers(request.headers);
  headers.set("x-channel", name);
  return new Request(url.toString(), { method: request.method, headers, body: request.body });
}

// ---- a profile's one read (12/06/2026, Jace: "make everything in the ecosystem as efficient and optimal as possible") --
//
// A visit to outside.wiki/<name> asked the relay about 28 things as it opened (its keeps, fights, clips, emotes, the
// game, proof, the year and nine Wise Old Man and RuneProfile records), each a Worker request and nearly each a Durable
// Object request. GET /page/<name>?w=<address>&w=<address>... answers them all at once: the channel's in one request to
// it (its /_page, which runs each through its own fetch), the year's in one to the records' object, the lookups' in one
// to theirs (its /batch). Each answer is exactly what that address would have given: {"answers": {"<address>": {"s":
// status, "h": headers, "b": body as text}}}. An address it doesn't take is left out, and the page asks it itself.
// At most PAGE_MOST addresses; the page's own script (ghillie's outside-page-read.js) asks only what the page would.
const PAGE_MOST = 40;
type PageAnswer = { s: number; h: Record<string, string>; b: string };
async function pageRead(request: Request, env: Env, name: string, url: URL): Promise<Response> {
  const cors = { "access-control-allow-origin": "*", "cache-control": "no-store" };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "GET", "access-control-max-age": "86400" } });
  if (request.method !== "GET") return new Response(null, { status: 405, headers: cors });
  const asked = url.searchParams.getAll("w").slice(0, PAGE_MOST);
  const toChan: [string, string, string][] = [], toLook: string[] = [];
  let year: string | null = null;
  for (const w of asked) {
    let u: URL;
    try { u = new URL(w, "https://relay"); } catch { continue; }
    if (u.origin !== "https://relay") continue;
    const p = u.pathname.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return ""; } });
    if (p[0] === "lookup") { if (p[2] === name || plainLookupName(p[2]) === plainLookupName(name)) toLook.push(u.pathname + u.search); continue; }
    if (p[1] !== name) continue;
    const q = new URLSearchParams(u.search);
    if (p[0] === "keep" && p.length === 3) { q.set("what", p[2]); toChan.push([w, "/_keep", "?" + q]); }
    else if (p.length !== 2) continue;
    else if (p[0] === "game") toChan.push([w, "/_game", u.search]);
    else if (p[0] === "emotes") toChan.push([w, "/_emotes", u.search]);
    else if (p[0] === "fights" && fightsOn(env)) toChan.push([w, "/_fights", u.search]);
    else if (p[0] === "clips") toChan.push([w, "/_clips", u.search]);
    else if (p[0] === "proof") toChan.push([w, "/_proof", u.search]);
    else if (p[0] === "year" && env.RECORD) year = w;
  }
  const answers: Record<string, PageAnswer> = {};
  let moved: string | null = null; // (move.ts: the page went to a new name)
  const ip = request.headers.get("cf-connecting-ip") || "";
  const jobs: Promise<void>[] = [];
  if (toChan.length) {
    jobs.push(channelStub(env, name).fetch(new Request("https://channel/_page", { method: "POST", headers: { "x-channel": name, "cf-connecting-ip": ip, "content-type": "application/json" },
                                                                                   body: JSON.stringify(toChan) }))
      .then((r) => (r.ok ? r.json() : {}) as Promise<Record<string, PageAnswer>>).then((got) => {
        if (typeof (got as { moved?: unknown }).moved === "string") moved = (got as unknown as { moved: string }).moved; // (move.ts)
        else Object.assign(answers, got);
      }, () => {}));
  }
  if (toLook.length && env.LOOKUPS) {
    jobs.push(env.LOOKUPS.get(env.LOOKUPS.idFromName("lookups")).fetch(new Request("https://lookups/batch", { method: "POST", body: JSON.stringify(toLook) }))
      .then((r) => (r.ok ? r.json() : {}) as Promise<Record<string, PageAnswer>>).then((got) => { for (const [k, v] of Object.entries(got)) answers[asked.find((a) => a === k || new URL(a, "https://relay").pathname + new URL(a, "https://relay").search === k) || k] = v; }, () => {}));
  }
  if (year) {
    const y = new URL(year, "https://relay");
    jobs.push(record(new Request(url.origin + y.pathname + y.search), env, ["year", name], new URL(url.origin + y.pathname + y.search))
      .then(async (r) => { answers[year!] = { s: r.status, h: { "content-type": r.headers.get("content-type") || "application/json" }, b: await r.text() }; }, () => {}));
  }
  await Promise.all(jobs);
  // (proof's own headers, as its route gives them)
  for (const [w, path] of toChan) if (path === "/_proof" && answers[w]) answers[w].h["cache-control"] = "public, max-age=60";
  return Response.json(moved ? { answers, moved } : { answers }, { headers: cors });
}
function plainLookupName(s: string | undefined): string {
  return String(s || "").toLowerCase().replace(/[\s_-]+/g, " ").trim();
}

/** A channel handed out (a new key for it): {channel, key, code}. */
async function mint(request: Request, env: Env, name: string): Promise<{ channel: string; key: string; code: string }> {
  const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
  const r = await channelStub(env, name).fetch(toChannel(new Request(request.url, { method: "POST" }), name, "/_mint"));
  const { key } = (await r.json()) as { key: string };
  await dir.fetch("https://dir/?name=" + encodeURIComponent(name), { method: "PUT" });
  return { channel: name, key, code: attachCode(relayOf(request.url), name, key) };
}

/** Your year's routes (record.ts): the station key checked here with the channel (/_keyok), the tokens in the record's
 *  own object. Only what each needs is passed on: the key's verdict (x-station), the bearer token, the body. */
async function record(request: Request, env: Env, parts: string[], url: URL): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...RECORD_CORS, "access-control-allow-methods": "GET, PUT, POST, DELETE",
                                                         "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400" } });
  }
  if (!env.RECORD) return recordAnswer({ error: "this relay doesn't keep records" }, 404);
  const [kind, name] = parts, m = request.method, third = parts[2] ?? "";
  let what: string, body: BodyInit | null = null;
  if (kind === "record" && parts.length === 3 && third === "token" && m === "POST") {
    const raw = await request.text();
    if (raw.length > 4096) return recordAnswer({ error: "the tokens: read and write" }, 413);
    what = "token";
    body = raw;
  } else if (kind === "record" && parts.length === 3 && (m === "PUT" || m === "DELETE")) {
    if (!CHUNK_ID.test(third)) return recordAnswer({ error: "a chunk's id: 22 base64url characters" }, 400);
    what = "chunk?id=" + third;
    if (m === "PUT") {
      if ((parseInt(request.headers.get("content-length") || "0") || 0) > RECORD_CHUNK) return recordAnswer({ error: `a chunk is ${RECORD_CHUNK / 1024} KB at most` }, 413);
      const b = await request.arrayBuffer();
      if (b.byteLength > RECORD_CHUNK) return recordAnswer({ error: `a chunk is ${RECORD_CHUNK / 1024} KB at most` }, 413);
      body = b;
    }
  } else if (kind === "record" && parts.length === 2 && (m === "GET" || m === "DELETE")) {
    what = m === "GET" ? "list" + url.search : "all";
  } else if (kind === "year" && parts.length === 2 && (m === "GET" || m === "PUT" || m === "DELETE")) {
    what = m === "GET" && url.searchParams.get("brief") === "1" ? "year?brief=1" : "year";
    if (m === "PUT") {
      if ((parseInt(request.headers.get("content-length") || "0") || 0) > YEAR_MOST) return recordAnswer({ error: `a year is ${YEAR_MOST / 1024} KB at most` }, 413);
      const raw = await request.text();
      if (raw.length > YEAR_MOST) return recordAnswer({ error: `a year is ${YEAR_MOST / 1024} KB at most` }, 413);
      body = raw;
    }
  } else {
    return recordAnswer({ error: "no such thing here" }, parts.length > 3 ? 404 : 405);
  }
  // the station key: needed for everything but reading (the read token) and the summary (or its write token)
  let station = false;
  const key = url.searchParams.get("key");
  if (key !== null) {
    const r = await channelStub(env, name).fetch(toChannel(new Request(url.origin + "/?key=" + encodeURIComponent(key), { headers: request.headers }), name, "/_keyok"));
    station = ((await r.json()) as { ok: boolean }).ok;
    if (!station) return recordAnswer({ error: "wrong key for this channel" }, 403);
  }
  const headers: Record<string, string> = { "x-station": station ? "1" : "0" };
  const auth = request.headers.get("authorization");
  if (auth) headers.authorization = auth;
  const stub = env.RECORD.get(env.RECORD.idFromName(name));
  const res = await stub.fetch(new Request("https://record/" + what, { method: m, headers, body }));
  // (a year posted: the page's badge for it, kept by its channel; badges.ts)
  if (kind === "year" && m === "PUT" && res.ok) {
    await channelStub(env, name).fetch(toChannel(new Request(url.origin + "/", { method: "POST", body: '{"year":true}' }), name, "/_badges")).catch(() => null);
  }
  return res;
}

function dirRequests(env: Env, what: string, name: string, extra = ""): Request {
  return new Request("https://dir/requests?what=" + encodeURIComponent(what) + "&name=" + encodeURIComponent(name) + extra);
}

/** GET /almanac's answers: any page may read them (any origin), and a browser may keep one a minute. */
function almanacAnswer(body: unknown, status = 200): Response {
  const headers: Record<string, string> = { "access-control-allow-origin": "*", "cache-control": body === null ? "no-cache" : "public, max-age=60" };
  if (body !== null) headers["content-type"] = "application/json";
  return new Response(body === null ? null : pyjson(body), { status, headers });
}

// The keeper's moment for a fight its plugin made none of (11/26/2026, Jace: "post the five missing thumbnails"):
//   POST /admin/fights/<channel>/<id>/moment?tick=<t>   the file as the owner's upload takes it (fights.ts, readMoment),
//   only for a fight with no moment; with &replace=1 (11/28/2026, Jace: "make the change and then lets re-scan"), over
//   the one it has, for a moment an older plugin made wrong (update 7's second floor, Yama's fire). The admin token.
// And the picture of a fight's moment (12/05/2026; discord.ts, "The picture"):
//   POST /admin/fights/<channel>/<id>/card   a 1200 by 630 PNG, from the moment-card workflow: the CARD_TOKEN (or the
//   admin token); kept, and the Discord post waiting for it sent.
async function keeperMoment(request: Request, env: Env, parts: string[]): Promise<Response> {
  const auth = request.headers.get("authorization") || "";
  const card = parts[4] === "card";
  const keeperOk = !!env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 16 && sameText(auth, "Bearer " + env.ADMIN_TOKEN);
  const cardOk = card && !!env.CARD_TOKEN && env.CARD_TOKEN.length >= 16 && sameText(auth, "Bearer " + env.CARD_TOKEN);
  if (!keeperOk && !cardOk) return new Response("no", { status: 403 });
  const name = parts[2] || "", id = parts[3] || "";
  if (!NAME.test(name) || parts.length !== 5 || (parts[4] !== "moment" && !card)) return new Response("which fight?", { status: 400 });
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const url = new URL(request.url);
  url.searchParams.set("id", id); url.searchParams.set(card ? "card" : "moment", "1");
  return channelStub(env, name).fetch(toChannel(new Request(url.toString(), request), name, "/_fights_admin"));
}

/** The keeper's backups (backup.ts): GET /admin/backups, POST /admin/backups, GET /admin/backups/<day>/<file>,
 *  POST /admin/backups/<day>/channels/<channel>/restore[?confirm=1]. */
async function adminBackups(request: Request, env: Env, parts: string[]): Promise<Response> {
  const auth = request.headers.get("authorization") || "";
  if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16 || !sameText(auth, "Bearer " + env.ADMIN_TOKEN)) return new Response("no", { status: 403 });
  const bucket = env.CLIPS;
  if (!bucket) return Response.json({ error: "no bucket: no backups" }, { status: 503 });
  if (parts.length === 2) {
    if (request.method === "POST") return env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/backup", { method: "POST" });
    if (request.method !== "GET") return new Response(null, { status: 405 });
    const l = await bucket.list({ prefix: BACKUP_PREFIX, delimiter: "/" });
    const days = l.delimitedPrefixes.map((p) => p.slice(BACKUP_PREFIX.length).replace(/\/$/, "")).filter((d) => DAY_RE.test(d)).sort().reverse();
    const out = [];
    for (const day of days) {
      const m = await bucket.get(BACKUP_PREFIX + day + "/manifest.json");
      out.push({ day, manifest: m ? await m.json() : null });
    }
    return Response.json({ backups: out });
  }
  const day = parts[2] || "";
  if (!DAY_RE.test(day)) return Response.json({ error: "a day: YYYY-MM-DD" }, { status: 400 });
  if (parts.length === 6 && parts[3] === "channels" && parts[5] === "restore") {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const name = parts[4];
    if (!NAME.test(name)) return Response.json({ error: "which channel?" }, { status: 400 });
    const confirm = new URL(request.url).searchParams.get("confirm") === "1";
    const stub = channelStub(env, name);
    const r = await stub.fetch(new Request("https://channel/_restore?day=" + day + (confirm ? "&confirm=1" : ""), { method: "POST", headers: { "x-channel": name } }));
    const said = await r.text(); // (read before the restart, which cuts off anything still coming from it)
    // (restarted, so nothing it held in memory writes the old state back over the restored one)
    if (confirm && r.ok) await stub.fetch(new Request("https://channel/_reset", { method: "POST", headers: { "x-channel": name } })).catch(() => null);
    return new Response(said, { status: r.status, headers: { "content-type": "application/json" } });
  }
  const file = parts.slice(3).join("/");
  if (request.method !== "GET" || !/^(?:directory|aether|r2|channels\/[A-Za-z0-9_.~-]{1,64})\.obk$|^manifest\.json$/.test(file)) return new Response(null, { status: 404 });
  const obj = await bucket.get(BACKUP_PREFIX + day + "/" + file);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: { "content-type": file.endsWith(".json") ? "application/json" : "application/octet-stream", "cache-control": "no-store" } });
}

async function admin(request: Request, env: Env, parts: string[]): Promise<Response> {
  const auth = request.headers.get("authorization") || "";
  if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16 || !sameText(auth, "Bearer " + env.ADMIN_TOKEN)) {
    return new Response("no", { status: 403 });
  }
  const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
  if (parts[1] === "supporters") {
    // the supporter mark (12/03/2026; support.ts): GET /admin/supporters, every page's mark (those past `until` marked
    // ended); GET, PUT {since?, until?} or DELETE /admin/supporters/<channel>: one page's, set on its channel (what
    // /proof shows) and kept on the Directory's list
    if (parts.length === 2) return request.method === "GET" ? dir.fetch("https://dir/supporters") : new Response(null, { status: 405 });
    const name = parts[2] || "";
    if (parts.length !== 3 || !NAME.test(name)) return new Response("which channel?", { status: 400 });
    if (request.method !== "GET" && request.method !== "PUT" && request.method !== "DELETE") return new Response(null, { status: 405 });
    const raw = request.method === "PUT" ? await request.text() : null;
    if (raw !== null && raw.length > 1024) return new Response(null, { status: 413 });
    const r = await channelStub(env, name).fetch(toChannel(new Request(request.url, { method: request.method, body: raw }), name, "/_support"));
    if (!r.ok || request.method === "GET") return r;
    const got = (await r.json()) as { supporter: Support | null };
    await dir.fetch(new Request("https://dir/supporters?channel=" + encodeURIComponent(name),
      got.supporter ? { method: "PUT", body: JSON.stringify(got.supporter) } : { method: "DELETE" }));
    return Response.json(got);
  }
  if (parts[1] === "researchers") {
    // (the field researcher's mark is the founder's now, 12/03/2026: below)
    return Response.json({ error: "the field researcher's mark is the founder's now: /admin/founders" }, { status: 410 });
  }
  if (parts[1] === "founders") {
    // the founders (12/03/2026; support.ts "Founders"): GET /admin/founders, the list as numbered; GET, PUT {for} or
    // DELETE /admin/founders/<channel>: a founder's line (kept on the channel as the field researcher's was)
    if (parts.length === 2) return request.method === "GET" ? dir.fetch("https://dir/founders") : new Response(null, { status: 405 });
    const name = parts[2] || "";
    if (parts.length !== 3 || !NAME.test(name)) return new Response("which channel?", { status: 400 });
    if (request.method !== "GET" && request.method !== "PUT" && request.method !== "DELETE") return new Response(null, { status: 405 });
    let raw: string | null = null;
    if (request.method === "PUT") {
      raw = await request.text();
      if (raw.length > 1024) return new Response(null, { status: 413 });
      let b: unknown = null;
      try { b = JSON.parse(raw); } catch { /* (below) */ }
      if (!b || typeof b !== "object" || Array.isArray(b) || Object.keys(b).some((k) => k !== "for")) return Response.json({ error: "a JSON object: {for}" }, { status: 400 });
    }
    return channelStub(env, name).fetch(toChannel(new Request(request.url, { method: request.method, body: raw }), name, "/_research"));
  }
  if (parts[1] === "badges") {
    // a page's record badge raised by hand (12/03/2026; channel.ts badgesTold): PUT /admin/badges/<channel> {"record": n}
    const name = parts[2] || "";
    if (parts.length !== 3 || !NAME.test(name)) return new Response("which channel?", { status: 400 });
    if (request.method !== "PUT") return new Response(null, { status: 405 });
    const raw = await request.text();
    if (raw.length > 256) return new Response(null, { status: 413 });
    return channelStub(env, name).fetch(toChannel(new Request(request.url, { method: "PUT", body: raw }), name, "/_badges"));
  }
  if (parts[1] === "trips") {
    // fights sent before trips were, put into trips by hand (12/03/2026; channel.ts tripsPut, fights.ts tripsTold):
    // PUT /admin/trips/<channel> {"trips": [[fight id, …], …]}
    const name = parts[2] || "";
    if (parts.length !== 3 || !NAME.test(name)) return new Response("which channel?", { status: 400 });
    if (request.method !== "PUT") return new Response(null, { status: 405 });
    const raw = await request.text();
    if (raw.length > 65536) return new Response(null, { status: 413 });
    return channelStub(env, name).fetch(toChannel(new Request(request.url, { method: "PUT", body: raw }), name, "/_trips"));
  }
  if (parts[1] === "almanac" && parts.length === 2) {
    // the almanac's keeper: each source's schedule and last error; POST: every source asked now, whatever its schedule
    if (request.method === "GET") return dir.fetch("https://dir/almanac/status");
    if (request.method === "POST") return dir.fetch("https://dir/almanac/force", { method: "POST" });
    return new Response(null, { status: 405 });
  }
  if (parts[1] === "array" && parts.length === 2) {
    // the keeper's backfill (11/10/2026; array.ts's arrayBackfill): a real event the feed lost, put back in its place.
    // Only for a channel handed out and on the open outstations' list (no watch code, not an invite waiting), as only
    // such a channel's reports ever make events.
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const raw = await request.text();
    if (raw.length > 16 * 1024) return Response.json({ error: "16 KB at most" }, { status: 413 });
    let body: unknown = null;
    try { body = JSON.parse(raw); } catch { /* (below) */ }
    const channel = (body && typeof body === "object" && (body as { channel?: unknown }).channel) || "";
    if (typeof channel !== "string" || !NAME.test(channel)) return Response.json({ error: "channel: which outstation" }, { status: 400 });
    const got = arrayBackfill(body);
    if ("error" in got) return Response.json(got, { status: 400 });
    const row = (await (await channelStub(env, channel).fetch(toChannel(new Request(request.url), channel, "/_listing"))).json()) as Listing;
    if (!row.set) return Response.json({ error: "no outstation called that here" }, { status: 404 });
    if (row.code || row.pending) return Response.json({ error: "that outstation isn't on the open list: its events never go on the feed" }, { status: 409 });
    return dir.fetch(new Request("https://dir/array/backfill", { method: "PUT", body: JSON.stringify({ channel, events: got.events }) }));
  }
  if (parts[1] === "aether") {
    // the aether's keeper (aether.ts): the lines with who wrote each, and taking one back or banning its writer
    const aether = env.AETHER.get(env.AETHER.idFromName("aether"));
    if (parts.length === 2) return request.method === "GET" ? aether.fetch("https://aether/admin") : new Response(null, { status: 405 });
    if (parts.length !== 3 || !["unsay", "ban", "unban"].includes(parts[2])) return new Response(null, { status: 404 });
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const raw = await request.text();
    if (raw.length > 4096) return new Response(null, { status: 413 });
    return aether.fetch(new Request("https://aether/admin/" + parts[2], { method: "POST", body: raw }));
  }
  if (parts[1] === "clips") {
    // a channel's clips, whatever its watch code; and any one taken down
    const name = parts[2] || "";
    if (!NAME.test(name) || parts.length > 4) return new Response("which channel?", { status: 400 });
    const url = new URL(request.url);
    if (parts.length === 4) url.searchParams.set("id", parts[3]);
    if (request.method !== "GET" && !(request.method === "DELETE" && parts.length === 4)) return new Response(null, { status: 405 });
    return channelStub(env, name).fetch(toChannel(new Request(url.toString(), request), name, "/_clips_admin"));
  }
  if (parts[1] === "notice" && parts.length === 2) {
    if (request.method === "GET") return dir.fetch("https://dir/notice");
    if (request.method !== "PUT" && request.method !== "DELETE") return new Response(null, { status: 405 });
    let text = "";
    if (request.method === "PUT") {
      const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
      text = oneLine(body?.text, 300);
      if (!text) return Response.json({ error: "a notice needs some words (DELETE takes one down)" }, { status: 400 });
    }
    const r = await dir.fetch(new Request("https://dir/notice", request.method === "PUT"
      ? { method: "PUT", body: JSON.stringify({ text }) } : { method: "DELETE" }));
    const now = (await r.json()) as { notice: { text: string; at: number } | null };
    // to every channel handed out, so each desk connected now hears it (one that connects later asks for it)
    const names = ((await (await dir.fetch("https://dir/")).json()) as { channel: string }[]).map((c) => c.channel);
    await Promise.all(names.map((n) => channelStub(env, n).fetch(toChannel(
      new Request(request.url, { method: "POST", body: JSON.stringify(now) }), n, "/_notice")).catch(() => null)));
    return Response.json(now);
  }
  if (parts[1] === "reports") {
    if (parts.length === 2 && request.method === "GET") return dir.fetch("https://dir/reports?what=list");
    if (parts.length === 3 && request.method === "DELETE") return dir.fetch("https://dir/reports?what=delete&id=" + encodeURIComponent(parts[2]));
    return new Response(null, { status: 405 });
  }
  if (parts[1] === "requests") {
    if (parts.length === 2 && request.method === "GET") return dir.fetch(dirRequests(env, "list", ""));
    const name = parts[2] || "";
    if (parts.length !== 3 || !PLAYER.test(name)) return new Response("which name?", { status: 400 });
    if (request.method === "POST") {
      // handed out: only if someone's waiting for it, and then the code waits for their client
      const waiting = ((await (await dir.fetch(dirRequests(env, "list", ""))).json()) as { channel: string }[]).some((r) => r.channel === name);
      if (!waiting) return Response.json({ error: "nobody is waiting for that name" }, { status: 404 });
      const got = await mint(request, env, name);
      await dir.fetch(dirRequests(env, "give", name, "&code=" + encodeURIComponent(got.code)));
      return Response.json(got);
    }
    if (request.method === "DELETE") return dir.fetch(dirRequests(env, "turn down", name));
    return new Response(null, { status: 405 });
  }
  if (parts.length === 2 && request.method === "GET") {
    // the channels handed out, each with what its channel says now: live, its title, the version of the client
    // that last transmitted on it (so the keeper can see who'd be turned away by a higher MIN_CLIENT), and its seconds
    // on air this month, UTC (the keeper's bill)
    const given = (await (await dir.fetch("https://dir/")).json()) as { channel: string; since?: number }[];
    const rows = await Promise.all(given.map(async (c) => {
      try {
        const r = await channelStub(env, c.channel).fetch(toChannel(new Request(request.url), c.channel, "/_status"));
        const st = (await r.json()) as { live: boolean; viewers: number; title?: string; client?: string; live_s?: number };
        return { ...c, live: st.live, viewers: st.viewers, title: st.title || "", client: st.client || "", live_s: st.live_s || 0 };
      } catch { return { ...c, live: false, viewers: 0, title: "", client: "", live_s: 0 }; } // (c: channel, since, by)
    }));
    return Response.json(rows);
  }
  const name = parts[2] || "";
  if (parts.length !== 3 || !NAME.test(name)) return new Response("which channel?", { status: 400 });
  const stub = channelStub(env, name);
  if (request.method === "POST") return Response.json(await mint(request, env, name));
  if (request.method === "DELETE") {
    await stub.fetch(toChannel(new Request(request.url, { method: "POST" }), name, "/_revoke"));
    await dir.fetch("https://dir/?name=" + encodeURIComponent(name), { method: "DELETE" });
    await dir.fetch("https://dir/supporters?channel=" + encodeURIComponent(name), { method: "DELETE" }); // (its mark went with it)
    // (its year too, the record and the summary: nobody holds the key to manage them now)
    if (env.RECORD) await env.RECORD.get(env.RECORD.idFromName(name)).fetch(new Request("https://record/all", { method: "DELETE", headers: { "x-station": "1" } }));
    return new Response(null, { status: 204 });
  }
  return new Response(null, { status: 405 });
}

// ---- a page moved to a new name (12/08/2026; move.ts) ----------------------------------------------------------------

interface MoveWho { set: boolean; account: string | null; links: { main?: { channel: string }; alts: { channel: string }[] }; moved: string | null }

async function moveWho(env: Env, name: string): Promise<MoveWho> {
  const r = await channelStub(env, name).fetch(new Request("https://channel/_moveWho", { headers: { "x-channel": name } }));
  return (await r.json()) as MoveWho;
}

/** The old page's storage, files, year, row and links moved to `to` (move.ts). `asOwner`: the plugin's ask, checked
 *  against the old page's key and account, and only onto a name nobody has; null: the keeper's, which may merge onto a
 *  page that's there (`confirm` false: only what it would do). */
async function moveChannel(env: Env, from: string, to: string, asOwner: { key: string; account: string; ip: string } | null, confirm: boolean): Promise<Response> {
  if (from === to) return Response.json({ error: "that's the same name" }, { status: 400 });
  const who = await moveWho(env, from);
  if (!who.set) return Response.json({ error: "no page called that here" }, { status: 404 });
  const onto = await moveWho(env, to);
  if (asOwner) {
    const ok = await channelStub(env, from).fetch(new Request("https://channel/_keyok?key=" + encodeURIComponent(asOwner.key), { headers: { "x-channel": from, "cf-connecting-ip": asOwner.ip } }));
    if (!((await ok.json()) as { ok: boolean }).ok) return Response.json({ error: "wrong key for this page" }, { status: 403 });
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("account:" + asOwner.account)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (!who.account || who.account !== h) return Response.json({ error: "this account isn't the one that page was made with" }, { status: 403 });
    if (onto.set) return Response.json({ error: "Outside.wiki/" + to + " is a page already" }, { status: 409 });
  }
  if (!asOwner && !confirm) return Response.json({ from, to, merge: onto.set, done: false, how: "POST again with &confirm=1 to move it" });
  // the storage
  const ex = await channelStub(env, from).fetch(new Request("https://channel/_moveExport", { method: "POST", headers: { "x-channel": from } }));
  const { entries } = (await ex.json()) as { entries: unknown };
  const im = await channelStub(env, to).fetch(new Request("https://channel/_moveImport", { method: "POST", headers: { "x-channel": to }, body: JSON.stringify({ entries }) }));
  if (!im.ok) return new Response(im.body, { status: im.status, headers: { "content-type": "application/json" } });
  await channelStub(env, to).fetch(new Request("https://channel/_reset", { method: "POST", headers: { "x-channel": to } })).catch(() => null);
  // the files (a name's own already there stay: they're the newer page's)
  let files = 0;
  if (env.CLIPS) {
    const gone: string[] = [];
    for (const p of FILE_PREFIXES) {
      let cursor: string | undefined;
      do {
        const page = await env.CLIPS.list({ prefix: p + from + "/", cursor, include: ["httpMetadata", "customMetadata"] });
        for (const o of page.objects) {
          const there = p + to + "/" + o.key.slice((p + from + "/").length);
          if (!(await env.CLIPS.head(there))) {
            const got = await env.CLIPS.get(o.key);
            if (got) { await env.CLIPS.put(there, await got.arrayBuffer(), { httpMetadata: o.httpMetadata, customMetadata: o.customMetadata }); files++; }
          }
          gone.push(o.key);
        }
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
    }
    for (let i = 0; i < gone.length; i += 1000) await env.CLIPS.delete(gone.slice(i, i + 1000));
  }
  // the year (kept as it is; a name with one of its own keeps its own)
  if (env.RECORD) {
    const st = { "x-station": "1" };
    const y = await env.RECORD.get(env.RECORD.idFromName(from)).fetch(new Request("https://record/_export", { headers: st }));
    const ye = y.ok ? ((await y.json()) as { entries: Record<string, unknown> }).entries : {};
    if (Object.keys(ye).length) {
      const put = await env.RECORD.get(env.RECORD.idFromName(to)).fetch(new Request("https://record/_import", { method: "POST", headers: st, body: JSON.stringify({ entries: ye }) }));
      if (put.ok || put.status === 409) await env.RECORD.get(env.RECORD.idFromName(from)).fetch(new Request("https://record/all", { method: "DELETE", headers: st }));
    }
  }
  // its row, founder number and supporter mark; its alts' links; and the old page left as a way to the new one
  const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
  const row = (await (await dir.fetch("https://dir/move?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to), { method: "POST" })).json()) as { founder?: number };
  for (const other of [...(who.links.main ? [who.links.main.channel] : []), ...who.links.alts.map((a) => a.channel)]) {
    await channelStub(env, other).fetch(new Request("https://channel/_linked", { method: "POST", headers: { "x-channel": other }, body: JSON.stringify({ from, moved: to }) })).catch(() => null);
  }
  await channelStub(env, from).fetch(new Request("https://channel/_moveOut", { method: "POST", headers: { "x-channel": from }, body: JSON.stringify({ to }) }));
  return Response.json({ from, to, merged: onto.set, files, founder: row.founder || 0, done: true });
}

/** The SQL copy's reads (sql.ts; the routes above the Array's fights). */
async function sqlRead(request: Request, env: Env, url: URL, parts: string[]): Promise<Response> {
  const headers = { "access-control-allow-origin": "*", "cache-control": "public, max-age=60" };
  const answer = (body: unknown, status = 200) => Response.json(body, { status, headers });
  if (!fightsOn(env)) return answer({ error: "fights aren't on here" }, 404);
  if (request.method !== "GET" && request.method !== "HEAD") return answer({ error: "GET" }, 405);
  if (!env.DB) return answer({ error: "no database here" }, 503);
  const n = (k: string, most: number, dflt: number) => {
    const v = url.searchParams.get(k);
    if (v === null) return dflt;
    return /^\d{1,3}$/.test(v) && +v >= 1 && +v <= most ? +v : NaN;
  };
  try {
    await ready(env.DB, MIGRATIONS);
    if (parts[0] === "hiscores" && parts.length === 1) return answer({ bosses: await bosses(env.DB) });
    if (parts[0] === "hiscores") {
      const limit = n("limit", 100, 25), team = url.searchParams.get("team");
      if (Number.isNaN(limit)) return answer({ error: "limit is how many: 1 to 100" }, 400);
      return answer({ boss: parts[1], rows: await board(env.DB, parts[1].slice(0, 120), limit, team === null ? undefined : team.slice(0, 40)) });
    }
    if (!NAME.test(parts[1])) return answer({ error: "which outstation?" }, 400);
    const limit = n("limit", 100, 50), b = url.searchParams.get("before");
    if (Number.isNaN(limit)) return answer({ error: "limit is how many: 1 to 100" }, 400);
    if (b !== null && !/^\d{1,15}$/.test(b)) return answer({ error: "before is a time: an earlier read's next" }, 400);
    const got = await kills(env.DB, parts[1], limit, b === null ? undefined : +b);
    if (!got) return answer({ error: "no open page called that" }, 404);
    const last = got.kills[got.kills.length - 1];
    return answer({ channel: parts[1], ...got, next: got.kills.length === limit && last ? last.at : null });
  } catch (e) {
    console.warn("sql read:", String(e));
    return answer({ error: "the hiscores can't be read just now" }, 503);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    const upgrade = (request.headers.get("upgrade") || "").toLowerCase() === "websocket";

    if (parts[0] === "admin" && parts[1] === "fights") return keeperMoment(request, env, parts);
    if (parts[0] === "admin" && (parts[1] === "channels" || parts[1] === "requests" || parts[1] === "notice" || parts[1] === "clips" || parts[1] === "reports" || parts[1] === "aether" || parts[1] === "almanac" || parts[1] === "array" || parts[1] === "supporters" || parts[1] === "researchers" || parts[1] === "founders" || parts[1] === "badges" || parts[1] === "trips")) return admin(request, env, parts);
    if (parts[0] === "admin" && parts[1] === "backups") return adminBackups(request, env, parts);
    if (parts[0] === "admin" && parts[1] === "move" && parts.length === 3 && request.method === "POST") {
      // the keeper's move (move.ts): POST /admin/move/<old>?to=<new>[&confirm=1], onto a page that's there too
      const auth = request.headers.get("authorization") || "";
      if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16 || !sameText(auth, "Bearer " + env.ADMIN_TOKEN)) return new Response("no", { status: 403 });
      const from = parts[2], to = url.searchParams.get("to") || "";
      if (!NAME.test(from) || !NAME.test(to)) return Response.json({ error: "which pages?" }, { status: 400 });
      return moveChannel(env, from, to, null, url.searchParams.get("confirm") === "1");
    }
    if (parts[0] === "admin" && parts[1] === "sql" && parts[2] === "seed" && parts.length === 3) {
      // (the SQL copy filled from the pages: sql.ts, the Directory's /sql-seed)
      const auth = request.headers.get("authorization") || "";
      if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16 || !sameText(auth, "Bearer " + env.ADMIN_TOKEN)) return new Response("no", { status: 403 });
      if (request.method !== "POST") return new Response(null, { status: 405 });
      return env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/sql-seed", { method: "POST" });
    }

    // the rate limits (12/05/2026; limits.ts): what one address may ask in a minute, before any Durable Object is woken
    const lane = laneOf(request.method, parts, url.searchParams, upgrade);
    if (!(await withinLimits(lane, request.headers.get("cf-connecting-ip") || "", env))) return tooMany(lane!);

    // a profile's one read (12/06/2026; docs/protocol.md, "A page's one read"): what a visit asks of the relay as it
    // opens, in one request
    if (parts[0] === "page" && parts.length === 2 && NAME.test(parts[1])) return pageRead(request, env, parts[1], url);

    // the aether (11/07/2026; aether.ts): one room for every outstation and visitor, and its read for a page
    if (parts[0] === "aether" && parts.length === 1) {
      const aether = env.AETHER.get(env.AETHER.idFromName("aether"));
      if (upgrade) {
        const channel = url.searchParams.get("channel");
        if (request.method !== "GET" || (channel !== null && !NAME.test(channel))) return new Response(null, { status: 400 });
        return aether.fetch(new Request("https://aether/socket" + url.search, { headers: request.headers }));
      }
      if (request.method !== "GET") return new Response(null, { status: 405 });
      // (held a few seconds, 12/04/2026: held.ts; the same room for every reader)
      return heldRead("aether", "aether", env, () => aether.fetch("https://aether/read"));
    }

    // the globe's one read (12/04/2026; held.ts, "The globe's one read"): GET /globe?since=<an earlier read's
    // events.next>[&stars=1][&almanac=1][&aether=1]: {channels, pending, events: {events, next}, and stars, almanac and
    // aether when asked}, each part as its own route answers it (GET /channels, /array/events, /stars, /almanac, /aether)
    if (parts[0] === "globe" && parts.length === 1) {
      if (request.method !== "GET") return arrayAnswer(null, 405);
      const since = arraySince(url.searchParams.get("since"));
      if (since === null) return arrayAnswer({ error: "since is a cursor: an earlier read's events.next" }, 400);
      const asked = (k: string) => url.searchParams.get(k) === "1";
      const stars = asked("stars"), almanac = asked("almanac"), withAether = asked("aether");
      const key = (stars ? "s" : "") + (almanac ? "a" : ""), ms = holdMs("globe", env.HELD_SECONDS);
      let whole = ms > 0 ? HELD_GLOBE.get(key) : undefined;
      if (!whole) {
        const ask = new URLSearchParams();
        if (stars) ask.set("stars", "1");
        if (almanac) ask.set("almanac", "1");
        const r = await env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/globe" + (ask.toString() ? "?" + ask : ""));
        if (r.status !== 200) return arrayAnswer({ error: "the relay's list didn't answer: try again" }, r.status >= 500 ? 503 : r.status);
        whole = (await r.json()) as GlobeWhole;
        HELD_GLOBE.put(key, whole, ms);
        // (and the feed for GET /array/events's readers, as its own read would have held it)
        const ems = holdMs("events", env.HELD_SECONDS);
        if (ems > 0 && !HELD_FEED.get("feed")) HELD_FEED.put("feed", whole.feed, ems);
      }
      const out: Record<string, unknown> = { channels: whole.channels, pending: whole.pending, events: feedRead(whole.feed.events, whole.feed.last, since) };
      if (stars) out.stars = whole.stars ?? [];
      if (almanac) out.almanac = whole.almanac ?? null;
      // (the drought, 12/06/2026: the Array's dry board, the front page's chatbox; drought.ts)
      if ((whole as { drought?: unknown }).drought) out.drought = (whole as { drought?: unknown }).drought;
      // (the forecasts, 12/06/2026: the front page's forecasts stone; forecast.ts)
      if ((whole as { forecasts?: unknown }).forecasts) out.forecasts = (whole as { forecasts?: unknown }).forecasts;
      if (withAether) {
        let read: unknown = null;
        try {
          const a = await heldRead("aether", "aether", env, () => env.AETHER.get(env.AETHER.idFromName("aether")).fetch("https://aether/read"));
          if (a.status === 200) read = await a.json();
        } catch { /* (null: the globe keeps what it has, and asks again next time) */ }
        out.aether = read;
      }
      return arrayAnswer(out);
    }

    // an anomaly report from a friend's outstation: its channel checked against its key when it gives them
    if (parts[0] === "reports" && parts.length === 1) {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      const n = parseInt(request.headers.get("content-length") || "0") || 0;
      if (n > REPORT_LOG + 16 * 1024) return Response.json({ error: "a report is 64 KB at most" }, { status: 413 });
      const raw = await request.text();
      if (raw.length > REPORT_LOG + 16 * 1024) return Response.json({ error: "a report is 64 KB at most" }, { status: 413 });
      let checked = "";
      try {
        const b = JSON.parse(raw) as { channel?: unknown; key?: unknown };
        if (typeof b.channel === "string" && NAME.test(b.channel) && typeof b.key === "string" && b.key) {
          const r = await channelStub(env, b.channel).fetch(toChannel(new Request(url.origin + "/?key=" + encodeURIComponent(b.key), { headers: request.headers }), b.channel, "/_keyok"));
          if (((await r.json()) as { ok: boolean }).ok) checked = b.channel;
        }
      } catch { /* not JSON: the Directory says so */ }
      const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
      return dir.fetch(new Request("https://dir/reports?what=add&checked=" + encodeURIComponent(checked), { method: "POST", headers: request.headers, body: raw }));
    }

    // clips on a player's Outside page (clips.ts): the files straight from the bucket, the rest through the channel
    if (parts[0] === "clips" && (parts.length === 2 || parts.length === 3) && NAME.test(parts[1])) {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, POST, DELETE",
                                                             "access-control-allow-headers": "range, content-type, authorization", "access-control-max-age": "86400" } });
      }
      if (parts.length === 3) {
        const m = /^([A-Za-z0-9_-]{16,32})\.(mp4|jpg)$/.exec(parts[2]);
        if ((request.method === "GET" || request.method === "HEAD") && m) return serveFile(env.CLIPS, fileKey(parts[1], m[1], m[2] as "mp4" | "jpg"), request);
        if ((request.method === "DELETE" || request.method === "POST") && ID.test(parts[2])) {
          url.searchParams.set("id", parts[2]);
          return channelStub(env, parts[1]).fetch(toChannel(new Request(url.toString(), request), parts[1], "/_clips"));
        }
        return new Response(null, { status: 404 });
      }
      if (request.method === "GET" || request.method === "POST") return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], "/_clips"));
      return new Response(null, { status: 405 });
    }

    // recorded fights on a player's page (fights.ts, 11/20/2026): everything through the channel, which knows which are
    // shown to anyone; off unless the FIGHTS switch is "on"
    if (parts[0] === "fights" && parts.length >= 2 && parts.length <= 4 && NAME.test(parts[1])) {
      if (!fightsOn(env)) return Response.json({ error: "fights aren't on here" }, { status: 404, headers: { "access-control-allow-origin": "*" } });
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, POST, DELETE",
                                                             "access-control-allow-headers": "authorization, range, content-type, x-moment-tick", "access-control-max-age": "86400" } });
      }
      // (a fight's scene moment, 11/21/2026: /fights/<channel>/<id>/moment to keep or take away, /moment.bin to fetch)
      if (parts.length === 4) {
        // (and its moment's picture, card.png, 12/05/2026: discord.ts, "The picture"; read only)
        if (/^[A-Za-z0-9_-]{22}$/.test(parts[2]) && (parts[3] === "card.png" || parts[3] === "card.gif")) {
          if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
          url.searchParams.set("id", parts[2]); url.searchParams.set("card", "1"); url.searchParams.set("file", "1");
          url.searchParams.set("type", parts[3].slice(5));
          url.searchParams.delete("moment");
          return channelStub(env, parts[1]).fetch(toChannel(new Request(url.toString(), request), parts[1], "/_fights"));
        }
        if (!/^[A-Za-z0-9_-]{22}$/.test(parts[2]) || (parts[3] !== "moment" && parts[3] !== "moment.bin")) return new Response(null, { status: 404 });
        url.searchParams.set("id", parts[2]);
        url.searchParams.set("moment", "1");
        if (parts[3] === "moment.bin") {
          if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
          url.searchParams.set("file", "1");
        } else if (request.method !== "POST" && request.method !== "DELETE") return new Response(null, { status: 405 });
        return channelStub(env, parts[1]).fetch(toChannel(new Request(url.toString(), request), parts[1], "/_fights"));
      }
      if (parts.length === 3) {
        const m = /^([A-Za-z0-9_-]{22})(\.jsonl\.gz)?$/.exec(parts[2]);
        if (!m) return new Response(null, { status: 404 });
        url.searchParams.set("id", m[1]);
        url.searchParams.delete("moment");
        if (m[2]) {
          if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
          url.searchParams.set("file", "1");
        } else if (request.method !== "POST" && request.method !== "DELETE") return new Response(null, { status: 405 });
        return channelStub(env, parts[1]).fetch(toChannel(new Request(url.toString(), request), parts[1], "/_fights"));
      }
      if (request.method === "GET" || request.method === "POST") return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], "/_fights"));
      return new Response(null, { status: 405 });
    }

    // an encounter's recap (12/05/2026, recap.ts): POST with the facts Debrief's coach read from its recording; the
    // channel's list read as the fight page reads it (so only a fight this reader may see), then the recap kept for
    // those facts, or a new one from Workers AI
    if (parts[0] === "recap" && parts.length === 3 && NAME.test(parts[1]) && /^[A-Za-z0-9_-]{22}$/.test(parts[2])) {
      const cors = { "access-control-allow-origin": "*", "cache-control": "no-store" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
      if (request.method !== "POST") return new Response(null, { status: 405, headers: cors });
      if (!fightsOn(env)) return Response.json({ error: "fights aren't on here" }, { status: 404, headers: cors });
      const n = parseInt(request.headers.get("content-length") || "0") || 0;
      const text = n > RECAP_BODY ? "" : await request.text();
      if (!text || text.length > RECAP_BODY) return Response.json({ error: "a recap's body is {\"facts\": …}, 4 KB at most" }, { status: 400, headers: cors });
      let body: { facts?: unknown };
      try { body = JSON.parse(text); } catch { return Response.json({ error: "not JSON" }, { status: 400, headers: cors }); }
      const ask = new URL(url.origin + "/fights/" + encodeURIComponent(parts[1]));
      ask.searchParams.set("with", parts[2]);
      const code = url.searchParams.get("code");
      if (code) ask.searchParams.set("code", code);
      const r = await channelStub(env, parts[1]).fetch(toChannel(new Request(ask.toString()), parts[1], "/_fights"));
      if (r.status !== 200) return new Response(r.body, { status: r.status, headers: { ...cors, "content-type": "application/json" } });
      const list = (await r.json()) as { fights?: Fight[]; history?: import("./fights").TimeEntry[] };
      const fight = (list.fights || []).find((f) => f.id === parts[2]);
      if (!fight) return Response.json({ error: "no encounter with that id on this page" }, { status: 404, headers: cors });
      const got = await recapFor(env, parts[1], fight, list.history || [], body?.facts);
      if ("error" in got) return Response.json({ error: got.error }, { status: got.status, headers: cors });
      return Response.json({ id: fight.id, ...got }, { headers: cors });
    }

    // kept for a player's page (keep.ts, 11/14/2026): their bank and their model, through the channel
    if (parts[0] === "keep" && parts.length === 3 && NAME.test(parts[1])) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_KEEP });
      url.searchParams.set("what", parts[2]);
      return channelStub(env, parts[1]).fetch(toChannel(new Request(url.toString(), request), parts[1], "/_keep"));
    }

    // a broadcaster's own emotes (emotes.ts, 11/14/2026): the pictures straight from the bucket, the rest through the channel
    if (parts[0] === "emotes" && (parts.length === 2 || parts.length === 3) && NAME.test(parts[1])) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_KEEP });
      if (parts.length === 3) {
        const m = /^([A-Za-z0-9_-]{16,32})\.(png|jpg|gif)$/.exec(parts[2]);
        if ((request.method === "GET" || request.method === "HEAD") && m) return serveFile(env.CLIPS, emoteKey(parts[1], m[1], m[2]), request);
        if (request.method === "DELETE") {
          url.searchParams.set("name", parts[2]);
          return channelStub(env, parts[1]).fetch(toChannel(new Request(url.toString(), request), parts[1], "/_emotes"));
        }
        return new Response(null, { status: 404 });
      }
      if (request.method === "GET" || request.method === "POST") return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], "/_emotes"));
      return new Response(null, { status: 405 });
    }

    // your year (11/10/2026; record.ts): the encrypted record and the public summary
    if ((parts[0] === "record" && (parts.length === 2 || parts.length === 3)) || (parts[0] === "year" && parts.length === 2)) {
      if (!NAME.test(parts[1])) return recordAnswer({ error: "which outstation?" }, 400);
      return record(request, env, parts, url);
    }

    // asking for a portal: a friend's client, with a secret of its own (the pickup) that collects the answer
    // (any page may ask and collect, 11/11/2026: outside.wiki's "Open your own" asks from the globe as the client's
    // first screen does, so nobody has to email; the same limits hold, 3 an hour from one address and 50 waiting)
    if (parts[0] === "requests" && parts.length === 2) {
      const answer = await (async (): Promise<Response> => {
        if (request.method === "OPTIONS") return new Response(null, { status: 204 });
        const name = parts[1];
        if (!PLAYER.test(name)) return Response.json({ error: "a player's name: 1 to 12 letters, numbers and _, lower case" }, { status: 400 });
        const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
        const pickup = "&pickup=" + encodeURIComponent(url.searchParams.get("pickup") || "");
        if (request.method === "POST") {
          const n = parseInt(request.headers.get("content-length") || "0") || 0;
          if (n > 4096) return new Response(null, { status: 413 });
          return dir.fetch(new Request(dirRequests(env, "ask", name).url, { method: "POST", headers: request.headers, body: request.body }));
        }
        if (request.method === "GET") return dir.fetch(dirRequests(env, "check", name, pickup));
        if (request.method === "DELETE") return dir.fetch(dirRequests(env, "cancel", name, pickup));
        return new Response(null, { status: 405 });
      })();
      const h = new Headers(answer.headers);
      h.set("access-control-allow-origin", "*");
      h.set("access-control-allow-methods", "GET, POST, DELETE");
      h.set("access-control-allow-headers", "content-type");
      h.set("cache-control", "no-store");
      return new Response(answer.body, { status: answer.status, headers: h });
    }

    // a page moved to the name the game shows now (12/08/2026; move.ts): POST /move/<old>?key= {"to", "account"}
    if (parts[0] === "move" && parts.length === 2) {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      const from = parts[1], raw = await request.text();
      if (!NAME.test(from) || raw.length > 1024) return Response.json({ error: "which page?" }, { status: 400 });
      let body: { to?: unknown; account?: unknown } | null = null;
      try { body = JSON.parse(raw); } catch { /* (below) */ }
      const to = typeof body?.to === "string" ? body.to : "", account = typeof body?.account === "string" && /^-?[0-9]{1,20}$/.test(body.account) ? body.account : "";
      if (!PLAYER.test(to)) return Response.json({ error: "a player's name: 1 to 12 letters, numbers and _, lower case" }, { status: 400 });
      if (!account) return Response.json({ error: "the account's hash, as RuneLite gives it" }, { status: 400 });
      const key = url.searchParams.get("key") || "";
      const r = await moveChannel(env, from, to, { key, account, ip: request.headers.get("cf-connecting-ip") || "" }, true);
      if (!r.ok) return r;
      return Response.json({ ...((await r.json()) as object), channel: to, key, code: attachCode(relayOf(request.url), to, key) });
    }

    // claiming a name (11/15/2026, docs/protocol.md "Claiming a name"): the Outside plugin's own channel, for a player
    // from the Plugin Hub with no outstation and no invite. Only a name nobody has; marked unproven
    if (parts[0] === "claim" && parts.length === 1) {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      const raw = await request.text();
      if (raw.length > 1024) return Response.json({ error: "a claim is a name" }, { status: 413 });
      let body: { player?: unknown; account?: unknown } | null = null;
      try { body = JSON.parse(raw); } catch { /* (below) */ }
      const player = typeof body?.player === "string" ? body.player : "";
      if (!PLAYER.test(player)) return Response.json({ error: "a player's name: 1 to 12 letters, numbers and _, lower case" }, { status: 400 });
      const account = typeof body?.account === "string" && /^-?[0-9]{1,20}$/.test(body.account) ? body.account : "";
      // (tests only, with TEST_FORGET: x-test-from stands in for the address, so each test is a place of its own)
      const ip = (env.TEST_FORGET === "1" && request.headers.get("x-test-from")) || request.headers.get("cf-connecting-ip") || "";
      const from = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("claim:" + ip)))]
        .slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
      const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
      const row = "https://dir/?name=" + encodeURIComponent(player);
      const took = await dir.fetch("https://dir/claim?name=" + encodeURIComponent(player) + "&from=" + from, { method: "POST" });
      if (took.status === 409) {
        // (taking a name back, 11/15/2026: a name held unproven gives a challenger's key; counted against the day as a
        // claim is; docs/protocol.md "Taking a name back")
        const ch = await channelStub(env, player).fetch(new Request(new URL("/_challenge", request.url).toString(),
          { method: "POST", headers: { "x-channel": player, "x-account": account } }));
        if (!ch.ok) return new Response(ch.body, { status: ch.status, headers: { "content-type": "application/json" } });
        const { key } = (await ch.json()) as { key: string };
        await dir.fetch("https://dir/claim?name=" + encodeURIComponent(player) + "&from=" + from + "&counted=1", { method: "POST" });
        return Response.json({ channel: player, key, code: attachCode(relayOf(request.url), player, key), proof: "challenging" });
      }
      if (took.status !== 204) return new Response(took.body, { status: took.status, headers: { "content-type": "application/json" } });
      let minted: Response | null = null;
      try {
        minted = await channelStub(env, player).fetch(new Request(new URL("/_mint?new=1&claim=1", request.url).toString(),
          { method: "POST", headers: { "x-channel": player, "x-account": account } }));
      } catch { /* (below) */ }
      const got = minted && minted.ok ? ((await minted.json()) as { key?: string }) : null;
      if (!got?.key) {
        await dir.fetch(row, { method: "DELETE" }).catch(() => null);
        return Response.json({ error: minted?.status === 409 ? "that name has an outstation already" : "the claim didn't go through: try again" },
                             { status: minted?.status === 409 ? 409 : 503 });
      }
      return Response.json({ channel: player, key: got.key, code: attachCode(relayOf(request.url), player, got.key), proof: "unproven" });
    }

    // a page taken down by its own key, and friends only from the plugin (11/16/2026, the permissions review):
    // DELETE /channels/<channel>?key= (204; the name free again: its row, its record and its year go too);
    // PUT /code/<channel>?key= {"code"} ({"code": true | false}; "" for anyone); GET /code/<channel>?key= {"code": "<the
    // code>"}, the owner's own (11/17/2026: the plugin sets it, the outstation reads it)
    if (parts[0] === "channels" && parts.length === 2 && request.method === "DELETE") {
      const name = parts[1];
      if (!NAME.test(name)) return Response.json({ error: "which outstation?" }, { status: 400 });
      const r = await channelStub(env, name).fetch(toChannel(request, name, "/_takedown"));
      if (r.status !== 204) return r;
      const dir = env.DIRECTORY.get(env.DIRECTORY.idFromName("directory"));
      await dir.fetch("https://dir/?name=" + encodeURIComponent(name), { method: "DELETE" });
      await dir.fetch("https://dir/supporters?channel=" + encodeURIComponent(name), { method: "DELETE" }); // (its mark went with it)
      if (env.RECORD) await env.RECORD.get(env.RECORD.idFromName(name)).fetch(new Request("https://record/all", { method: "DELETE", headers: { "x-station": "1" } }));
      return new Response(null, { status: 204 });
    }
    // tending the page's chat from the page (11/16/2026): POST /tend/<channel>?key= {"token"} (200 {"until"}); the page then
    // opens /desk/<channel>?tend=<token> (channel.ts, openTend)
    if (parts[0] === "tend" && parts.length === 2) {
      const name = parts[1];
      if (!NAME.test(name)) return Response.json({ error: "which outstation?" }, { status: 400 });
      if (request.method !== "POST") return new Response(null, { status: 405 });
      return channelStub(env, name).fetch(toChannel(request, name, "/_tend"));
    }
    // editing the page from the page (11/21/2026, update 6): POST /edit/<channel>?key= {"token"} (200 {"until"}) from the
    // plugin's "Edit my page"; GET /edit/<channel> with the token as Bearer, what it may do (channel.ts, editToken)
    if (parts[0] === "edit" && parts.length === 2) {
      const name = parts[1];
      if (!NAME.test(name)) return Response.json({ error: "which outstation?" }, { status: 400 });
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_KEEP });
      if (request.method !== "POST" && request.method !== "GET") return new Response(null, { status: 405 });
      return channelStub(env, name).fetch(toChannel(request, name, "/_edit"));
    }
    // alts under one page (update 11, link.ts): /link/<channel>[/<other>]?key=, the owner's, in its channel
    if (parts[0] === "link" && (parts.length === 2 || parts.length === 3)) {
      const name = parts[1];
      if (!NAME.test(name) || (parts.length === 3 && !NAME.test(parts[2]))) return Response.json({ error: "which outstation?" }, { status: 400 });
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_KEEP });
      if (parts.length === 3 ? request.method !== "DELETE" : request.method !== "GET" && request.method !== "POST") return new Response(null, { status: 405 });
      const u = new URL(request.url);
      if (parts.length === 3) u.searchParams.set("other", parts[2]);
      return channelStub(env, name).fetch(toChannel(new Request(u.toString(), { method: request.method, headers: request.headers }), name, "/_link"));
    }
    if (parts[0] === "code" && parts.length === 2) {
      const name = parts[1];
      if (!NAME.test(name)) return Response.json({ error: "which outstation?" }, { status: 400 });
      if (request.method !== "PUT" && request.method !== "GET") return new Response(null, { status: 405 });
      return channelStub(env, name).fetch(toChannel(request, name, "/_code"));
    }

    // who stands behind a name (11/15/2026): {"proof": "unproven" | "vouched"}, anyone's, for the page's mark
    if (parts[0] === "proof" && parts.length === 2 && (request.method === "GET" || request.method === "HEAD")) {
      const name = parts[1];
      if (!NAME.test(name)) return Response.json({ error: "which outstation?" }, { status: 400 });
      const r = await channelStub(env, name).fetch(toChannel(request, name, "/_proof"));
      const h = new Headers(r.headers);
      h.set("access-control-allow-origin", "*");
      h.set("cache-control", "public, max-age=60");
      return new Response(r.body, { status: r.status, headers: h });
    }

    // invites: an outstation's own (its key in the query to read them, in the body to use one), all in its channel
    if (parts[0] === "invites" && parts.length === 2) {
      const name = parts[1];
      if (!NAME.test(name)) return Response.json({ error: "which outstation?" }, { status: 400 });
      if (request.method === "GET") return channelStub(env, name).fetch(toChannel(request, name, "/_invites"));
      if (request.method !== "POST") return new Response(null, { status: 405 });
      const raw = await request.text();
      if (raw.length > 4096) return Response.json({ error: "an invite is a key and a name" }, { status: 413 });
      return channelStub(env, name).fetch(toChannel(new Request(request.url, { method: "POST", headers: request.headers, body: raw }), name, "/_invites"));
    }

    // settling, gone (11/10/2026; the file's head): an app built while it was here gets a line it shows, not a 404 that
    // reads as an older relay; a page on another origin can read it too
    if ((parts[0] === "settle" || parts[0] === "home") && parts.length === 2) {
      return Response.json({ error: SETTLING_GONE }, { status: 410, headers: { "access-control-allow-origin": "*", "cache-control": "no-store" } });
    }

    // the Array's events (11/08/2026; array.ts): what's happening across the open outstations, for outside.wiki's front
    // page; any page may read it
    if (parts[0] === "array" && parts[1] === "events" && parts.length === 2) {
      if (request.method !== "GET") return arrayAnswer(null, 405);
      const since = arraySince(url.searchParams.get("since"));
      if (since === null) return arrayAnswer({ error: "since is a cursor: an earlier read's next" }, 400);
      // (one channel's only, 12/04/2026: &channel=, every one of its events still kept, in one read; array.ts's feedReadOf)
      const only = url.searchParams.get("channel");
      if (only !== null && !NAME.test(only)) return arrayAnswer({ error: "which outstation?" }, 400);
      // (12/02/2026, held.ts: the whole feed held a few seconds and every since answered from it, by the Directory's own
      // read; a page asking since a time of its own, new each read, would miss a hold kept by address)
      const ms = holdMs("events", env.HELD_SECONDS);
      let feed = ms > 0 ? HELD_FEED.get("feed") : undefined;
      if (!feed) {
        const r = await env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/array/all");
        if (r.status !== 200) return r;
        feed = (await r.json()) as FeedWhole;
        HELD_FEED.put("feed", feed, ms);
      }
      return arrayAnswer(only !== null ? feedReadOf(feed.events, feed.last, since, only) : feedRead(feed.events, feed.last, since));
    }

    // the Array's fights (11/26/2026; fights.ts, "The Array's fights"): the newest fights shown to anyone across the open
    // outstations, and the busiest bosses, for outside.wiki's front page; any page may read it. Not /fights/recent:
    // "recent" is a name a player can have. Off with the fights (their 404)
    // the hiscores and kill history (12/05/2026; sql.ts): straight from D1, no Durable Object woken; only open pages'
    // encounters shown to anyone. Off with the fights (their 404); no database bound, or D1 failing, a 503
    //   GET /hiscores                               every boss: {"bosses": [{boss, key, fights, kills, players, last}]}
    //   GET /hiscores/<boss>?team=&limit=<1-100>    its board: {"boss", "rows": [{rank, channel, name, team, seconds, time, fight, at, kills}]}
    //   GET /kills/<channel>?limit=<1-100>&before=  a page's: {"channel", "name", "kills": [{id, boss, foe, at, ticks, died, kc, time, seconds, pb, slots, trimmed}], "next"}
    if ((parts[0] === "hiscores" && parts.length <= 2) || (parts[0] === "kills" && parts.length === 2)) return sqlRead(request, env, url, parts);
    if (parts[0] === "array" && parts[1] === "fights" && parts.length === 2) {
      if (!fightsOn(env)) return Response.json({ error: "fights aren't on here" }, { status: 404, headers: { "access-control-allow-origin": "*" } });
      if (request.method !== "GET" && request.method !== "HEAD") return arrayAnswer(null, 405);
      const limit = url.searchParams.get("limit");
      if (limit !== null && !/^\d{1,3}$/.test(limit)) return arrayAnswer({ error: "limit is how many: 1 to 60 (500 for one boss)" }, 400);
      const ask = new URLSearchParams();
      if (limit !== null) ask.set("limit", limit);
      const boss = url.searchParams.get("boss");
      if (boss) ask.set("boss", boss.slice(0, 120));
      const where = "https://dir/fights-feed" + (ask.toString() ? "?" + ask.toString() : "");
      // (a HEAD as a GET, as before: the runtime leaves out the body)
      return heldRead("fights?" + ask.toString(), "fights", env, () => env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch(where));
    }

    // shooting stars (11/08/2026; stars.ts): the stars the plugins have found, and who found each; any page may read it
    if (parts[0] === "stars" && parts.length === 1) {
      if (request.method !== "GET") return arrayAnswer(null, 405);
      return heldRead("stars", "stars", env, () => env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/stars"));
    }

    // (tests only, with TEST_FORGET: the Directory put to sleep, so a test can see what its storage brings back)
    if (url.pathname === "/test/forget" && request.method === "POST" && env.TEST_FORGET === "1") {
      await env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/forget", { method: "POST" }).catch(() => null);
      return new Response(null, { status: 204 });
    }
    // (tests only, with TEST_FORGET: the Array's fights' storage emptied, so the next read gathers them as the first does)
    if (url.pathname === "/test/fight-feed" && request.method === "DELETE" && env.TEST_FORGET === "1") {
      return env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/test-feed", { method: "DELETE" });
    }
    // (tests only, with TEST_FORGET: what the Directory's storage holds of a channel's row on the open list, and how
    // often it's asked that channel since it woke; a POST's fields put into the row, as a telling that was lost)
    if (parts[0] === "test" && parts[1] === "listed" && parts.length === 3 && env.TEST_FORGET === "1") {
      return env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch(new Request(
        "https://dir/test-listed?name=" + encodeURIComponent(parts[2]), { method: request.method, body: request.method === "POST" ? await request.text() : null }));
    }

    // the almanac (11/09/2026; almanac.ts): the news, the worlds and the market, as the relay last fetched them; any page
    // may read it
    if (parts[0] === "almanac" && parts.length === 1) {
      if (request.method !== "GET") return almanacAnswer(null, 405);
      return heldRead("almanac", "almanac", env, () => env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/almanac"));
    }

    // the lookups (11/10/2026; lookup.ts): Wise Old Man's and RuneProfile's records of a player and the item and metric
    // icons, fetched by the relay and shared by every visitor (one object for the relay, lookups.ts); any page may read them
    if ((parts[0] === "lookup" || parts[0] === "icon") && !upgrade && env.LOOKUPS) {
      if (request.method !== "GET") return new Response(null, { status: 405, headers: { "access-control-allow-origin": "*" } });
      // (an icon already kept in the bucket: straight from it, no Durable Object woken; 12/06/2026, lookup.ts's iconKey)
      const w = parts[0] === "icon" && env.CLIPS ? lookupWant(parts) : null, k = w ? iconKey(w) : null;
      if (k) {
        const obj = await env.CLIPS!.get(k).catch(() => null);
        if (obj) {
          return new Response(obj.body, { headers: { "access-control-allow-origin": "*", "access-control-expose-headers": "x-lookup-at, x-lookup-stale",
                                                     "content-type": "image/png", "cache-control": "public, max-age=604800", etag: obj.httpEtag } });
        }
      }
      return env.LOOKUPS.get(env.LOOKUPS.idFromName("lookups")).fetch(new Request(url.origin + url.pathname + url.search));
    }

    // the open portals: every channel handed out that has no watch code, live ones first (Outside's portals page)
    // (the Directory answers it from what each channel has told it: one request, whatever the number of channels)
    if (request.method === "GET" && url.pathname === "/channels") {
      return heldRead("channels", "channels", env, () => env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/channels"));
    }

    if (request.method === "POST" && parts.length === 2 && parts[0] === "dink" && NAME.test(parts[1])) {
      const n = parseInt(request.headers.get("content-length") || "0") || 0;
      if (n > MAX_POST) return new Response(null, { status: 413 });
      return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], "/_dink"));
    }

    // the game state kept (11/07/2026; game.ts): for Outside while the outstation's dark, with the watch code as watching
    // (and POSTed, 11/16/2026: the Plugin Hub's plugin's snapshot and presence, docs/protocol.md "The snapshot")
    // the chat's older lines, and the register's older notes (11/17/2026; docs/protocol.md "The register"), with the
    // watch code as watching
    if ((parts[0] === "chat" || parts[0] === "register") && parts.length === 2 && !upgrade) {
      if (request.method !== "GET") return new Response(null, { status: 405 });
      if (!NAME.test(parts[1])) return Response.json({ error: "which outstation?" }, { status: 400 });
      return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], parts[0] === "chat" ? "/_chat" : "/_register"));
    }
    // one page of the collection log kept, with its kill counts, for the chat's !outside (log.ts; 12/03/2026)
    if (parts[0] === "log" && parts.length === 2 && !upgrade) {
      if (request.method !== "GET") return new Response(null, { status: 405 });
      if (!NAME.test(parts[1])) return Response.json({ error: "which outstation?" }, { status: 400 });
      return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], "/_log"));
    }
    if (parts[0] === "game" && parts.length === 2 && !upgrade) {
      if (request.method !== "GET" && request.method !== "POST") return new Response(null, { status: 405 });
      if (!NAME.test(parts[1])) return Response.json({ error: "which outstation?" }, { status: 400 });
      return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], request.method === "POST" ? "/_gamepost" : "/_game"));
    }

    if (upgrade) {
      if (request.method !== "GET" || parts.length !== 2 || !ROLES.has(parts[0]) || !NAME.test(parts[1])) {
        return new Response(null, { status: 400 });
      }
      return channelStub(env, parts[1]).fetch(toChannel(request, parts[1], "/" + parts[0]));
    }

    if (url.pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
      return new Response("the relay for ⊂λ,ｍ⊙ outstation\n", { headers: { "content-type": "text/plain" } });
    }
    return new Response(null, { status: 404 });
  },

  // the Cron Trigger (wrangler.jsonc, every 5 minutes): the almanac's due sources asked, in the Directory
  // (and once a day, the first tick at or after BACKUP_HOUR UTC, the day's backup: backup.ts, 12/05/2026)
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/almanac/tick", { method: "POST" }).then(() => {}));
    if (backupDue(controller.scheduledTime)) {
      ctx.waitUntil(env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch("https://dir/backup", { method: "POST" }).then(() => {}, () => {}));
    }
  },
} satisfies ExportedHandler<Env>;
