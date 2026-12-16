// One channel of the portal: its transmitter, its viewers, its desks (the chat window) and its sound.
//
// The same protocol as relay-py/relay.py (docs/protocol.md), as a Durable Object: one object per channel,
// using Cloudflare's WebSocket Hibernation, so a channel with only viewers and the chat waiting (off air)
// sleeps between messages and costs almost nothing. A sleeping object forgets what's in memory, so what
// must outlive a sleep (the key's hash, the watch code, the chat so far, the poll, the blocks, the reports)
// is in the object's own storage; each socket's own state is in its attachment. While a channel is live its
// frames keep it awake, so the last frame lives in memory only.
//
// The game (11/07/2026; game.ts, docs/protocol.md "The game"): the Outside plugin's socket (/game/<channel>?key=), one at
// a time, its fields kept and what changed passed to seated viewers, lookers and desks; saved at most once a minute while
// messages come, and as it closes, so a page shows the last of it while the player's away.
//
// The Array's events (11/08/2026; array.ts, docs/protocol.md "The Array's events"): what each field report adds (a kill,
// a level, a pet, a big drop, a log slot, a clue), told to the Directory only while the channel's live and listed.
//
// Settling (11/08/2026) went on 11/10/2026 (docs/protocol.md, "Settling"): a meta saved while it was here may still hold
// "home", "homeAt" and "settle"; they're dropped as the meta's read (the constructor), and gone from storage at its next
// save.
//
// The globe's from the plugin (11/08/2026; game.ts): following's square (and its world), and what they're doing, held
// in memory for the channel's row of GET /channels; and the shooting stars they find, passed to the Directory's list
// (stars.ts), which names the first listed outstation to find each (11/09/2026).
//
// Your year (11/10/2026; docs/record.md): the owner's own "where", "activity" and Array events go to this channel's
// desks, and nowhere else, as {"mine": {...}} lines (tellMine), so the app can keep its record; and, with the plugin's
// "Record my exact path for my year" on, "here", the exact tile, passed on at once and never kept (takeHere). The record
// itself is kept by record.ts's Records, never here.

import { type Summary, archive, fold, foughtIn, heard as sessionHeard, shown, streamOff, streamOn } from "./summary";
import { DurableObject } from "cloudflare:workers";
import { aetherText, attachCode, channelForm, dinkReport, dinkSafe, oneLine, pyjson, relayOf } from "./text";
import { mendNotes } from "./mends";
import { type Clip, fileKey, json, newId, readUpload, serveFile, trim, ID, KEPT_MOST } from "./clips";
import { backupRead, backupStorage, dump, fromJson, restore as restoreStorage, toJson } from "./backup";
import { accountOf, movedStorage } from "./move";
import { CARD_WAIT, DISCORD_NONE, type CardWaiting, type DiscordHook, type DiscordSet, type DiscordWhy, cardWords, discordAsked, discordMessage, discordReason, discordShown, hookId, hooksOf, postedPut } from "./discord";
import { recapKey } from "./recap"; // (its recap, recap.ts, goes with a fight: 12/05/2026)
import { type Fight, type TimeEntry, FIGHT_ID, CARD_MOST, cardKey, cardsToDrop, cardType, BEST_SHOW_GONE, FIGHTS_AN_HOUR, MOMENTS_AN_HOUR, fightKey, fightNumbers, historyGone, historyPublic, historyPut, historyShown, keptAsked, listed, markBest, momentKey, outsideBests, newFightId, openedBy, readFight, readMoment, readTimesBody, setShown, shownAsked, timesRefused, trimFights, tripsTold } from "./fights";
import { nameFits, claimsFrom, judge, noteLook, noteSaid, readKills, readXp, reported, type Seen, WITNESS_LOOK, WITNESS_WAITS, type Xp } from "./witness";
import { USER_AGENT } from "./lookup";
import { type Activity, type Fields, GameState, gameActivity, gameFields, gameHere, gameStar, gameWhere, GAME_A_SECOND,
         GAME_MESSAGE, GAME_POSTS_A_MINUTE, gamePresence, type Here, HERE_EVERY_MS, type Presence, PRESENCE_FRESH_MS,
         SNAP_CLEARS, SNAP_FIELDS, type StarReport, type Where, WHERE_EVERY_MS } from "./game";
import { arrayEvents, snapshotEvents } from "./array";
import { ANIM, clogMerge, GEAR, KEEP_AN_HOUR, KEEP_MOST, keepShape, LAYOUT_AN_HOUR, LAYOUT_MOST, layoutShape, LIVE_MOST, MOTIONS_MOST, MOTION_NAME } from "./keep";
import { LOG_FRIENDS, LOG_NO_PAGE, LOG_NONE, LOG_UNPROVEN, logAnswer, replayAnswer } from "./log";
import { type Emote, EMOTE_BYTES, EMOTE_NAME, EMOTES_AN_HOUR, EMOTES_BYTES, EMOTES_MOST, emoteKey, emoteKind, EMOTE_TYPES } from "./emotes";
import { type Research, type Support, researchShape, researchShown, supportShape, supportShown } from "./support";
import { BADGES_V, type BadgeId, type BadgeRecord, type DrySince, type Facts, type HiKills, badgesShown, bump, clogFacts, dryFact, drySince, hadSet, markGot, progressFacts, raise, retireClues, retireSets, retireUnits, retireUnshared, skillFacts, yearPosted } from "./badges";
import { DROP_RATES } from "./drop-rates";
import { type Forecast, killsNow, makeForecast, outcome } from "./forecast";
import { type PlayState, daysOff, fromFight, neighbours, playWorld, readState, readTz, titlesOf, worn } from "./playstyle";
import { LINKS_NONE, LINK_MINUTES, type Links, codeOf, linked, linksOwn, linksPublic, mayClaim, mayGiveCode, mayLink, newCode, rechanneled, renamed, shownSet, triesLeft, unlinked } from "./link";

export interface Env {
  // the forecasts and intel (forecast.ts) are on only when "1" (ghillie 12/08/2026: "i don't think we should add titles or
  // intel yet (and therefore no forecast either yet)"); off, nothing opens, earns or shows
  FORECASTS?: string;
  CHANNEL: DurableObjectNamespace<Channel>;
  DIRECTORY: DurableObjectNamespace;
  AETHER: DurableObjectNamespace; // the aether (aether.ts, 11/07/2026): one room for every outstation and visitor
  RECORD?: DurableObjectNamespace; // your year (record.ts, 11/10/2026): each channel's encrypted record and public summary
  LOOKUPS?: DurableObjectNamespace; // the lookups (lookup.ts, lookups.ts, 11/10/2026): Wise Old Man, RuneProfile and the icons, kept and shared
  WOM_UPDATE_EVERY_SECONDS?: string; // (tests) how often each of the Array's players is updated on Wise Old Man (index.ts, womTick)
  AI?: import("./recap").RecapAi; // Workers AI (12/05/2026, recap.ts): an encounter's recap, on the Free plan's daily allowance
  WOM_API_KEY?: string; // Wise Old Man's API key (11/11/2026): a secret (`wrangler secret put WOM_API_KEY`), sent only to api.wiseoldman.net (lookup.ts)
  LOOKUP_UPSTREAM?: string; // (tests) the lookups' sources all fetched under this address instead of the real hosts (lookup.ts's want)
  WITNESS_WAIT_S?: string; // (tests) the wait before the hiscores are asked again after a logout, every time (witness.ts's WITNESS_WAITS)
  WITNESS_LOOK_S?: string; // (tests) the wait before a look while logged in (witness.ts's WITNESS_LOOK)
  NOTES_PAGE?: string; // (tests) the register sends and pages this many notes (11/17/2026)
  RECORD_CHUNKS?: string; // (tests) a channel's record chunks at most (record.ts's RECORD_CHUNKS: 2000)
  ADMIN_TOKEN?: string;
  CARD_TOKEN?: string; // (12/05/2026, discord.ts's "The picture") the picture-drawing workflow's key for /admin/fights/…/card
  CARD_DISPATCH?: string; // a GitHub token that may start that workflow in jhmcubed/outstation; unset: posts go at once, as before
  CARD_REPO?: string; // (tests) where the workflow is asked for ("jhmcubed/outstation"); CARD_API its address (tests)
  CARD_API?: string;
  CARD_WAIT_S?: string; // (tests) how long a post waits for its picture (CARD_WAIT)
  OPEN_CLAIM?: string; // "1": the first transmitter claims a channel, as relay.py does (local tests only)
  MAX_VIEWERS?: string; // a ceiling on any channel's viewers ("0" or unset: none beyond the channel's own cap)
  MIN_CLIENT?: string; // the oldest outstation client let in (its v=); older ones are told to update (4026)
  ASKS_AN_HOUR?: string; // (tests) requests for a portal from one address in an hour (index.ts's ASKS_AN_HOUR)
  REPORTS_AN_HOUR?: string; // (tests) anomaly reports from one address in an hour (index.ts's REPORTS_AN_HOUR)
  POLL_MIN_SECONDS?: string; // (tests: a poll that ends quickly)
  POLL_KEPT_SECONDS?: string;
  DB?: D1Database; // the hiscores and kill history in SQL (sql.ts, 12/05/2026): Cloudflare D1; unbound, none kept and its reads 503
  CLIPS?: R2Bucket; // the clips on players' Outside pages (clips.ts); unbound, the relay takes none
  CLIPS_MOST?: string; // a channel's clips at most (20)
  CLIPS_DAYS?: string; // and for how long (30 days)
  CLIPS_AN_HOUR?: string; // uploads a channel may make in an hour (30)
  FIGHTS?: string; // recorded fights on players' pages (fights.ts): "on", or off (every /fights route 404s)
  FIGHTS_PUBLIC?: string; // "1": a new fight is shown to anyone unless the player says otherwise; else kept to themselves
  FIGHTS_MOST?: string; // a page's fights at most (20)
  FIGHTS_DAYS?: string; // and for how long (30 days; 0: until taken down)
  FIGHTS_KEPT?: string; // a page's fights kept for good at most (12; never trimmed by the two above)
  PRESENCE_FRESH_SECONDS?: string; // (tests) how long the Hub's plugin counts as here after its last POST (game.ts's PRESENCE_FRESH_MS: 70 minutes)
  WHERE_FRESH_SECONDS?: string; // (tests) how long a "where" or an "activity" shows on GET /channels after it came (game.ts's WHERE_FRESH_MS: 240)
  ALMANAC_UPSTREAM?: string; // (tests) the almanac's sources all fetched under this address instead of the real hosts (almanac.ts's urls)
  TEST_FORGET?: string; // (tests) "1": POST /test/forget puts the Directory to sleep (index.ts), to see what its storage brings back;
                        // GET/POST /test/listed/<channel> shows what it stores of a row on the open list, and how often it's asked
  LISTING_CHECK_SECONDS?: string; // (tests) how old a live row on the open list may be before it's asked for again (listed.ts's LISTING_CHECK_MS: 300)
  HELD_SECONDS?: string; // (tests: "0") every public read of the Directory held this long instead of its own (held.ts's HOLD_MS)
  LIMIT_WRITES?: RateLimit; // what one address may change in a minute (limits.ts, 12/05/2026; wrangler.jsonc's "ratelimits")
  LIMIT_READS?: RateLimit; // and read, of what reaches a Durable Object
  LIMITS?: string; // (tests: "off") both limits off (limits.ts)
  BACKUP_DAYS?: string; // how many days of backups are kept (backup.ts: 14)
}

const DISCORD_TESTS = 5, DISCORD_TEST_WINDOW = 10 * 60_000; // the owner's test messages to their webhook (12/05/2026)
const MAX_MESSAGE = 512 * 1024; // a frame is 10-70 KB; anything bigger is thrown away
const VIEWER_TEXT = 2048; // anything longer from a viewer is thrown away unread
const CHAT_KEPT = 50;
const CHAT_SENT = 50;
const HI_KILLS_GAP = 30 * 60_000; // bone dry's hiscores kills: read at a logout at most this often (12/16/2026)
const CHAT_PAGE = 50;
// the register (11/17/2026, Jace: "build it and call it the register"; then "yes, separate them": the page's guestbook,
// its notes kept apart from the chat's lines): NOTES_KEPT kept; someone just come gets the last NOTES_SENT, older ones
// as asked (GET /register/<channel>?before=<id>, NOTES_PAGE at a time; the tests' NOTES_PAGE sets both); NOTE_BURST a
// socket's notes in NOTE_WINDOW at most
const NOTES_KEPT = 500, NOTES_SENT = 50, NOTES_PAGE = 50, NOTE_BURST = 3, NOTE_WINDOW = 60_000;
// (a note signed as a page, 11/22/2026: the key given with it at most this long; the page's own say 8 to 400)
const NOTE_KEY_MAX = 400;
// (an unsigned note's name found no page's, 11/22/2026: not asked again for this long, for that socket and that name)
const NOTE_FREE_MS = 5 * 60_000;
// (the name a socket has with no name of its own, or with the page's own: never a page's, whatever's handed out)
const NOBODY = "visitor";
const SAY_MAX = 300, SAY_BURST = 20, SAY_WINDOW = 10_000;
const NAME_MAX = 20;
const TITLE_MAX = 100; // the broadcast's title (11/06/2026, Jace: "the option to title broadcast")
const PING_EVERY = 500;
const POLL_OPTIONS = [2, 6], POLL_SECONDS = [10, 900];
const POLL_KEPT = 90_000;
const SOUND_HOLD = 500; // the capture's hold-back: a pause takes the last moment's sound back too
const REPORTS_KEPT = 8;
const THUMB_FRESH = 3000; // a small frame this recent, and lookers get those instead of the full ones
const LOOK_EVERY = 500; // a looker (the listening post's receiver) gets a frame at most this often
const SIGNAL_EVERY = 80; // a viewer's ✼: as often as a hand can press, a dozen a second at most (the flood guard)
const GUESS_MIN_VALUE = 1_000_000; // a drop from the guessed boss this big ends a guess round by itself
const GUESS_KEPT = 120_000; // a decided round's result stays this long
const WRONG_KEYS = 10; // wrong keys from one address in a minute, then refused for a minute
// tending the page's chat from the page itself (11/16/2026, Jace: "There is currently no way for someone who doesn't
// have the outstation to remove comments from people off of their profile"): a token the plugin makes and hands the
// relay with its key (POST /tend/<channel>?key=), good for TEND_MS, TENDS_MOST at once (the oldest goes); the page opens
// /desk/<channel>?tend=<token>, a socket that hears only the chat and the bans and may only take lines back, block and ban
const TEND_MS = 12 * 3_600_000, TENDS_MOST = 4, TEND_TOKEN = /^[A-Za-z0-9_-]{43}$/;
// editing the page from the page (11/21/2026, update 6; Jace: "Build it, they should be a part of update 6"): the plugin's
// "Edit my page" hands the relay a token with the page's key (POST /edit/<channel>?key= {"token"}), good for EDIT_MS,
// EDITS_MOST at once (the oldest goes); the page, opened with it in #edit=, may arrange itself and set its theme song
// (the keep's "layout") and nothing else: not the chat, not the fights, not the key's other writes
const EDIT_MS = 2 * 3_600_000, EDITS_MOST = 4;
// messages between portals (11/06/2026, Jace: "allow for messaging friends directly"): to a channel's desk, or held
// for it till its portal next opens (relay.py's DMS_KEPT, DMS_DAYS, DMS_A_MINUTE)
const DMS_KEPT = 20, DMS_DAYS = 7, DMS_A_MINUTE = 20;
interface Dm { from: string; name: string; text: string; at: number }
// invites (11/07/2026, Jace: "each of my friends being able to pass out a few keys so that way the platform propagates
// easier", "people earning more invites through streaming"): an outstation hands out channels of its own, this many to
// begin with and one more every INVITE_EVERY_S on air; INVITES_AN_HOUR posts an hour at most (relay.py's, the same)
export const INVITES_START = 3, INVITE_EVERY_S = 36_000, INVITES_AN_HOUR = 5;
// a channel claimed by the Outside plugin itself (11/15/2026, docs/protocol.md "Claiming a name"): at most this many a
// day from one address, and this many a day in all, so names can't be taken in bulk
export const CLAIMS_AN_ADDRESS = 3, CLAIMS_A_DAY = 200;
// taking a name back (11/15/2026): challengers at once on one name, and how long one's kept
export const CHALLENGERS = 5, CHALLENGE_DAYS = 7;
// a channel asked for or invited: a player's name as the page has it (lower case, no spaces)
// (a player's name as a channel has it: witness.ts's channelForm, "_" for the game's spaces since 11/16/2026, never two
// together nor at either end)
export const PLAYER = /^(?=.{1,12}$)[a-z0-9]+(?:_[a-z0-9]+)*$/;

/** An outstation's invites, from its time on air in all (seconds) and the names it's invited (relay.py's
 *  invite_numbers, the same). hours: one decimal, rounded down, so it never says 10.0 before the invite at 10. */
export function inviteNumbers(seconds: number, used: string[]) {
  const s = Math.max(0, Math.floor(seconds)), earned = INVITES_START + Math.floor(s / INVITE_EVERY_S);
  return { left: Math.max(0, earned - used.length), earned, used, hours: Math.floor(s / 360) / 10,
           next_in_s: INVITE_EVERY_S - (s % INVITE_EVERY_S) };
}
const OPEN = 1; // WebSocket.OPEN
// Flow control: a viewer says {"got": <binary bytes received so far>} about once a second, and past this much
// sent and not yet acknowledged it's sent no more frames or sound until it catches up. (Cloudflare's server side
// shows no send buffer to read, and a viewer that stops reading would otherwise pile up in the object's memory.)
const WINDOW = 4 * 1024 * 1024;
// A looker never says {"got"} (the page's lookers and the client's don't), so it's taken to have read this much a
// second (11/07/2026: with nothing ever acknowledged, a looker's frames stopped for good after its first 4 MB, about a
// quarter of an hour of small frames). Small frames come far slower than this, so they never wait; one that's stopped
// reading piles up no faster than its frames come (LOOK_EVERY).
const LOOK_READS = 128 * 1024;
// this channel's row in the open portals' list (GET /channels), told to the Directory this long after it changes, so a
// few changes at once (a desk's settings, viewers arriving together) are told once
const LISTING_WAIT = 50;
// the acknowledged rate (tellUpload's "acked") over this long: pages acknowledge every 1-3 s since 11/07/2026
const ACKED_OVER = 5000;
// the game state (11/07/2026) into storage at most this often while the plugin's messages come (one a message would be
// up to 18,000 rows written an hour), and as its socket closes
const GAME_SAVE = 60_000;

type Role = "transmit" | "watch" | "desk" | "sound" | "look" | "game" | "prove" | "tend" | "refused";

// a party's proof (witness.ts): the session's start, the claims made at logout, when they're next asked and how often
// they have been; a challenger's own name and skills as its plugin last said them
interface Wit {
  name?: string; seen?: Record<string, Seen>; look?: number; // (this session: each skill as last said, the next look)
  claims?: Xp; next?: number; tries?: number; // (after a logout: what's claimed, the next ask, how many so far)
  said?: { name?: unknown; skills?: unknown }; // (a challenger's own name and skills)
  last?: string; // (what the proof last did, in words, for the plugin's side tab)
}

interface Flow { sent: number; got: number; at: number }

/** A channel's row in the open portals' list (GET /channels): only what's listed (no code, handed out) carries more. */
export interface Listing {
  channel: string; set: boolean; code: boolean; at: number;
  live?: boolean; open?: boolean; static?: boolean; viewers?: number; title?: string; doing?: { boss: string; kc: number } | null;
  game?: boolean; // (the Outside plugin's connected, 11/07/2026)
  pending?: boolean; // (an invite nobody's taken up yet, 11/08/2026: not listed, only counted under its inviter)
  where?: Where; whereAt?: number; // (following, 11/08/2026: only while live, and when it came; the Directory says if it's fresh)
  activity?: Activity; activityAt?: number; // (what they're doing, 11/08/2026: the same)
  // (what they're doing as Discord shows it, and when it last came; when the Hub's plugin last posted, 11/16/2026: the
  // Directory says if it's fresh, PRESENCE_FRESH_MS)
  presence?: Presence; presenceAt?: number; seenAt?: number;
  name?: string; // (the name as the game shows it, from the plugin, 11/16/2026: "Oran Berries" for oranberries; shownName)
}

interface Att {
  role: Role;
  tendUntil?: number; // a tending socket's token runs out then (ms)
  who?: number; // a viewer's number in the chat
  seq?: number; // when it came, for the order of the waiting line
  seated?: boolean;
  code?: string;
  device?: string;
  name?: string;
  says?: number[];
  notes?: number[]; // (when its last notes went, 11/17/2026)
  // (a watching socket's address, 11/22/2026: only to have a page's key checked under it when a note's signed as that
  // page, so its wrong keys count against this address as any socket's would; never sent, gone with the socket)
  ip?: string;
  signer?: { kh: string; page: string }; // (the page a note was last signed as, and its name's and key's hash: once a socket)
  free?: { form: string; at: number }; // (the name its last unsigned note went under, found no page's then: NOTE_FREE_MS)
  lastPing?: number;
  host?: string; // a desk's name in the chat
  talk?: boolean; // a desk that said &talk=1: the Outside plugin's chat in the game (11/16/2026)
  lastSignal?: number;
  lookFrames?: boolean; // a looker asking for frames
  lookAt?: number;
  prover?: string; // a challenger's plugin (11/15/2026): its key's hash
}

interface Guess {
  id: number;
  boss: string;
  what: string;
  open: boolean;
  guesses: Record<string, { kc: number; name: string }>;
  result?: { kc: number | null; item: string; winners: string[]; off: number | null; at: number };
}

interface Poll {
  id: number;
  question: string;
  options: string[];
  votes: Record<string, number>;
  ends: number; // epoch ms
  open: boolean;
  closed?: number;
}

interface Meta {
  keyHash: string | null;
  // (12/06/2026, playstyle.ts) the owner's time zone, minutes ahead of UTC, as their own browser said it while they
  // arranged their page: for the small hours' badge only; never shown or sent anywhere
  tz?: number;
  // (12/06/2026, forecast.ts) this page's open forecast, settled here alone (only this object knows its kills and log),
  // and whether its owner asked not to be forecast
  forecast?: Forecast;
  forecastOff?: boolean;
  // claimed by the Outside plugin from the Plugin Hub (11/15/2026, docs/protocol.md "Claiming a name"), nobody vouching
  // for it: the page marks the name unproven (GET /proof). A keeper's or an invite's key clears it. `account`: a hash
  // of the account hash the plugin sent with the claim, for the proof to come (never shown, never sent back).
  unproven?: boolean;
  account?: string;
  // proven from the game itself (11/15/2026, witness.ts): when, and the account hash's hash it was proven with
  proven?: { at: number; account?: string };
  // those taking the name back (11/15/2026, docs/protocol.md "Taking a name back"): each a key of its own, opening only
  // a proving socket, and kept CHALLENGE_DAYS at most, CHALLENGERS at once (the oldest goes)
  challengers?: { keyHash: string; at: number; account?: string }[];
  // tending tokens (11/16/2026): each one's SHA-256 and when it runs out
  tends?: { hash: string; until: number }[];
  // editing tokens (11/21/2026): each one's SHA-256 and when it runs out; they may write the page's layout and nothing else
  edits?: { hash: string; until: number }[];
  code: string;
  cap: number; // the channel's own cap on viewers (the desk's {"cap"}): 0 none
  chatId: number;
  noteId?: number; // (the register's, 11/17/2026)
  pollId: number;
  nextWho: number;
  seq: number;
  hostNames: string[];
  blocked: string[]; // "w:<who>" and "d:<device>"
  soundInfo: string | null;
  state: string; // the capture's last {"state"}: sound passes only while "open"
  bans?: { who: number; name: string; tags: string[] }[]; // banned from the desk: blocked, their lines taken back
  pingsOff?: boolean; // the desk's {"pings": false}: viewers' pings go nowhere
  chatOff?: boolean; // the desk's {"chat_on": false}: viewers' lines go nowhere (the host's still go out)
  title?: string; // the desk's {"title"}: the broadcast's title, in every status line
  client?: string; // the version the last transmitter said (v=), for the keeper's list ("" none said)
  liveSince?: number; // when this stretch on air began (ms), while it lasts
  liveSeen?: number; // the last moment it was seen on air (saved about once a minute), for a stretch that ended unseen
  liveMs?: Record<string, number>; // time on air by month ("2026-11"), the last few months, for the keeper's bill
  liveAll?: number; // time on air in all, in seconds, the stretch going on now not included (11/07/2026: invites)
  invited?: string[]; // the channels this one has invited, in order (11/07/2026)
  summary?: Summary | null; // this session's summary (summary.ts): the readings the same for everyone, and the recap after
  guessId?: number;
  guessMin?: number; // the desk's {"guess_min_value"}
  kc?: Record<string, [string, number]>; // boss (lower case) -> (its name, the kill count Dink last told of)
  // an invite not taken up yet (11/08/2026): handed out by another outstation's invite, and its key never used since.
  // Until it is, the open outstations' list leaves it out and only counts it under its inviter ("pending"): the
  // inviter typed the name, and the friend hasn't agreed to anything. The first right key, from anything (a socket,
  // Dink, clips, invites), takes it up. A new key from the keeper leaves it as it was; taking it back forgets it.
  pending?: boolean;
  // the supporter mark (12/03/2026; support.ts): thanks set by the keeper, shown on the page, unlocking nothing
  supporter?: Support;
  // the field researcher's mark (12/03/2026; support.ts): thanks for helping build Outside, set by the keeper
  researcher?: Research;
  // the founder's number once the Directory's said it (12/03/2026; support.ts "Founders"): {no, since}; no 0 once the
  // hundred are full without it (asked again until then: a page that's new may not be on the list the first time)
  founder?: { no: number; since: string | null };
}

export class Channel extends DurableObject<Env> {
  name = "";
  meta!: Meta;
  chat: [number, string][] = [];
  // the register's notes: id, its line, and the device it came from (never sent: what a ban holds on to)
  notes: [number, string, string][] = [];
  poll: Poll | null = null;
  guess: Guess | null = null;
  reports: string[] = [];
  // the sessions before this one, newest first (summary.ts's archive; 12/04/2026), kept as "sessions"
  sessions: Summary[] = [];
  lastData: string | null = null;
  lastFrame: ArrayBuffer | null = null;
  lastThumb: ArrayBuffer | null = null; // the newest small frame (4 bytes, "TH", a small JPEG): for lookers only
  thumbAt = 0;
  soundHeld: [number, ArrayBuffer][] = [];
  soundTimer: ReturnType<typeof setTimeout> | null = null;
  uploadTimer: ReturnType<typeof setInterval> | null = null;
  out = 0; // bytes sent to viewers (frames, sound, lines), for the desk's upload line
  acked = 0; // bytes viewers say they've had ({"got"}): proof the site is getting it
  // what viewers' pages said they'd had, a sample a second for the last 6 s (11/07/2026: the page acknowledges every
  // 1-3 s now, so a second at a time read 0 between acks; the rate is taken over the last 5 s or so)
  ackedSeen: [number, number][] = [[0, Date.now()]];
  outSeen: [number, number] = [0, Date.now()];
  wrong = new Map<string, number[]>();
  flow = new WeakMap<WebSocket, Flow>();
  // Who's here, kept between messages (11/07/2026): every frame, every status line and every sound release had asked
  // for the sockets again and read each one's attachment again, and a status line to each viewer in line did it once
  // more for each (150 viewers coming and going past a cap of 10 took 27 ms of CPU each, over the free plan's 10 ms).
  // Worked out again only when someone comes, goes or takes a seat (moved()); a sleep starts them empty.
  atts = new WeakMap<WebSocket, Att>();
  here = new Map<Role, WebSocket[]>();
  seatedNow: WebSocket[] | null = null;
  waitingNow: WebSocket[] | null = null;
  listingRow = ""; // the row last told to the Directory (tellListing)
  listingTimer: ReturnType<typeof setTimeout> | null = null;
  directory: DurableObjectStub | null = null; // (one stub, so what's told arrives in the order it was told)
  // the game (11/07/2026): what the Outside plugin last sent (kept through a sleep: saveGame), and when each game
  // socket's last messages were read (GAME_A_SECOND; in memory: a sleep forgets, which only loosens it)
  game = new GameState();
  gameReads = new WeakMap<WebSocket, number[]>();
  gameTimer: ReturnType<typeof setTimeout> | null = null;
  gameSavedAt = 0;
  gameDirty = false;
  // following (11/08/2026; game.ts, gameWhere): the square the plugin last said, when it came, and when the last one was
  // taken (for WHERE_EVERY_MS). In memory only, never saved: a sleep forgets it, and the plugin says it again.
  where: Where | null = null;
  whereAt = 0;
  whereTook = 0;
  // the exact path (11/10/2026; game.ts, gameHere): never kept, only when the last one was taken (for HERE_EVERY_MS) and
  // whether one's out to the desks (so a drop can say null)
  hereTook = 0;
  hereOut = false;
  // what they're doing (11/08/2026; game.ts, gameActivity): kept, taken and dropped exactly as "where" is
  activity: Activity | null = null;
  activityAt = 0;
  activityTook = 0;
  // the snapshot's plugin (11/16/2026; game.ts, gamePresence; docs/protocol.md "The snapshot"): what they're doing as
  // Discord shows it and when it last came, when the plugin last posted (0 once it's logged out), and each post's time
  // in the last minute (GAME_POSTS_A_MINUTE; in memory: a sleep forgets, which only loosens it). Saved ("presence"), as
  // a channel the plugin only posts to sleeps between its posts.
  presence: Presence | null = null;
  presenceAt = 0;
  seenAt = 0;
  posts: number[] = [];

  // proving the name (11/15/2026; witness.ts): the session's start on the hiscores, and the claims made at logout with
  // when they're next asked and how often they have been
  wit: Wit = {};
  cwit: Record<string, Wit> = {}; // (each challenger's, by its key's hash)

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const got = await ctx.storage.get(["name", "meta", "chat", "notes", "poll", "reports", "sessions", "guess", "game", "witness", "cwit", "presence", "links", "movedTo"]);
      this.links = (got.get("links") as Links) || LINKS_NONE;
      this.movedTo = (got.get("movedTo") as { to: string } | undefined)?.to || "";
      const pr = got.get("presence") as { presence: Presence | null; at: number; seen: number } | undefined;
      if (pr) { this.presence = pr.presence; this.presenceAt = pr.at || 0; this.seenAt = pr.seen || 0; }
      this.wit = (got.get("witness") as Wit) || {};
      this.cwit = (got.get("cwit") as Record<string, Wit>) || {};
      this.guess = (got.get("guess") as Guess) || null;
      this.name = (got.get("name") as string) || "";
      this.meta = (got.get("meta") as Meta) || {
        keyHash: null, code: "", cap: 0, chatId: 0, pollId: 0, nextWho: 0, seq: 0,
        hostNames: [], blocked: [], soundInfo: null, state: "open",
      };
      // settling's, gone (11/10/2026): its home, when that changed, and its code, never read again; written out of
      // storage with the meta's next save
      const old = this.meta as Meta & { home?: unknown; homeAt?: unknown; settle?: unknown };
      delete old.home;
      delete old.homeAt;
      delete old.settle;
      this.chat = (got.get("chat") as [number, string][]) || [];
      this.notes = (got.get("notes") as [number, string, string][]) || [];
      // (a note put right by the keeper, once: mends.ts)
      if (mendNotes(this.name, this.notes)) this.ctx.storage.put("notes", this.notes);
      // (the chat kept 500 lines for the register's few hours: back to its own 50)
      if (this.chat.length > CHAT_KEPT) this.chat = this.chat.slice(-CHAT_KEPT);
      this.poll = (got.get("poll") as Poll) || null;
      this.reports = (got.get("reports") as string[]) || [];
      this.sessions = (got.get("sessions") as Summary[]) || [];
      this.game = new GameState(got.get("game") as { kept: Fields; at: number; snap?: number } | undefined);
    });
  }

  // storage

  saveMeta() { this.ctx.storage.put("meta", this.meta); }
  /** (update 11, link.ts) the alts linked to this page, or its main */
  links: Links = LINKS_NONE;
  /** (move.ts) the name this page moved to, while nobody's claimed the old one again ("" none) */
  movedTo = "";
  linkTries: number[] = []; // (wrong codes lately: in memory, as discordTests)
  saveLinks() { this.links.main || this.links.alts.length ? this.ctx.storage.put("links", this.links) : this.ctx.storage.delete("links"); }
  saveChat() { this.ctx.storage.put("chat", this.chat); }
  saveNotes() { this.ctx.storage.put("notes", this.notes); }
  notesPage(): number { const n = parseInt(this.env.NOTES_PAGE || "", 10); return n > 0 ? n : NOTES_PAGE; }
  notesSent(): number { const n = parseInt(this.env.NOTES_PAGE || "", 10); return n > 0 ? n : NOTES_SENT; }
  savePoll() { this.poll ? this.ctx.storage.put("poll", this.poll) : this.ctx.storage.delete("poll"); }
  saveGuess() { this.guess ? this.ctx.storage.put("guess", this.guess) : this.ctx.storage.delete("guess"); }

  // who's here

  // (the lists handed out are kept: never changed in place, only dropped by moved())
  sockets(role: Role): WebSocket[] {
    let got = this.here.get(role);
    if (!got) this.here.set(role, (got = this.ctx.getWebSockets(role).filter((ws) => ws.readyState === OPEN)));
    return got;
  }
  /** Someone came, went or took a seat: who's here is worked out again when next asked. */
  moved() {
    this.here.clear();
    this.seatedNow = this.waitingNow = null;
  }
  att(ws: WebSocket): Att {
    let a = this.atts.get(ws);
    if (!a) this.atts.set(ws, (a = ws.deserializeAttachment() as Att));
    return a;
  }
  /** A socket's attachment written (what must outlive a sleep), and kept in memory as it is. */
  keep(ws: WebSocket, a: Att) {
    ws.serializeAttachment(a);
    this.atts.set(ws, a);
  }
  seated(): WebSocket[] {
    return (this.seatedNow ??= this.sockets("watch").filter((ws) => this.att(ws).seated));
  }
  waiting(): WebSocket[] {
    return (this.waitingNow ??= this.sockets("watch").filter((ws) => !this.att(ws).seated)
      .sort((a, b) => (this.att(a).seq || 0) - (this.att(b).seq || 0)));
  }
  live(): boolean { return this.sockets("transmit").length > 0; }
  /** Lookers asking for frames (the status line's "lookers"). */
  lookers(): number { return this.sockets("look").filter((ws) => this.att(ws).lookFrames).length; }
  cap(): number {
    const ceiling = parseInt(this.env.MAX_VIEWERS || "0") || 0, own = this.meta.cap || 0;
    return ceiling && own ? Math.min(ceiling, own) : ceiling || own;
  }

  send(ws: WebSocket, msg: string | ArrayBuffer): boolean {
    try {
      ws.send(msg);
      return true;
    } catch {
      return false;
    }
  }
  flowOf(ws: WebSocket): Flow {
    let f = this.flow.get(ws);
    if (!f) this.flow.set(ws, (f = { sent: 0, got: 0, at: Date.now() }));
    return f;
  }

  // frames and sound: only as fast as the viewer takes them (WINDOW); a looker, as fast as it's taken to read (LOOK_READS)
  sendBinary(ws: WebSocket, msg: ArrayBuffer, looker = false): boolean {
    const f = this.flowOf(ws);
    if (looker) {
      const now = Date.now();
      f.got = Math.min(f.sent, f.got + ((now - f.at) * LOOK_READS) / 1000);
      f.at = now;
    }
    if (f.sent - f.got > WINDOW) return false;
    if (!this.send(ws, msg)) return false;
    f.sent += msg.byteLength;
    return true;
  }

  close(ws: WebSocket, code: number, reason: string) {
    try { ws.close(code, reason); } catch { /* gone already */ }
    this.moved();
  }

  status(place = 0, you?: number): string {
    const live = this.live();
    const st: Record<string, unknown> = {
      channel: this.name, live, viewers: this.seated().length, max: this.cap(),
      waiting: this.waiting().length, open: live && this.meta.state === "open",
      static: live && this.meta.state === "static",
      set: this.meta.keyHash !== null, // (the channel was handed out: Outside says "no portal here yet" when it wasn't)
      pings: !this.meta.pingsOff,
      chat: !this.meta.chatOff,
      title: this.meta.title || "",
      game: this.sockets("game").length > 0, // (the Outside plugin's connected, 11/07/2026)
      // (a desk that said &talk=1 is open, the Outside plugin's chat in the game: the page's chat shows while the
      // channel's dark, 11/16/2026)
      talk: this.sockets("desk").some((d) => !!this.att(d).talk),
      // (lookers asking for frames (11/10/2026): with viewers, what the transmitter needs to know of who's watching, so
      // with neither it sends a frame now and then and no sound, and with no lookers no small frames: docs/protocol.md
      // "Who's watching")
      lookers: this.lookers(),
    };
    if (place) { st.seat = false; st.place = place; }
    if (you !== undefined) st.you = you;
    return pyjson({ relay: st });
  }

  tellViewers() {
    const line = this.status();
    for (const ws of [...this.seated(), ...this.sockets("desk"), ...this.sockets("look"), ...this.sockets("transmit")]) this.send(ws, line);
    // those in line: the same line with their place and number on the end (status(place, you), put together from it
    // rather than written out again for each)
    const head = line.slice(0, -2);
    this.waiting().forEach((ws, i) => {
      const who = this.att(ws).who;
      this.send(ws, head + ', "seat": false, "place": ' + (i + 1) + (who !== undefined ? ', "you": ' + pyjson(who) : "") + "}}");
    });
    this.tellWatching();
    this.tellListing();
  }

  /** This channel's row in the open portals' list (GET /channels): the same as it was read from /_status before. */
  listing(): Listing {
    const set = this.meta.keyHash !== null, code = !!this.meta.code, at = Date.now();
    if (set && this.meta.pending) return { channel: this.name, set, code, at, pending: true }; // (only counted: its inviter's)
    if (!set || code) return { channel: this.name, set, code, at }; // (not listed: nothing more to tell)
    const live = this.live(), game = this.sockets("game").length > 0;
    // (the plugin first, 11/15/2026: where they are and what they're doing go on the list while the plugin's connected
    // too, not only while the outstation transmits; the plugin's own switches and safeguards still decide what comes)
    const shown = live || game;
    return { channel: this.name, set, code, at, live, open: live && this.meta.state === "open",
             static: live && this.meta.state === "static", viewers: this.seated().length, title: this.meta.title || "",
             doing: this.doing(), game,
             ...(shown && this.where ? { where: this.where, whereAt: this.whereAt } : {}),
             ...(shown && this.activity ? { activity: this.activity, activityAt: this.activityAt } : {}),
             ...(this.seenAt ? { seenAt: this.seenAt } : {}),
             ...(this.presence && (shown || this.seenAt) ? { presence: this.presence, presenceAt: this.presenceAt } : {}),
             ...(this.shownName() ? { name: this.shownName() as string } : {}) };
  }

  /** The player's name as the game shows it (11/16/2026, Jace: "make it show his name everywhere as his in-game name
   *  'Oran Berries', they shouldn't be mismatched"): the last the plugin said, its no-break spaces as spaces, only when it
   *  comes down to this channel (channelForm) and is a name the game allows; else null, and pages show the channel. */
  shownName(): string | null {
    const n = this.game.kept.name;
    if (typeof n !== "string") return null;
    const s = n.replace(/[\s\u00a0]+/g, " ").trim();
    return /^[A-Za-z0-9 _-]{1,12}$/.test(s) && nameFits(s, this.name) ? s : null;
  }

  /** The row told to the Directory when it's changed (11/07/2026): GET /channels had asked every channel handed out for
   *  its status, waking each, every time it was read (the outstations page every 20 s while open, each friend's
   *  client every minute); now it's answered from what each channel last told. */
  tellListing() {
    if (this.listingTimer || !this.name) return;
    this.listingTimer = setTimeout(() => {
      this.listingTimer = null;
      const row = this.listing(), line = JSON.stringify({ ...row, at: 0 });
      if (line === this.listingRow) return;
      this.listingRow = line;
      this.ctx.waitUntil(this.tellDirectory("/listed", JSON.stringify(row))
        .then((r) => { if (!r.ok) this.listingRow = ""; }, () => { this.listingRow = ""; })); // (told again at the next change)
    }, LISTING_WAIT);
  }

  /** The Directory's stub, kept so what's told arrives in the order it was told. */
  dir(): DurableObjectStub {
    return (this.directory ??= this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName("directory")));
  }

  /** Something told to the Directory (a PUT: a listing row, a report's events, a star). A stub whose request fails is
   *  broken for good once the Directory's been reset (11/10/2026: seen under `wrangler dev`; a deploy, or Cloudflare
   *  moving the object, resets it), and a live channel never sleeps, so every telling after it failed too while it stayed
   *  on air. The stub's dropped and the telling sent once more on a new one; it rejects only if that fails too. */
  async tellDirectory(path: string, body: string): Promise<Response> {
    try {
      return await this.dir().fetch("https://dir" + path, { method: "PUT", body });
    } catch {
      this.directory = null;
    }
    try {
      return await this.dir().fetch("https://dir" + path, { method: "PUT", body });
    } catch (e) {
      this.directory = null;
      throw e;
    }
  }

  /** A field report's events (array.ts) told to the Directory, for the Array's feed (11/08/2026): only while this
   *  channel's live or its plugin's connected (11/15/2026, the plugin first) and listed (handed out, no watch code: on
   *  GET /channels), so a coded outstation's reports, and a dark one's with no plugin, never show. The Directory keeps
   *  them, with their ids, and drops what's past a channel's ARRAY_A_MINUTE. */
  tellArray(report: unknown) {
    // (11/16/2026: or the Hub's plugin's heard from, its posts: so Dink posting to the page puts its reports on the
    // Array, as a connected plugin's do; a dark outstation with no plugin, still never)
    if (!this.name || (!this.live() && !this.heard()) || this.meta.keyHash === null || this.meta.code) return;
    const events = arrayEvents(report);
    if (!events.length) return;
    this.ctx.waitUntil(this.tellDirectory("/array", JSON.stringify({ channel: this.name, events }))
      .then(() => undefined, () => undefined)); // (one lost is one less "+1")
  }

  /** A snapshot's events (snapshotEvents) told to the Directory as a field report's are, while the plugin's heard from
   *  (the Hub's plugin keeps no socket: its posts) or it's live, and listed (11/16/2026). */
  tellEvents(events: ReturnType<typeof snapshotEvents>) {
    if (!events.length || !this.name || (!this.live() && !this.heard()) || this.meta.keyHash === null || this.meta.code) return;
    this.ctx.waitUntil(this.tellDirectory("/array", JSON.stringify({ channel: this.name, events }))
      .then(() => undefined, () => undefined)); // (one lost is one less "+1")
  }

  /** Who's watching, for the desk (11/05/2026, Jace: "add viewer list"): each viewer's number, the name it gave in
   *  the chat ("visitor" until it gives one), and whether it's in line. Never a device or address. */
  viewerList(): string {
    // (written out here, the same as pyjson writes it, 11/07/2026: it goes to the desk each time anyone comes, goes or
    // says hello, and the whole list through pyjson was most of what a viewer's coming cost with a long line)
    const one = (ws: WebSocket, waiting: boolean) => {
      const a = this.att(ws);
      return '{"who": ' + pyjson(a.who || 0) + ', "name": ' + pyjson(a.name || "visitor") + ', "waiting": ' + waiting + "}";
    };
    const seated = [...this.seated()].sort((x, y) => (this.att(x).who || 0) - (this.att(y).who || 0));
    return '{"viewers": [' + [...seated.map((ws) => one(ws, false)), ...this.waiting().map((ws) => one(ws, true))].join(", ") + "]}";
  }

  tellWatching() {
    const desks = this.sockets("desk");
    if (!desks.length) return;
    const line = this.viewerList();
    for (const d of desks) this.send(d, line);
  }

  broadcast(line: string) {
    for (const ws of [...this.sockets("watch"), ...this.sockets("desk"), ...this.sockets("tend")]) this.send(ws, line);
  }

  seat(ws: WebSocket) {
    const a = this.att(ws);
    a.seated = true;
    this.keep(ws, a);
    this.seatedNow = this.waitingNow = null;
    this.send(ws, this.status(0, a.who));
    if (this.lastData) this.send(ws, this.lastData);
    if (this.lastFrame && this.live()) this.sendBinary(ws, this.lastFrame); // (off air, no old frame)
    for (const r of this.reports) this.send(ws, r);
    if (this.meta.summary || this.sessions.length) this.send(ws, this.summaryLine(true));
    const game = this.game.wholeLine();
    if (game) this.send(ws, game);
    this.lateJoiner(ws, "watch");
  }

  seatWaiting(): boolean {
    const cap = this.cap();
    let moved = false, n = this.seated().length;
    for (const ws of this.waiting()) {
      if (cap && n >= cap) break;
      this.seat(ws);
      n++;
      moved = true;
    }
    return moved;
  }

  lateJoiner(ws: WebSocket, role: Role) {
    for (const [, line] of this.chat.slice(-CHAT_SENT)) this.send(ws, line);
    for (const [, line] of this.notes.slice(-this.notesSent())) this.send(ws, line);
    if (this.poll) this.send(ws, this.pollLine());
    if (this.guess) this.send(ws, this.guessLine());
    if (this.meta.soundInfo && role !== "desk") this.send(ws, this.meta.soundInfo);
  }

  // keys

  async hash(key: string): Promise<string> {
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // "ok", or why not (a close code and its reason)
  async checkKey(key: string, ip: string): Promise<[number, string] | null> {
    const now = Date.now(), tries = (this.wrong.get(ip) || []).filter((t) => now - t < 60_000);
    if (tries.length >= WRONG_KEYS) return [4029, "too many wrong keys: try again in a minute"];
    if (key.length < 8) return [4001, "a transmit key needs at least 8 characters"];
    const h = await this.hash(key);
    if (this.meta.keyHash === null) {
      if (this.env.OPEN_CLAIM === "1") {
        this.meta.keyHash = h;
        this.saveMeta();
        return null;
      }
      tries.push(now);
      this.wrong.set(ip, tries);
      return [4003, "no such channel: ask for an attach code"];
    }
    if (this.meta.keyHash !== h) {
      tries.push(now);
      this.wrong.set(ip, tries);
      return [4003, "wrong key for this channel"];
    }
    if (this.meta.pending) {
      // (an invite taken up: the friend has the key. On the open outstations' list from now on, no longer counted)
      delete this.meta.pending;
      this.saveMeta();
      this.tellListing();
    }
    return null;
  }

  // the door

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const name = request.headers.get("x-channel") || "";
    if (name && this.name !== name) {
      this.name = name;
      this.ctx.storage.put("name", name);
      if (!this.meta.hostNames.includes(name.toLowerCase())) {
        this.meta.hostNames.push(name.toLowerCase());
        this.saveMeta();
      }
    }
    const ip = request.headers.get("cf-connecting-ip") || "";
    const q = url.searchParams;
    let [, role] = url.pathname.split("/");
    if (role === "watch" && q.get("look") === "1") role = "look";
    if (role === "desk" && q.has("tend")) role = "tend";
    if (role === "_tend") return this.tendToken(request, q, ip);
    // (a profile's one read, 12/06/2026: index.ts's pageRead; each address run through this fetch as it would have come)
    if (role === "_page" && request.method === "POST") return this.pageRead(name, ip, await request.json().catch(() => []));
    if (role === "_edit") return this.editToken(request, q, ip);

    if (role === "_mint") return this.mint(q.get("new") === "1", q.get("claim") === "1", request.headers.get("x-account") || "");
    if (role === "_challenge") return this.challenge(request.headers.get("x-account") || "");
    if (role === "_proof") {
      // (who stands behind the name: "unproven", claimed by the plugin alone; "vouched", a keeper's or an invite's key;
      // "proven" from the game itself; and to a challenger's own key, "challenging")
      if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
      const k = q.get("key");
      // (to the page's own key, 11/17/2026: how many visitors' lines the register has after `seen`, the newest's id, for
      // the plugin's side tab, "3 new notes in your register")
      if (k && !this.meta.unproven && (await this.hash(k)) === this.meta.keyHash) {
        return json({ proof: this.meta.proven ? "proven" : "vouched", notes: this.notesSince(q.get("seen")), ...this.supportField(), ...(await this.founderField()), ...(await this.badgesField(true)) });
      }
      if (k && this.meta.unproven) {
        // (to the key's own, what its proof last did, in words: the plugin's side tab says it)
        const h = await this.hash(k);
        if ((this.meta.challengers || []).some((c) => c.keyHash === h)) {
          return json({ proof: "challenging", ...(this.cwit[h]?.last ? { why: this.cwit[h].last } : {}) });
        }
        if (h === this.meta.keyHash) return json({ proof: "unproven", ...(this.wit.last ? { why: this.wit.last } : {}), notes: this.notesSince(q.get("seen")), ...this.supportField(), ...(await this.founderField()), ...(await this.badgesField(true)) });
      }
      return json({ proof: this.meta.proven ? "proven" : this.meta.unproven ? "unproven" : "vouched", ...this.supportField(), ...(await this.founderField()), ...(await this.badgesField(false)) });
    }
    if (role === "_status") {
      const live = this.live();
      return Response.json({ channel: this.name, set: this.meta.keyHash !== null, code: !!this.meta.code, live,
                             open: live && this.meta.state === "open", static: live && this.meta.state === "static",
                             viewers: this.seated().length, title: this.meta.title || "", client: this.meta.client || "",
                             live_s: this.secondsThisMonth(), doing: this.doing() });
    }
    if (role === "_listing") return Response.json(this.listing()); // (the Directory, for a row it hasn't been told)
    if (role === "_revoke") return this.revoke();
    if (role === "_support") return this.support(request);
    if (role === "_research") return this.research(request);
    if (role === "_badges") return this.badgesTold(request);
    if (role === "_trips") return this.tripsPut(request);
    if (role === "_notice") {
      // the keeper's notice, set or taken down: to every desk here now
      const line = pyjson(await request.json());
      for (const d of this.sockets("desk")) this.send(d, line);
      return new Response(null, { status: 204 });
    }
    if (role === "_dink") return this.dink(request, q.get("key") || "", ip, q.get("from") === "plugin");
    // (an anomaly report's channel and key, checked: index.ts's /reports)
    if (role === "_keyok") return Response.json({ ok: this.meta.keyHash !== null && (await this.checkKey(q.get("key") || "", ip)) === null });
    // (an outstation joining the aether, aether.ts: its key checked as its desk's would be, and why not if not)
    if (role === "_key") {
      // (and, let in, the title its page wears, for its lines in the aether: playstyle.ts's worn; 12/06/2026)
      const no = await this.checkKey(q.get("key") || "", ip);
      return Response.json({ no, ...(no ? {} : await this.titleWorn()) });
    }
    // (the owner, on the aether's socket: forecast me or not; forecast.ts, 12/06/2026)
    if (role === "_forecastme") return this.forecastMe(request);
    if (role === "_dm") return this.takeDm(request);
    if (role === "_invites") return this.invites(request, q, ip);
    if (role === "_game") return this.readGame(q);
    if (role === "_link") return this.linkRoute(request, q, ip);
    if (role === "_linked") return this.linkedBy(request);
    if (role === "_chat") return this.readChat(q);
    if (role === "_register") return this.readRegister(q);
    if (role === "_log") return this.readLog(q);
    if (role === "_gamepost") return this.postGame(request, q, ip);
    if (role === "_clips") return this.clips(request, q, ip, false);
    if (role === "_clips_admin") return this.clips(request, q, ip, true);
    if (role === "_fights") return this.fights(request, q, ip);
    if (role === "_fights_admin") return this.fights(request, q, ip, true);
    if (role === "_keep") return this.kept(request, q, ip);
    if (role === "_emotes") return this.emotes(request, q, ip);
    if (role === "_takedown") return this.takedown(request, q, ip);
    if (role === "_code") return this.setCode(request, q, ip);
    // (the day's backup and putting one back, 12/05/2026; backup.ts: the Directory's and the keeper's only, reached by no
    // public address. A restore replaces the whole storage, then _reset restarts this object so nothing in memory
    // writes the old state back over it.)
    if (role === "_backup" && request.method === "POST") return json(await backupStorage(this.ctx.storage, this.env, q.get("day") || "", "channels/" + this.name + ".obk"));
    if (role === "_restore" && request.method === "POST") return this.restoreFrom(q.get("day") || "", q.get("confirm") === "1");
    if (role === "_reset" && request.method === "POST") this.ctx.abort("restored from a backup");
    // (a page moved to a new name, 12/08/2026; move.ts: the Worker's moveChannel only, reached by no public address)
    if (role === "_moveWho") return json({ set: this.meta.keyHash !== null, account: accountOf(this.meta), links: this.links, moved: this.movedTo || null });
    if (role === "_moveExport" && request.method === "POST") return json({ entries: toJson(await dump(this.ctx.storage)) });
    if (role === "_moveImport" && request.method === "POST") return this.moveImport(request);
    if (role === "_moveOut" && request.method === "POST") return this.moveOut(request);

    // the client's version, then the key, so a refused socket never counts as the channel's, even for a moment
    // (a version turned away isn't a wrong key: it doesn't count towards the wrong-key limit). The game's v= is the
    // Outside plugin's own version, which MIN_CLIENT never looks at.
    const min = this.env.MIN_CLIENT || "";
    // (a challenger's key on the game's address: a proving socket, its own; 11/15/2026)
    let prover = "";
    if (role === "game" && this.meta.unproven && (this.meta.challengers || []).length) {
      const h = await this.hash(q.get("key") || "");
      if ((this.meta.challengers || []).some((c) => c.keyHash === h && Date.now() - c.at < CHALLENGE_DAYS * 86_400_000)) { prover = h; role = "prove"; }
    }
    const tendUntil = role === "tend" ? await this.tendUntil(q.get("tend") || "") : 0;
    const no: [number, string] | null = role === "watch" || role === "look" || role === "prove" ? null
      : role === "tend" ? (tendUntil ? null : [4003, "this link to tend the chat has run out: open it again from the plugin"])
      : role !== "game" && tooOld(q.get("v"), min) ? [4026, `this outstation is too old for the relay: ${min} or newer is needed`]
      : await this.checkKey(q.get("key") || "", ip);
    const pair = new WebSocketPair();
    const [client, ws] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(ws, [no ? "refused" : role]);
    const a: Att = { role: (no ? "refused" : role) as Role, ...(prover && !no ? { prover } : {}), ...(tendUntil && !no ? { tendUntil } : {}),
                     ...(role === "watch" && !no && ip ? { ip } : {}) };
    this.keep(ws, a);
    this.moved();

    if (no) {
      this.close(ws, no[0], no[1]);
    } else if (role === "watch") {
      this.openWatch(ws, a, q.get("code") || "");
    } else if (role === "look") {
      this.openLook(ws, a, q.get("code") || "");
    } else if (role === "tend") {
      this.openTend(ws);
    } else {
      if (role === "transmit") {
        this.openTransmit(ws, q.get("code") || "", q.get("v"));
      } else if (role === "desk") {
        this.openDesk(ws, a, q.get("name") || "", q.get("talk") === "1");
        await this.tellNotice(ws);
        await this.tellDms(ws);
      } else if (role === "game") {
        this.openGame(ws);
      } else if (role === "prove") {
        // (one at a time for a challenger, as the game's)
        for (const old of this.sockets("prove")) if (old !== ws && this.att(old).prover === prover) this.close(old, 4000, "replaced by a newer game");
      } else {
        this.openSound(ws);
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  openTransmit(ws: WebSocket, code: string, version: string | null) {
    for (const old of this.sockets("transmit")) {
      if (old !== ws) this.close(old, 4000, "replaced by a newer transmitter");
    }
    // (11/17/2026, the who-sees-it fix: the plugin owns the watch code (PUT /code). A transmitter's empty one no longer
    // clears it, so a page made friends only stays so when an outstation goes live; an outstation from before the fix
    // that has a code of its own still sets it, never opening a page.)
    if (code) this.meta.code = code;
    this.meta.client = oneLine(version || "", 32);
    // time on air: a stretch left open by an object that went before its transmitter said goodbye ends where it
    // was last seen; then a new stretch begins (unless another transmitter is already on)
    if (this.meta.liveSince && !this.sockets("transmit").some((t) => t !== ws)) {
      this.addLive(this.meta.liveSince, this.meta.liveSeen || this.meta.liveSince);
      this.meta.liveSince = undefined;
    }
    if (!this.meta.liveSince) { this.meta.liveSince = Date.now(); this.meta.liveSeen = Date.now(); }
    // a stream's summary, where the plugin's never been heard (a session's runs from a login to a logout: sessionGame)
    if (!this.game.at) {
      const on = streamOn(this.meta.summary, Date.now());
      this.meta.summary = on.summary;
      this.keepSession(on.archived);
      this.tellSummary(!!on.archived);
    }
    this.meta.state = "open";
    this.saveMeta();
    // viewers whose code no longer matches the page's go (11/17/2026, the review before the outstation's v0.2.0: the
    // page's own code, not the transmitter's, which a v0.2.0 outstation never sends: going live had closed every friend
    // watching a friends-only page)
    if (this.meta.code) {
      for (const v of this.sockets("watch")) {
        if ((this.att(v).code || "") !== this.meta.code) this.close(v, 4003, "the watch code changed");
      }
    }
    this.tellViewers();
    if (!this.uploadTimer) {
      this.outSeen = [this.out, Date.now()];
      this.uploadTimer = setInterval(() => this.tellUpload(), 1000);
    }
  }

  openWatch(ws: WebSocket, a: Att, code: string) {
    if (this.meta.code && code !== this.meta.code) {
      this.close(ws, 4003, "wrong watch code");
      return;
    }
    this.meta.nextWho++;
    this.meta.seq++;
    Object.assign(a, { code, who: this.meta.nextWho, seq: this.meta.seq, seated: false, device: "",
                       name: "visitor", says: [], lastPing: 0 });
    this.saveMeta();
    this.keep(ws, a);
    this.moved();
    const cap = this.cap();
    if (cap && (this.seated().length >= cap || this.waiting().length > 1)) {
      this.lateJoiner(ws, "watch"); // in line for a seat: the chat so far all the same
    } else {
      this.seat(ws);
    }
    this.tellViewers();
  }

  // A looker (the listening post's receiver tuned to the portal, portal-feed.js): no seat, not counted as watching. It
  // hears the status lines, and frames only while it asks ({"look": {"frames": true}}), at most one every LOOK_EVERY.
  openLook(ws: WebSocket, a: Att, code: string) {
    if (this.meta.code && code !== this.meta.code) {
      this.close(ws, 4003, "wrong watch code");
      return;
    }
    a.lookFrames = false;
    a.lookAt = 0;
    this.keep(ws, a);
    this.send(ws, this.status());
    const game = this.game.wholeLine();
    if (game) this.send(ws, game);
  }

  /** A tending socket (11/16/2026): the status line, the chat so far and who's banned; after that every line, every
   *  line taken back and every change to the bans, as a desk hears them; nothing else of the channel's. */
  openTend(ws: WebSocket) {
    this.send(ws, this.status());
    for (const [, line] of this.chat) this.send(ws, line);
    for (const [, line] of this.notes) this.send(ws, line);   // (every note: it's the register they're tending)
    this.send(ws, this.bannedLine());
  }

  /** When a tending token runs out (ms), or 0 for none that's good (a bad shape, unknown, or run out). */
  async tendUntil(token: string): Promise<number> {
    if (!TEND_TOKEN.test(token)) return 0;
    const h = await this.hash(token), now = Date.now();
    const t = (this.meta.tends || []).find((x) => x.hash === h && x.until > now);
    return t ? t.until : 0;
  }

  /** POST /tend/<channel>?key= {"token"} (index.ts; 11/16/2026): a tending token from the plugin, 43 base64url
   *  characters, kept as its SHA-256 for TEND_MS. 200 {"until"}; 400 a bad token; 403 the wrong key; 404 nobody's. */
  async tendToken(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    let token: unknown;
    try { token = ((await request.json()) as { token?: unknown }).token; } catch { token = undefined; }
    if (typeof token !== "string" || !TEND_TOKEN.test(token)) return json({ error: "a token: 43 base64url characters" }, 400);
    const now = Date.now(), until = now + TEND_MS, h = await this.hash(token);
    this.meta.tends = [...(this.meta.tends || []).filter((x) => x.until > now && x.hash !== h), { hash: h, until }].slice(-TENDS_MOST);
    this.saveMeta();
    return json({ until });
  }

  /** What a tending socket said: one of the desk's take-back, block and ban lines, nothing else; and none once its
   *  token has run out (the socket's closed then). */
  fromTend(ws: WebSocket, a: Att, msg: string) {
    if (!a.tendUntil || Date.now() > a.tendUntil) { this.close(ws, 4003, "this link to tend the chat has run out: open it again from the plugin"); return; }
    let m: any;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== "object" || Array.isArray(m)) return;
    for (const k of ["hide", "hide_note", "block", "unblock", "ban", "unban"]) {
      if (Number.isInteger(m[k])) { this.fromDesk(this.name, JSON.stringify({ [k]: m[k] })); return; }
    }
  }

  openDesk(ws: WebSocket, a: Att, hostName: string, talk = false) {
    const host = oneLine(hostName, NAME_MAX) || this.name;
    a.host = host;
    if (talk) a.talk = true;
    this.keep(ws, a);
    if (talk) this.tellViewers();
    else this.tellApp();
    if (!this.meta.hostNames.includes(host.toLowerCase())) {
      this.meta.hostNames.push(host.toLowerCase());
      this.saveMeta();
    }
    this.send(ws, this.status());
    this.lateJoiner(ws, "desk");
    const game = this.game.wholeLine();
    if (game) this.send(ws, game);
    this.send(ws, this.bannedLine());
    this.send(ws, this.viewerList());
    // (your year: what's held now, each with when it came)
    if (this.where) this.send(ws, pyjson({ mine: { where: this.where, at: this.whereAt } }));
    if (this.activity) this.send(ws, pyjson({ mine: { activity: this.activity, at: this.activityAt } }));
  }

  /** Your year (11/10/2026; docs/record.md): one of the owner's own things, {"mine": {...}}, to this channel's desks
   *  only (the app's chat window, which only the station key opens): never a viewer, a looker or anything else. */
  /** (Unused since 11/17/2026: the outstation no longer keeps a year, and v0.2.0 throws these away, desk.rs. Kept for
   *  now, as the protocol tests read the owner's own feed through them; only ever the owner's own desks.) */
  tellMine(m: Record<string, unknown>) {
    const desks = this.sockets("desk");
    if (!desks.length) return;
    const line = pyjson({ mine: m });
    for (const d of desks) this.send(d, line);
  }

  // messages between portals: this portal's to another channel's (through that channel's object), and another's held
  // here till this portal's desk opens

  dmsSent: number[] = [];

  async sendDm(ws: WebSocket, host: string, dm: any) {
    const to = typeof dm?.to === "string" ? dm.to.trim().toLowerCase() : "";
    const text = oneLine(dm?.text, SAY_MAX);
    const now = Date.now();
    this.dmsSent = this.dmsSent.filter((t) => now - t < 60_000);
    const fail = (why: string) => this.send(ws, pyjson({ dm_failed: { to, text, why } }));
    if (!text || !/^[A-Za-z0-9_.~-]{1,64}$/.test(to)) return fail("a message needs a channel and some words");
    if (to === this.name) return fail("that's your own outstation");
    if (this.dmsSent.length >= DMS_A_MINUTE) return fail(`${DMS_A_MINUTE} messages a minute at most: wait a moment`);
    this.dmsSent.push(now);
    const d: Dm = { from: this.name, name: host, text, at: now };
    try {
      const r = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(to)).fetch(new Request("https://channel/_dm", {
        method: "POST", headers: { "x-channel": to, "content-type": "application/json" }, body: JSON.stringify(d) }));
      if (r.status === 404) return fail(`no outstation called ${to} on this relay`);
      if (!r.ok) return fail("the relay couldn't pass it on");
      const got = (await r.json()) as { held: boolean };
      this.send(ws, pyjson({ dm_sent: { to, text, at: now, held: got.held } }));
    } catch {
      fail("the relay couldn't pass it on");
    }
  }

  async takeDm(request: Request): Promise<Response> {
    if (this.meta.keyHash === null) return new Response(null, { status: 404 });
    const d = (await request.json()) as Dm;
    const desks = this.sockets("desk");
    if (desks.length) {
      for (const w of desks) this.send(w, pyjson({ dm: d }));
    } else {
      const now = Date.now();
      const kept = ((await this.ctx.storage.get<Dm[]>("dms")) || []).filter((x) => now - x.at <= DMS_DAYS * 86_400_000);
      await this.ctx.storage.put("dms", [...kept.slice(-(DMS_KEPT - 1)), d]);
    }
    return Response.json({ held: !desks.length });
  }

  /** Messages that came while this portal was closed, to its desk as it connects. */
  async tellDms(ws: WebSocket) {
    const now = Date.now();
    const kept = ((await this.ctx.storage.get<Dm[]>("dms")) || []).filter((x) => now - x.at <= DMS_DAYS * 86_400_000);
    for (const d of kept) this.send(ws, pyjson({ dm: d }));
    if (kept.length || (await this.ctx.storage.get("dms"))) await this.ctx.storage.delete("dms");
  }

  /** The keeper's notice, if there is one, to a desk that's just connected. */
  async tellNotice(ws: WebSocket) {
    try {
      const r = await this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName("directory")).fetch("https://dir/notice");
      const got = (await r.json()) as { notice: unknown };
      if (got.notice) this.send(ws, pyjson(got));
    } catch { /* (no notice, then) */ }
  }

  bannedLine(): string {
    return pyjson({ banned: (this.meta.bans || []).map((b) => ({ who: b.who, name: b.name })) });
  }

  tellBanned() {
    const line = this.bannedLine();
    for (const d of [...this.sockets("desk"), ...this.sockets("tend")]) this.send(d, line);
  }

  lastName(who: number): string {
    for (let i = this.chat.length - 1; i >= 0; i--) {
      const c = JSON.parse(this.chat[i][1]).chat;
      if (c.who === who) return c.name;
    }
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const c = JSON.parse(this.notes[i][1]).note;
      if (c.who === who) return c.name;
    }
    return "";
  }

  openSound(ws: WebSocket) {
    for (const old of this.sockets("sound")) {
      if (old !== ws) this.close(old, 4000, "replaced by a newer sound");
    }
  }

  // the game (11/07/2026; game.ts): the Outside plugin's socket, one at a time, a newer one replacing the older

  openGame(ws: WebSocket) {
    for (const old of this.sockets("game")) {
      if (old !== ws) this.close(old, 4000, "replaced by a newer game");
    }
    this.tellViewers(); // (the status line's "game")
    this.tellApp(ws);
  }

  /** Whether the outstation's app is here (a desk not the plugin's chat), to the plugin's game socket as {"app": bool}
   *  (11/16/2026, the permissions review): the exact path goes only while it is, since only the app takes it (the plugin
   *  keeps its own record). To one socket just opened, or to every game socket as a desk comes or goes. */
  /** (Unused since 11/17/2026: the plugin no longer sends its exact tile, which this told it it could.) */
  tellApp(only?: WebSocket) {
    const line = pyjson({ app: this.sockets("desk").some((d) => !this.att(d).talk) });
    for (const g of only ? [only] : this.sockets("game")) this.send(g, line);
  }

  /** A {"game"} message: GAME_A_SECOND a second at most and GAME_MESSAGE long at most (the rest dropped, with no
   *  answer), into the kept state, and what it changed on to seated viewers, lookers and desks. */
  fromGame(ws: WebSocket, msg: string) {
    if (ws.readyState !== OPEN) return; // (one replaced, or cut off by a new key: what it still had on the way)
    const now = Date.now(), read = (this.gameReads.get(ws) || []).filter((t) => now - t < 1000);
    this.gameReads.set(ws, read);
    if (read.length >= GAME_A_SECOND) return;
    read.push(now);
    if (msg.length > GAME_MESSAGE) return;
    let m: any;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== "object" || Array.isArray(m) || !m.game || typeof m.game !== "object" || Array.isArray(m.game)) return;
    const fields = gameFields(m.game);
    this.witnessGame(fields);
    this.takeWhere(gameWhere(m.game), fields, now);
    this.takeActivity(gameActivity(m.game), fields, now);
    if (fields.off === true && this.seenAt) { this.seenAt = 0; this.savePresence(); this.tellListing(); } // (logged out)
    this.takePresence(gamePresence(m.game), fields, now);
    this.takeHere(gameHere(m.game), fields, now);
    this.takeStar(gameStar(m.game), fields);
    const was = this.shownName();
    const got = this.game.apply(fields); // (never "where", "activity" or "star": gameFields leaves them out)
    if (fields.skills || fields.counts || fields.quests || fields.diaries || fields.combat || fields.music) void this.badgesFromGame(); // (badges.ts: the skills', the counts', the quests', diaries', combat achievements' and music tracks')
    if (this.shownName() !== was) this.tellListing(); // (the list's name, as the game shows it)
    if (fields.off === true) this.witnessOff(); // (after the message is taken: its last skills with it)
    if (fields.off === true) void this.hiKillsRead(); // (bone dry's kills from before the plugin)
    this.sessionGame(fields.off === true, now); // (a login, a logout, the kills and levels since: summary.ts)
    if (!got) return;
    const line = pyjson({ game: { ...got, at: this.game.at } });
    for (const v of [...this.seated(), ...this.sockets("look"), ...this.sockets("desk")]) this.send(v, line);
    this.saveGameSoon();
  }

  /** Following (game.ts, gameWhere): a message's "where" taken (one every WHERE_EVERY_MS at most; more are ignored), or
   *  the one held dropped (null, whenever it comes). Logged out ({"off": true}) or held for the player's safety
   *  ({"paused": "wilderness"}), it's dropped, whatever the message says of it. Only the open outstations' list hears
   *  of it (listing). */
  takeWhere(w: Where | null | undefined, fields: Fields, now: number) {
    if (fields.off === true || typeof fields.paused === "string" || w === null) return this.dropWhere();
    if (!w || now - this.whereTook < WHERE_EVERY_MS) return;
    this.where = w;
    this.whereAt = this.whereTook = now;
    this.tellListing();
    this.tellMine({ where: w, at: now });
  }

  dropWhere() {
    if (!this.where) return;
    this.where = null;
    this.whereAt = 0;
    this.tellListing();
    this.tellMine({ where: null, at: Date.now() });
  }

  /** The exact path (game.ts, gameHere): passed at once to this channel's desks only ({"mine": {"here", "at"}}), one
   *  every HERE_EVERY_MS at most (more are ignored), and never kept. null, logging out ({"off": true}) or holding for the
   *  player's safety ({"paused"}) passes null, if one was out. */
  takeHere(h: Here | null | undefined, fields: Fields, now: number) {
    if (fields.off === true || typeof fields.paused === "string" || h === null) return this.dropHere();
    if (!h || now - this.hereTook < HERE_EVERY_MS) return;
    this.hereTook = now;
    this.hereOut = true;
    this.tellMine({ here: h, at: now });
  }

  dropHere() {
    if (!this.hereOut) return;
    this.hereOut = false;
    this.tellMine({ here: null, at: Date.now() });
  }

  /** What they're doing (game.ts, gameActivity): taken and dropped exactly as takeWhere takes "where", one every
   *  WHERE_EVERY_MS at most, null whenever it comes; logged out or held for the player's safety, dropped. */
  takeActivity(a: Activity | null | undefined, fields: Fields, now: number) {
    if (fields.off === true || typeof fields.paused === "string" || a === null) return this.dropActivity();
    if (!a || now - this.activityTook < WHERE_EVERY_MS) return;
    this.activity = a;
    this.activityAt = this.activityTook = now;
    this.tellListing();
    this.tellMine({ activity: a, at: now });
  }

  dropActivity() {
    if (!this.activity) return;
    this.activity = null;
    this.activityAt = 0;
    this.tellListing();
    this.tellMine({ activity: null, at: Date.now() });
  }

  /** What they're doing as Discord shows it (game.ts, gamePresence; 11/16/2026): taken whenever it comes (the POSTs are
   *  limited already), its time refreshed even when it's the same; null, logging out ({"off": true}) or holding for the
   *  player's safety ({"paused"}) drops it. Saved, with when the plugin last posted. */
  takePresence(p: Presence | null | undefined, fields: Fields, now: number) {
    if (fields.off === true || typeof fields.paused === "string" || p === null) return this.dropPresence();
    if (!p) return;
    const same = !!this.presence && pyjson(this.presence) === pyjson(p);
    this.presence = p;
    this.presenceAt = now;
    this.savePresence();
    if (!same) this.tellListing();
  }

  dropPresence() {
    if (!this.presence) return;
    this.presence = null;
    this.presenceAt = 0;
    this.savePresence();
    this.tellListing();
  }

  savePresence() {
    this.ctx.storage.put("presence", { presence: this.presence, at: this.presenceAt, seen: this.seenAt });
  }

  /** Whether the plugin's here, as the page and the globe count it: its socket's connected, or it posted within
   *  PRESENCE_FRESH_MS and hasn't logged out since. */
  heard(now = Date.now()): boolean {
    const fresh = (parseFloat(this.env.PRESENCE_FRESH_SECONDS || "") * 1000) || PRESENCE_FRESH_MS;
    return this.sockets("game").length > 0 || (!!this.seenAt && now - this.seenAt <= fresh);
  }

  /** POST /game/<channel>?key= (11/16/2026, the snapshot; docs/protocol.md "The snapshot"): the Hub's plugin, which
   *  keeps no socket. Its {"game"} taken as a socket's message is (the proof's figures, the fields kept and passed on,
   *  "presence"), but never "where", "activity", "here" or "star"; one carrying SNAP_FIELDS is a snapshot. A challenger's
   *  key: only its own proof, as a proving socket's. 204 taken; 400 not a {"game"} object; 403 a wrong key; 413 too
   *  long; 429 past GAME_POSTS_A_MINUTE a minute, or too many wrong keys. */
  async postGame(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    const n = parseInt(request.headers.get("content-length") || "0") || 0;
    if (n > GAME_MESSAGE) return json({ error: "too long" }, 413);
    const key = q.get("key") || "";
    let party = "";
    if (this.meta.unproven && (this.meta.challengers || []).length) {
      const h = await this.hash(key);
      if ((this.meta.challengers || []).some((c) => c.keyHash === h && Date.now() - c.at < CHALLENGE_DAYS * 86_400_000)) party = h;
    }
    if (!party) {
      const no = await this.checkKey(key, ip);
      if (no) return json({ error: no[1] }, no[0] === 4029 ? 429 : 403);
    }
    const now = Date.now();
    this.posts = this.posts.filter((t) => now - t < 60_000);
    if (this.posts.length >= GAME_POSTS_A_MINUTE) return json({ error: "too often: wait a minute" }, 429);
    this.posts.push(now);
    const text = await request.text();
    if (text.length > GAME_MESSAGE) return json({ error: "too long" }, 413);
    let m: any;
    try { m = JSON.parse(text); } catch { m = null; }
    if (!m || typeof m !== "object" || Array.isArray(m) || !m.game || typeof m.game !== "object" || Array.isArray(m.game)) {
      return json({ error: "send {\"game\": {...}}" }, 400);
    }
    const fields = gameFields(m.game);
    // (11/17/2026: a post's skills are looked at at once (no socket's stream to wait out; the hiscores can't have this
    // session's experience while they're logged in), and a plugin that asks (&proof=1) hears in the answer what its
    // proof did, "ready" meaning that logging out now proves it: two friends played for hours on the Hub's plugin and
    // stayed unproven, their last update's figures out of date by logout and nothing to tell them)
    const proofNow = async (p: string): Promise<Response> => {
      if (fields.skills && this.witOpen(p) && this.witOf(p).look) {
        await Promise.race([this.witLook(p), new Promise((r) => setTimeout(r, 6000))]);
        this.saveWit();
        this.schedule();
      }
      if (q.get("proof") !== "1" || !this.witOpen(p)) return new Response(null, { status: 204 });
      const why = this.witOf(p).last;
      return json({ proof: p ? "challenging" : "unproven", ...(why ? { why } : {}) });
    };
    if (party) {
      if (this.witOpen(party)) {
        this.witStart(party, fields);
        const w = this.witOf(party);
        w.said = { ...(w.said || {}), ...(typeof fields.name === "string" ? { name: fields.name } : {}), ...(fields.skills ? { skills: fields.skills } : {}) };
        if (fields.off === true) this.witOff(party);
      }
      return proofNow(party);
    }
    this.witnessGame(fields);
    this.seenAt = fields.off === true ? 0 : now;
    this.takePresence(gamePresence(m.game), fields, now);
    this.savePresence();
    // (the list's "heard from" moves with every post, not only when what Discord shows changes: an hourly post with
    // the same presence kept them lit past PRESENCE_FRESH_MS only here, and the globe read them as dark. Told at most
    // once a LISTING_WAIT, and the posts come once a minute at most)
    this.tellListing();
    const snap = SNAP_FIELDS.some((f) => f in fields);
    if (snap) this.game.snap = now;
    // (the whole plugin's own fields, left from its socket, cleared: SNAP_CLEARS)
    if (snap) for (const f of SNAP_CLEARS) if (this.game.kept[f] != null) fields[f] = null;
    // (what a snapshot adds to the Array, against the last kept: array.ts's snapshotEvents, 11/16/2026)
    const before: Record<string, unknown> = {};
    if (snap) for (const f of ["skills", "quests", "diaries", "combat", "slayer", "clog", "counts"]) if (this.game.kept[f] != null) before[f] = JSON.parse(JSON.stringify(this.game.kept[f]));
    const got = this.game.apply(fields, now);
    this.sessionGame(fields.off === true, now); // (a login, a logout, the kills and levels since: summary.ts)
    if (fields.skills || fields.counts || fields.quests || fields.diaries || fields.combat || fields.music) await this.badgesFromGame(); // (badges.ts: the skills', the counts', the quests', diaries', combat achievements' and music tracks')
    if (snap && fields.off !== true) {
      let news: ReturnType<typeof snapshotEvents> = [];
      try { news = snapshotEvents(before, this.game.kept as Record<string, unknown>); } catch { /* not one it can read */ }
      this.tellEvents(news);
    }
    if (fields.off === true) this.witnessOff();
    if (fields.off === true) void this.hiKillsRead(); // (bone dry's kills from before the plugin)
    if (got || snap) {
      this.game.line = null;
      const line = pyjson({ game: { ...(got || {}), at: this.game.at, ...(this.game.snap ? { snap: this.game.snap } : {}) } });
      for (const v of [...this.seated(), ...this.sockets("look"), ...this.sockets("desk")]) this.send(v, line);
      this.gameDirty = true;
      this.saveGame(); // (now: the object may sleep before a timer would)
    }
    this.tellListing(); // (seenAt moved: the Directory's row says when the plugin was last heard)
    return proofNow("");
  }

  /** A shooting star the plugin found (game.ts, gameStar): to the Directory's list (stars.ts), which counts this
   *  channel's reports (STARS_AN_HOUR) and names it as the star's finder only if it's on the open outstations' list
   *  (handed out, no watch code, not an invite waiting). Not from a message that logs out or holds for the player's
   *  safety. */
  takeStar(star: StarReport | undefined, fields: Fields) {
    if (!star || !this.name || fields.off === true || typeof fields.paused === "string") return;
    const listed = this.meta.keyHash !== null && !this.meta.code && !this.meta.pending;
    this.ctx.waitUntil(this.tellDirectory("/stars", JSON.stringify({ channel: this.name, star, listed }))
      .then(async (r) => { // (one lost: the next outstation to see it tells of it)
        // (found first, with the credit: the stars badge, playstyle.ts; 12/06/2026)
        if (r && r.status === 200 && ((await r.json().catch(() => null)) as { first?: unknown } | null)?.first === true) await this.badgesBump("stars" as BadgeId);
      }, () => undefined));
  }

  /** The game state into storage, at most once every GAME_SAVE while messages come: soon after the first, then a minute
   *  after the last save. (A timer waiting should keep the object from hibernating, so a sleep loses nothing since the
   *  last save; if it doesn't, or the object's evicted by a deploy or a restart, at most that minute is lost.) */
  saveGameSoon() {
    this.gameDirty = true;
    if (this.gameTimer) return;
    this.gameTimer = setTimeout(() => { this.gameTimer = null; this.saveGame(); },
                                Math.max(0, this.gameSavedAt + GAME_SAVE - Date.now()));
  }

  /** Saved now, if anything's changed since the last time (and as the game socket closes). */
  saveGame() {
    if (this.gameTimer) clearTimeout(this.gameTimer);
    this.gameTimer = null;
    if (!this.gameDirty) return;
    this.gameDirty = false;
    this.gameSavedAt = Date.now();
    this.ctx.storage.put("game", { kept: this.game.kept, at: this.game.at, snap: this.game.snap });
  }

  /** Forgotten (a new key from the keeper, or the channel taken back). */
  clearGame() {
    this.dropWhere(); // (following: the new key's holder starts with none)
    this.whereTook = 0;
    this.dropActivity(); // (what they're doing, the same)
    this.activityTook = 0;
    this.dropHere(); // (the exact path, the same)
    this.hereTook = 0;
    this.dropPresence(); // (what they're doing as Discord shows it, the same)
    this.seenAt = 0;
    this.ctx.storage.delete("presence");
    if (this.gameTimer) clearTimeout(this.gameTimer);
    this.gameTimer = null;
    this.gameDirty = false;
    this.game = new GameState();
    this.ctx.storage.delete("game");
    this.ctx.storage.delete(["keep:bank", "keep:model", "keep:modelBefore", "keep:encounter", "keep:goal", "keep:layout", "keep:clog"]); // (the bank, the model, the encounter, the goal, the page's layout and the collection log, keep.ts)
    this.ctx.waitUntil(this.env.CLIPS?.delete(this.keepKey("encounter")) ?? Promise.resolve());
    this.ctx.waitUntil(this.env.CLIPS?.delete(this.keepKey("goal")) ?? Promise.resolve());
    this.ctx.waitUntil(this.env.CLIPS?.delete([this.keepKey("model"), this.keepKey("model-before")]) ?? Promise.resolve());
    this.ctx.waitUntil(this.ctx.storage.get<{ anims: { anim: string }[] }>("keep:live").then((l) => {
      this.ctx.storage.delete("keep:live");
      return l ? this.env.CLIPS?.delete([this.keepKey("live/model"), ...l.anims.map((a) => this.keepKey("live/" + a.anim))]) : undefined;
    }));
    this.ctx.waitUntil(this.ctx.storage.get<{ name: string }[]>("keep:motions").then((l) => {
      this.ctx.storage.delete("keep:motions");
      return l && l.length ? this.env.CLIPS?.delete(l.map((m) => this.keepKey("motion/" + m.name))) : undefined;
    }));
  }

  /** GET /game/<channel>?code= (index.ts): the game state kept, for a page while the outstation's dark, and whether the
   *  plugin's connected now; the watch code needed when the channel has one, as watching. */
  /** The register's older lines (11/17/2026; docs/protocol.md "The register"): up to CHAT_PAGE before the line `before`
   *  (its id), oldest first, as a socket has them ({"chat": {...}}'s insides), and whether there are older still. The
   *  watch code as watching. */
  readChat(q: URLSearchParams): Response {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
    const before = parseInt(q.get("before") || "", 10);
    const older = Number.isFinite(before) ? this.chat.filter(([id]) => id < before) : this.chat;
    const page = older.slice(-CHAT_PAGE);
    return json({ lines: page.map(([, line]) => JSON.parse(line).chat), more: older.length > page.length });
  }

  /** The register's older notes (11/17/2026; docs/protocol.md "The register"): up to NOTES_PAGE before the note `before`
   *  (its id), oldest first, as a socket has them ({"note": {...}}'s insides), and whether there are older still. */
  readRegister(q: URLSearchParams): Response {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
    const before = parseInt(q.get("before") || "", 10);
    const older = Number.isFinite(before) ? this.notes.filter(([id]) => id < before) : this.notes;
    const page = older.slice(-this.notesPage());
    return json({ notes: page.map(([, line]) => JSON.parse(line).note), more: older.length > page.length });
  }

  /** GET /log/<channel>?page= (log.ts; 12/03/2026): one page of the collection log kept, with its kill counts and the
   *  recorded fight each slot had came from, for the chat's !outside; with no page, the whole log's count; ?replay=, the
   *  newest fight shown to anyone (of a boss, with words). Only a page open to anyone and not marked unproven answers
   *  (a name claimed by someone else, never proven, would show their log under the player's own line); every refusal
   *  is a line the plugin shows in place of the typed one. Only fights shown to anyone are named: never one kept to
   *  themselves, nor an unlisted one (its link is for those its owner gave it to). */
  async readLog(q: URLSearchParams): Promise<Response> {
    if (this.meta.keyHash === null) return json({ error: LOG_NO_PAGE }, 404);
    if (this.meta.code) return json({ error: LOG_FRIENDS }, 403);
    if (this.meta.unproven) return json({ error: LOG_UNPROVEN }, 403);
    const got = await this.ctx.storage.get<{ data?: unknown; at: number }>("keep:clog");
    const clog = got?.data as { count?: unknown; max?: unknown } | undefined;
    if (q.has("replay")) {
      const r = replayAnswer(await this.fightList(), (q.get("replay") || "").slice(0, 60), (clog as { names?: Record<string, string> } | undefined)?.names);
      return json(r, r.error ? 404 : 200);
    }
    const page = (q.get("page") || "").slice(0, 60);
    if (!page.trim()) {
      if (!clog || !Number.isInteger(clog.count)) return json({ error: LOG_NONE }, 404);
      return json({ count: clog.count, max: Number.isInteger(clog.max) ? clog.max : null, at: got!.at });
    }
    const a = logAnswer(clog, this.game.kept.counts, page, await this.fightList());
    return a.error ? json(a, 404) : json({ ...a, at: got!.at });
  }

  /** The register's notes after the note `seen` (its id; none, all of them), and the newest's id. */
  notesSince(seen: string | null): { n: number; last: number } {
    const after = parseInt(seen || "", 10) || 0;
    let n = 0, last = 0;
    for (const [id] of this.notes) {
      last = id;
      if (id > after) n++;
    }
    return { n, last };
  }

  readGame(q: URLSearchParams): Response {
    if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
    if (this.game.empty) return json({ error: "no game state for that outstation" }, 404);
    const heard = this.heard();
    return json({ game: this.game.kept, at: this.game.at, connected: this.sockets("game").length > 0,
                  ...linksPublic(this.links),
                  ...(this.game.snap ? { snap: this.game.snap } : {}),
                  ...(this.seenAt ? { seen: this.seenAt } : {}),
                  ...(heard && this.presence ? { presence: this.presence } : {}) });
  }

  // ---- alts under one page (update 11, 12/05/2026; link.ts)

  /** The other side of a link told what changed (link.ts): an internal request, never routed from outside. */
  async tellLinked(other: string, body: Record<string, unknown>): Promise<Response> {
    const stub = this.env.CHANNEL.get(this.env.CHANNEL.idFromName(other));
    return stub.fetch("https://ch/_linked", { method: "POST", headers: { "x-channel": other, "content-type": "application/json" },
                                             body: JSON.stringify({ ...body, from: this.name, name: this.shownName() || this.name }) });
  }

  /** GET, POST or DELETE /link/<channel>[/<other>] (link.ts): the owner's only, by the key. */
  async linkRoute(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    const other = q.get("other") || "";
    if (request.method === "GET") return json({ links: linksOwn(this.links) });
    if (request.method === "DELETE") {
      if (!other) return json({ error: "unlink which character?" }, 400);
      const [l, was] = unlinked(this.links, other);
      if (!was) return json({ error: "not linked to " + other }, 404);
      this.links = l;
      this.saveLinks();
      await this.tellLinked(other, { unlink: true }).catch(() => undefined);
      return json({ links: linksOwn(this.links) });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    // (the main shows a link on both pages, or keeps it to itself)
    const alt = q.get("alt");
    if (alt) {
      const shown = q.get("shown") === "1";
      if (this.links.main) return json({ error: "only the main chooses what's shown" }, 403);
      const [l, was] = shownSet(this.links, alt, shown);
      if (!was) return json({ error: "not linked to " + alt }, 404);
      this.links = l;
      this.saveLinks();
      await this.tellLinked(alt, { shown }).catch(() => undefined);
      return json({ links: linksOwn(this.links) });
    }
    const typed = q.get("code");
    if (typed === null) {
      // (a code for an alt: kept as its hash in the Directory, beside this channel, LINK_MINUTES)
      const why = mayGiveCode(this.links);
      if (why) return json({ error: why }, 409);
      const code = newCode(), until = Date.now() + LINK_MINUTES * 60_000;
      const r = await this.tellDirectory("/linkcode", JSON.stringify({ hash: await this.hash(code), main: this.name, until }));
      if (!r.ok) return json({ error: "the relay couldn't keep the code: try again" }, 503);
      return json({ code, until });
    }
    // (an alt claims a code)
    const now = Date.now(), [tries, may] = triesLeft(this.linkTries, now);
    this.linkTries = tries;
    if (!may) return json({ error: "a few wrong codes: try again in a few minutes" }, 429);
    const why = mayClaim(this.links);
    if (why) return json({ error: why }, 409);
    const code = codeOf(typed);
    const r = code ? await this.dir().fetch("https://dir/linkcode/take", { method: "POST", body: JSON.stringify({ hash: await this.hash(code) }) }) : null;
    const main = r && r.ok ? ((await r.json()) as { main?: string }).main : undefined;
    if (!main) {
      this.linkTries.push(now);
      return json({ error: "that code isn't one, or it's run out: ask your main's side tab for a new one" }, 404);
    }
    if (main === this.name) return json({ error: "that code is this character's own: use it on another character" }, 409);
    const told = await this.tellLinked(main, { alt: true });
    const answer = (await told.json().catch(() => ({}))) as { name?: string; error?: string };
    if (!told.ok) return json({ error: answer.error || "the main's page didn't answer: try again" }, told.status === 409 ? 409 : 502);
    this.links = linked(this.links, "main", main, answer.name || main, now);
    this.saveLinks();
    return json({ links: linksOwn(this.links) });
  }

  /** POST /_linked from the other side's channel (tellLinked): an alt linking to this main ({alt}), or either side
   *  unlinking ({unlink}), a link shown or not ({shown}). Answers with this page's name as the game shows it. */
  async linkedBy(request: Request): Promise<Response> {
    const b = (await request.json().catch(() => null)) as { from?: string; name?: string; alt?: boolean; unlink?: boolean; shown?: boolean } | null;
    if (!b || typeof b.from !== "string" || !b.from) return json({ error: "from which channel?" }, 400);
    const name = typeof b.name === "string" ? b.name.slice(0, 64) : b.from;
    if (typeof (b as { moved?: unknown }).moved === "string") {
      // (the other side moved to a new name: move.ts)
      this.links = rechanneled(this.links, b.from, (b as { moved: string }).moved);
      this.saveLinks();
      return json({ name: this.shownName() || this.name });
    }
    if (b.alt) {
      const why = mayLink(this.links, this.name, b.from);
      if (why) return json({ error: why }, 409);
      this.links = linked(this.links, "alt", b.from, name, Date.now());
    } else if (b.unlink) {
      this.links = unlinked(this.links, b.from)[0];
    } else if (typeof b.shown === "boolean") {
      this.links = shownSet(this.links, b.from, b.shown)[0];
    }
    this.links = renamed(this.links, b.from, name);
    this.saveLinks();
    return json({ name: this.shownName() || this.name });
  }

  // messages

  // (not async: nothing here waits, and a frame needn't make a promise; only a note signed as a page does, its key
  // checked by that page's channel: fromViewer's promise then, 11/22/2026)
  webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    const size = typeof msg === "string" ? msg.length : msg.byteLength;
    if (size > MAX_MESSAGE) return;
    const a = this.att(ws);
    if (a.role === "transmit") {
      this.deliver(msg);
      // (seen on air: saved about once a minute, so a stretch that ends unseen still counts up to here)
      const now = Date.now();
      if (this.meta.liveSince && now - (this.meta.liveSeen || 0) > 60_000) { this.meta.liveSeen = now; this.saveMeta(); }
    } else if (a.role === "watch") {
      if (typeof msg === "string" && msg.length <= VIEWER_TEXT) return this.fromViewer(ws, a, msg);
    } else if (a.role === "desk") {
      if (typeof msg === "string") this.fromDesk(a.host || this.name, msg, ws);
    } else if (a.role === "tend") {
      if (typeof msg === "string" && msg.length <= VIEWER_TEXT) this.fromTend(ws, a, msg);
    } else if (a.role === "sound") this.fromSound(msg);
    else if (a.role === "game") {
      if (typeof msg === "string") this.fromGame(ws, msg);
    } else if (a.role === "prove") {
      if (typeof msg === "string") this.fromProve(ws, a, msg);
    } else if (a.role === "look" && typeof msg === "string" && msg.length <= VIEWER_TEXT) {
      let m: any;
      try { m = JSON.parse(msg); } catch { return; }
      if (m && typeof m.look === "object" && m.look) {
        const was = !!a.lookFrames;
        a.lookFrames = m.look.frames === true;
        const fresh = this.lastThumb && Date.now() - this.thumbAt <= THUMB_FRESH ? this.lastThumb : null;
        if (a.lookFrames && (fresh || this.lastFrame) && this.live()) {
          this.sendBinary(ws, (fresh || this.lastFrame)!, true);
          a.lookAt = Date.now();
        }
        this.keep(ws, a);
        if (was !== a.lookFrames) this.tellViewers(); // (the transmitter's "lookers")
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    this.close(ws, code === 1005 || code === 1006 ? 1000 : code, reason);
    this.gone(ws);
  }

  async webSocketError(ws: WebSocket) {
    this.moved();
    this.gone(ws);
  }

  gone(ws: WebSocket) {
    const a = this.att(ws);
    if (a.role === "transmit") {
      if (!this.live()) this.offAir();
    } else if (a.role === "watch") {
      this.seatWaiting();
      this.tellViewers();
    } else if (a.role === "look") {
      if (a.lookFrames) this.tellViewers(); // (the transmitter's "lookers": one fewer)
    } else if (a.role === "desk") {
      if (a.talk) this.tellViewers(); // (the plugin's chat gone: the page's chat goes with it while dark)
      else this.tellApp();
    } else if (a.role === "sound") {
      if (!this.sockets("sound").length) {
        this.soundHeld = [];
        this.meta.soundInfo = pyjson({ sound: { mode: "off", buses: [] } });
        this.saveMeta();
        for (const v of this.seated()) this.send(v, this.meta.soundInfo);
      }
    } else if (a.role === "prove" && a.prover) {
      if (!this.sockets("prove").some((o) => o !== ws && this.att(o).prover === a.prover)) this.witOff(a.prover);
    } else if (a.role === "game") {
      if (!this.sockets("game").length) {
        this.witnessOff(); // (the plugin gone while they were logged in: a logout, as far as the proof goes)
        this.sessionGame(true); // (and as far as the session goes: a return within 15 minutes carries it on)
        this.saveGame(); // (the last of it, for a page while the player's away)
        this.dropWhere(); // (following: only while the plugin's connected)
        this.dropActivity(); // (what they're doing, the same)
        this.dropHere(); // (the exact path, the same)
        this.tellViewers();
      }
    }
  }

  /** Time on air from `from` to `to` (ms) into its month's count, keeping the last four months, and into the count of
   *  it all (11/07/2026, for invites). */
  addLive(from: number, to: number) {
    if (to <= from) return;
    const before = this.lifetime(); // (first: a channel from before starts from the months it keeps, this one not yet in)
    const month = new Date(to).toISOString().slice(0, 7);
    const all = this.meta.liveMs || {};
    all[month] = (all[month] || 0) + (to - from);
    for (const m of Object.keys(all).sort().slice(0, -4)) delete all[m];
    this.meta.liveMs = all;
    this.meta.liveAll = before + (to - from) / 1000;
  }

  /** Seconds on air in all, the stretch going on now not included. A channel from before it was counted (11/07/2026)
   *  starts from the months it still keeps, the first time it's asked. */
  lifetime(): number {
    if (this.meta.liveAll === undefined) {
      this.meta.liveAll = Object.values(this.meta.liveMs || {}).reduce((a, b) => a + b, 0) / 1000;
      this.saveMeta();
    }
    return this.meta.liveAll;
  }

  /** Seconds on air in all, the stretch going on now included. */
  secondsInAll(): number {
    return this.lifetime() + (this.meta.liveSince && this.live() ? (Date.now() - this.meta.liveSince) / 1000 : 0);
  }

  /** Seconds on air this month (UTC), the stretch going on now included. */
  secondsThisMonth(): number {
    const now = Date.now(), month = new Date(now).toISOString().slice(0, 7);
    const ms = (this.meta.liveMs || {})[month] || 0;
    const ongoing = this.meta.liveSince && this.live() ? now - Math.max(this.meta.liveSince, Date.parse(month + "-01T00:00:00Z")) : 0;
    return Math.floor((ms + ongoing) / 1000);
  }

  // the transmitter gone (or cut off): viewers hear it, and the upload line stops
  offAir() {
    if (this.live()) return;
    if (!this.game.at && streamOff(this.meta.summary, Date.now())) this.tellSummary();
    if (this.meta.liveSince) {
      this.addLive(this.meta.liveSince, Date.now());
      this.meta.liveSince = undefined;
      this.meta.liveSeen = undefined;
      this.saveMeta();
    }
    if (this.uploadTimer) clearInterval(this.uploadTimer);
    this.uploadTimer = null;
    this.soundHeld = [];
    this.tellViewers();
  }

  deliver(msg: string | ArrayBuffer) {
    if (typeof msg === "string" && msg.startsWith('{"clip"')) return; // (the clip key: the client clips for itself)
    if (typeof msg !== "string" && msg.byteLength > 8) {
      const b = new Uint8Array(msg, 4, 2);
      if (b[0] === 0x54 && b[1] === 0x48) { // "TH": a small frame, for lookers only, never a viewer
        this.lastThumb = msg;
        this.thumbAt = Date.now();
        this.toLookers(msg);
        return;
      }
    }
    let summed = false;
    if (typeof msg === "string" && msg.startsWith('{"report"')) {
      this.reports.push(msg);
      this.reports = this.reports.slice(-REPORTS_KEPT);
      this.ctx.storage.put("reports", this.reports);
      let report: unknown = null;
      try { report = JSON.parse(msg).report; } catch { /* not a report after all */ }
      if (this.meta.summary) {
        try { summed = fold(this.meta.summary, report); } catch { /* not one it can read */ }
        if (summed) this.saveMeta();
      }
      this.tellArray(report);
      // (your year: the owner's own events, live or dark, listed or not, to its desks only)
      if (this.sockets("desk").length) {
        let events: ReturnType<typeof arrayEvents> = [];
        try { events = arrayEvents(report); } catch { /* not one it can read */ }
        const at = Date.now();
        for (const event of events) this.tellMine({ event, at });
      }
    } else if (typeof msg === "string") {
      this.lastData = msg;
      if (msg.startsWith('{"state"')) {
        let state = this.meta.state;
        try { state = JSON.parse(msg).state || "open"; } catch { /* keep it */ }
        if (state !== this.meta.state) {
          this.meta.state = state;
          this.saveMeta();
          this.tellViewers(); // (the desks' live light: paused, or back)
        }
      }
    } else {
      this.lastFrame = msg;
    }
    if (typeof msg === "string") {
      for (const v of this.seated()) if (this.send(v, msg)) this.out += msg.length;
      if (summed) this.tellSummary(); // (after the report itself)
    } else {
      for (const v of this.seated()) if (this.sendBinary(v, msg)) this.out += msg.byteLength;
      // (lookers get full frames only from a transmitter that sends no small ones)
      if (Date.now() - this.thumbAt > THUMB_FRESH) this.toLookers(msg);
    }
  }

  // (the sessions before only to a socket joining and when one's been added: they don't change with every kill)
  summaryLine(withSessions = false): string {
    const summary = this.meta.summary ? shown(this.meta.summary) : null;
    return pyjson(withSessions ? { summary, sessions: this.sessions } : { summary });
  }

  tellSummary(withSessions = false) {
    if (!this.meta.summary) return;
    const line = this.summaryLine(withSessions);
    for (const v of [...this.seated(), ...this.sockets("desk"), ...this.sockets("look")]) this.send(v, line);
    this.tellListing(); // (what it's doing: the boss and its count)
  }

  /** A session ended and a new one begun: the ended one among the sessions before (summary.ts's archive), kept. */
  keepSession(ended: Summary | undefined) {
    if (!ended) return;
    const was = this.sessions;
    this.sessions = archive(this.sessions, ended);
    if (this.sessions !== was) this.ctx.storage.put("sessions", this.sessions);
  }

  /** A game message taken (its state kept already), or the plugin's socket gone (off): the session it logs in to,
   *  carries on or logs out of, and the kills and levels it says since the login (summary.ts's heard). */
  sessionGame(off: boolean, now = Date.now()) {
    const got = sessionHeard(this.meta.summary, now, this.game.kept as any, off, this.sessions);
    this.meta.summary = got.summary;
    this.keepSession(got.archived);
    // (a new session after a break: the days off, playstyle.ts; 12/06/2026)
    if (got.archived && got.archived.ended) this.ctx.waitUntil(this.playSession(got.archived.ended, now));
    // (the worlds played on, each once: the globetrotter, 12/08/2026)
    const w = (this.game.kept as { world?: unknown }).world;
    if (w !== undefined && (!this.playRec || !(this.playRec.worlds || []).includes(w as number))) this.ctx.waitUntil(this.playWorlds(w));
    if (got.save) this.saveMeta();
    if (got.tell) this.tellSummary(!!got.archived);
  }

  /** What the stream's at now, for the open portals: the boss of the last kill count and its count (live only). */
  doing(): { boss: string; kc: number } | null {
    const sm = this.meta.summary;
    const b = sm && sm.kc && sm.boss ? sm.kc[sm.boss.toLowerCase()] : undefined;
    return b && this.live() ? { boss: b.name, kc: b.last } : null;
  }

  toLookers(msg: ArrayBuffer) {
    const now = Date.now();
    for (const v of this.sockets("look")) {
      const va = this.att(v);
      if (va.lookFrames && now - (va.lookAt || 0) >= LOOK_EVERY && this.sendBinary(v, msg, true)) {
        va.lookAt = now; // (in memory only: frames come only while live, and live keeps the object awake)
        this.out += msg.byteLength;
      }
    }
  }

  fromSound(msg: string | ArrayBuffer) {
    if (typeof msg !== "string") {
      const b = new Uint8Array(msg);
      if (b.length > 8 && b[4] === 0x41 && b[5] === 0x55) { // "AU"
        this.soundHeld.push([Date.now() + SOUND_HOLD, msg]);
        if (!this.soundTimer) this.soundTimer = setTimeout(() => this.releaseSound(), SOUND_HOLD);
      }
    } else if (msg.startsWith('{"sound"') && msg.length <= VIEWER_TEXT) {
      // (kept only when it's changed, 11/07/2026: the client says it every 5 s, and each had been a row written, about
      // 700 an hour while the sound was on; viewers still hear each one)
      if (msg !== this.meta.soundInfo) {
        this.meta.soundInfo = msg;
        this.saveMeta();
      }
      for (const v of this.seated()) this.send(v, msg);
    }
  }

  releaseSound() {
    this.soundTimer = null;
    const now = Date.now();
    while (this.soundHeld.length && this.soundHeld[0][0] <= now) {
      const msg = this.soundHeld.shift()![1];
      // only while the picture is live and open (a pause or a minimise takes it too)
      if (!this.live() || (this.meta.state !== "open" && this.meta.state !== "static")) continue; // (static: the sound goes on)
      for (const v of this.seated()) if (this.sendBinary(v, msg)) this.out += msg.byteLength;
    }
    if (this.soundHeld.length) {
      this.soundTimer = setTimeout(() => this.releaseSound(), Math.max(1, this.soundHeld[0][0] - now));
    }
  }

  tellUpload() {
    const now = Date.now(), [was, at] = this.outSeen;
    this.outSeen = [this.out, now];
    const desks = this.sockets("desk");
    if (!desks.length) return;
    this.ackedSeen.push([this.acked, now]);
    while (this.ackedSeen.length > 2 && now - this.ackedSeen[1][1] >= ACKED_OVER) this.ackedSeen.shift();
    const [had, hadAt] = this.ackedSeen[0];
    // acked: what viewers' pages say they've had, over about the last 5 s (the client's live view)
    const line = pyjson({ upload: { bps: Math.floor(((this.out - was) * 8) / Math.max(0.001, (now - at) / 1000)),
                                    viewers: this.seated().length,
                                    acked: Math.floor(((this.acked - had) * 8) / Math.max(0.001, (now - hadAt) / 1000)) } });
    for (const d of desks) this.send(d, line);
  }

  // the chat

  say(name: string, text: string, host = false, who = 0, queued = false) {
    this.meta.chatId++;
    const id = this.meta.chatId;
    const line = pyjson({ chat: { id, name, text, host, who, queued, at: Date.now() } });
    this.chat.push([id, line]);
    this.chat = this.chat.slice(-CHAT_KEPT);
    this.saveMeta();
    this.saveChat();
    this.broadcast(line);
  }

  /** A note kept and told to everyone; `page`, the page it was signed as with that page's key (proven, 11/22/2026). */
  note(name: string, text: string, who: number, device: string, page = "") {
    this.meta.noteId = (this.meta.noteId || 0) + 1;
    const id = this.meta.noteId;
    const line = pyjson({ note: { id, name, text, who, at: Date.now(), ...(page ? { proven: true, page } : {}) } });
    this.notes.push([id, line, device]);
    this.notes = this.notes.slice(-NOTES_KEPT);
    this.saveMeta();
    this.saveNotes();
    this.broadcast(line);
    void this.badgesBump("notes"); // (badges.ts: notes left, ever)
  }

  /** A note signed as a page (11/22/2026, Jace: "allow for inputting your key in the register just like you can in the
   *  aether… with a way of showing it's actually you rather than someone impersonating you, but still allow for anyone
   *  to type there"; docs/protocol.md "The register"): `as`, the page's name as its owner writes it, and `key`, its key,
   *  checked by that page's own channel as the aether checks one (its wrong keys counted against the sender's address
   *  there, WRONG_KEYS a minute). Once right, the socket keeps which page it proved (by the name's and key's hash), so
   *  its next notes as that page aren't checked again. Kept marked proven, under the name as written. Wrong, or not a
   *  page's name: the note goes nowhere and only that socket hears {"note_refused": {"code", "why"}}, the codes the
   *  aether's (4001, 4003, 4029; 1013 to try again). A ban holds on to the page it signed as, too (fromViewer's ban). */
  async noteAs(ws: WebSocket, text: string, as: unknown, key: unknown, tend?: unknown): Promise<void> {
    const name = oneLine(as, NAME_MAX), form = channelForm(name), k = typeof key === "string" ? key : "";
    let no: [number, string] | null = null, page = "";
    if (!name || !form) no = [4002, "a page's name, to sign as it"];
    else if (typeof tend === "string" && !k) {
      // (its owner on their own page, opened from the plugin's Edit my page: the tending token it handed in with the key
      // (POST /tend) stands for the key, here and only for this page's own name; 11/22/2026)
      let mine = false;
      try { mine = (await this.pageOf(form)) === this.name; } catch { no = [1013, "the relay couldn't check the name: try again"]; }
      if (!no && !(mine && (await this.tendUntil(tend)))) no = [4003, "this link to tend the chat has run out: open it again from the plugin"];
      if (!no) page = this.name;
    }
    else if (k.length < 8 || k.length > NOTE_KEY_MAX) no = [4001, "a transmit key needs at least 8 characters"];
    const kh = no || page ? "" : await this.hash(form + "\n" + k);
    let a = this.att(ws);
    if (no || page) { /* refused, or the owner's token */ }
    else if (a.signer && a.signer.kh === kh) page = a.signer.page;
    else [no, page] = await this.signer(form, k, a.ip || "");
    if (ws.readyState !== OPEN) return;
    a = this.att(ws);
    if (no) { this.send(ws, pyjson({ note_refused: { code: no[0], why: no[1] } })); return; }
    if (kh && (!a.signer || a.signer.kh !== kh)) { a.signer = { kh, page }; this.keep(ws, a); }
    // (banned while the key was being checked, or the page itself banned here)
    if (this.isBlocked(a) || this.meta.blocked.includes("c:" + page)) return;
    this.note(name, text, a.who || 0, a.device || "", page);
  }

  /** Whose page a name is (the Directory's, as the aether asks it) and whether `key` is its key, checked by its own
   *  channel (here, when it's this one): why not (checkKey's reasons), and the page. */
  async signer(form: string, key: string, ip: string): Promise<[[number, string] | null, string]> {
    let page: string | null = null;
    try {
      page = await this.pageOf(form);
    } catch {
      return [[1013, "the relay couldn't check the key: try again"], ""];
    }
    if (!page) return [[4003, "no page by that name"], ""];
    if (page === this.name) return [await this.checkKey(key, ip), page];
    try {
      const r = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(page)).fetch(new Request(
        "https://channel/_key?key=" + encodeURIComponent(key), { headers: { "x-channel": page, "cf-connecting-ip": ip } }));
      return [((await r.json()) as { no: [number, string] | null }).no, page];
    } catch {
      return [[1013, "the relay couldn't check the key: try again"], ""];
    }
  }

  /** The page a name is, in a channel's form (case and spaces aside, and an old flat channel's too): the Directory's
   *  /taken, as the aether asks it; null for none. Throws when the Directory can't be asked. */
  async pageOf(form: string): Promise<string | null> {
    if (!form) return null;
    const t = (await (await this.dir().fetch("https://dir/taken?name=" + encodeURIComponent(form))).json()) as { taken: boolean; channel?: string | null };
    return t.taken && t.channel ? t.channel : null;
  }

  /** An unsigned note (11/22/2026, Jace: "make the register work like the aether"; docs/protocol.md "The register"):
   *  under a page's name, refused as the aether refuses that name to a visitor, 4009 "that name belongs to an
   *  outstation", only to that socket ({"note_refused"}), nothing kept; with the page's key it goes signed (noteAs).
   *  Any other name is anyone's, as before. The Directory's asked once a note (counted towards NOTE_BURST, as a signed
   *  note's check is), and a name found no page's isn't asked again for that socket for NOTE_FREE_MS. */
  async noteOpen(ws: WebSocket, text: string, name: string): Promise<void> {
    const form = channelForm(name);
    let a = this.att(ws);
    if (form && !(a.free && a.free.form === form && Date.now() - a.free.at < NOTE_FREE_MS)) {
      let page: string | null;
      try {
        page = await this.pageOf(form);
      } catch {
        this.send(ws, pyjson({ note_refused: { code: 1013, why: "the relay couldn't check the name: try again" } }));
        return;
      }
      if (ws.readyState !== OPEN) return;
      if (page) { this.send(ws, pyjson({ note_refused: { code: 4009, why: "that name belongs to an outstation" } })); return; }
      a = this.att(ws);
      a.free = { form, at: Date.now() };
      this.keep(ws, a);
    }
    a = this.att(ws);
    if (this.isBlocked(a)) return; // (banned while the name was being looked up)
    this.note(name, text, a.who || 0, a.device || "");
  }

  unnote(id: number) {
    const before = this.notes.length;
    this.notes = this.notes.filter(([i]) => i !== id);
    if (this.notes.length !== before) {
      this.saveNotes();
      this.broadcast(pyjson({ unnote: id }));
    }
  }

  unsay(id: number) {
    const before = this.chat.length;
    this.chat = this.chat.filter(([i]) => i !== id);
    if (this.chat.length !== before) {
      this.saveChat();
      this.broadcast(pyjson({ unsay: id }));
    }
  }

  isBlocked(a: Att): boolean {
    return this.meta.blocked.includes("w:" + a.who) || (!!a.device && this.meta.blocked.includes("d:" + a.device));
  }

  fromViewer(ws: WebSocket, a: Att, msg: string) {
    let m: any;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== "object" || Array.isArray(m)) return;
    const now = Date.now();
    if (typeof m.got === "number" && Number.isFinite(m.got)) {
      const f = this.flowOf(ws);
      if (m.got > f.got) this.acked += m.got - f.got;
      f.got = m.got;
      if (f.got > f.sent) f.sent = f.got; // (the object slept and woke since: start the count again from theirs)
      return;
    }
    if (m.hello && typeof m.hello === "object") {
      const dev = m.hello.device;
      if (typeof dev === "string" && dev.length >= 8 && dev.length <= 64 && !a.device) a.device = dev;
      const name = oneLine(m.hello.name, NAME_MAX);
      a.name = name && !this.meta.hostNames.includes(name.toLowerCase()) ? name : "visitor";
      this.keep(ws, a);
      this.tellWatching();
      return;
    }
    // in line for a seat: chat and votes all the same; pings only once seated, with a frame to point at
    if (!a.seated && "ping" in m) return;
    const blocked = this.isBlocked(a);
    if ("note" in m) {
      // (the register, 11/17/2026: a note signed on the page, NOTE_BURST a NOTE_WINDOW at most; never while banned)
      // (as the aether's lines are, 11/17/2026: up to AETHER_ROWS rows of AETHER_WIDTH, so a drawing signs it whole;
      // one line of the chat's had made Jace's ASCII dog one row, cut off at 300)
      const text = aetherText(m.note);
      const notes = (a.notes || []).filter((t) => now - t <= NOTE_WINDOW);
      if (!text || blocked || notes.length >= NOTE_BURST) { a.notes = notes; this.keep(ws, a); return; }
      notes.push(now);
      a.notes = notes;
      this.keep(ws, a);
      // (signed as a page, with its key: proven, 11/22/2026. Counted above as any note is, so a socket asks for a key's
      // check NOTE_BURST times a NOTE_WINDOW at most, right or wrong)
      if ("as" in m || "key" in m || "tend" in m) return this.noteAs(ws, text, m.as, m.key, m.tend);
      // (unsigned, under a page's name: refused, as the aether refuses it, 11/22/2026, Jace: "make the register work like
      // the aether"; noteOpen)
      const name = a.name || NOBODY;
      if (name !== NOBODY) return this.noteOpen(ws, text, name);
      this.note(name, text, a.who || 0, a.device || "");
      return;
    }
    if ("say" in m) {
      const text = oneLine(m.say, SAY_MAX);
      const says = (a.says || []).filter((t) => now - t <= SAY_WINDOW);
      if (!text || blocked || this.meta.chatOff || says.length >= SAY_BURST) {
        a.says = says;
        this.keep(ws, a);
        return;
      }
      says.push(now);
      a.says = says;
      this.keep(ws, a);
      this.say(a.name || "visitor", text, false, a.who, !a.seated);
    } else if (m.vote && typeof m.vote === "object") {
      const p = this.poll, pick = m.vote.pick;
      if (p && p.open && m.vote.poll === p.id && Number.isInteger(pick) && pick >= 0 && pick < p.options.length) {
        p.votes[a.device || "who:" + a.who] = pick;
        this.savePoll();
        this.tellPoll();
      }
    } else if (m.signal === true) {
      // the signal button: a ✼ over everyone's frame (and a count in the client), once a second at most
      if (blocked || now - (a.lastSignal || 0) < SIGNAL_EVERY) return;
      a.lastSignal = now;
      this.keep(ws, a);
      this.broadcast(pyjson({ signal: { name: a.name || "visitor", who: a.who } }));
    } else if (m.guess && typeof m.guess === "object") {
      const g = this.guess, kc = m.guess.kc;
      if (!g || !g.open || m.guess.id !== g.id || blocked || !Number.isInteger(kc)) return;
      const nowKc = this.nowKc(g.boss) || 0;
      if (!(nowKc < kc && kc <= nowKc + 100000)) return; // (a kill still to come)
      g.guesses[a.device || "who:" + a.who] = { kc, name: a.name || "visitor" };
      this.saveGuess();
      this.tellGuess();
    } else if (m.ping && typeof m.ping === "object") {
      const { x, y } = m.ping;
      const ok = (c: unknown) => typeof c === "number" && c >= 0 && c <= 1;
      if (blocked || this.meta.pingsOff || now - (a.lastPing || 0) < PING_EVERY || !ok(x) || !ok(y)) return;
      a.lastPing = now;
      this.keep(ws, a);
      this.broadcast(pyjson({ ping: { x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4,
                                      name: a.name || "visitor", who: a.who, at: now } }));
    }
  }

  fromDesk(host: string, msg: string, ws?: WebSocket) {
    let m: any;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== "object" || Array.isArray(m)) return;
    if ("dm" in m && ws) {
      this.ctx.waitUntil(this.sendDm(ws, host, m.dm));
    } else if ("say" in m) {
      const text = oneLine(m.say, SAY_MAX * 2);
      if (text) this.say(host, text, true);
    } else if (Number.isInteger(m.hide)) {
      this.unsay(m.hide);
    } else if (Number.isInteger(m.hide_note)) {
      this.unnote(m.hide_note);
    } else if (Number.isInteger(m.block) || Number.isInteger(m.unblock)) {
      const who = Number.isInteger(m.block) ? m.block : m.unblock;
      const tags = new Set(["w:" + who]);
      for (const v of this.sockets("watch")) {
        const va = this.att(v);
        if (va.who === who && va.device) tags.add("d:" + va.device);
      }
      if ("block" in m) this.meta.blocked = [...new Set([...this.meta.blocked, ...tags])];
      else this.meta.blocked = this.meta.blocked.filter((t) => !tags.has(t));
      this.saveMeta();
    } else if (m.poll && typeof m.poll === "object") {
      const p = m.poll;
      const question = oneLine(p.question, 120);
      const options = (Array.isArray(p.options) ? p.options : [])
        .filter((o: unknown) => typeof o === "string").map((o: string) => oneLine(o, 60))
        .filter((o: string) => o).slice(0, POLL_OPTIONS[1]);
      if (options.length < POLL_OPTIONS[0]) return;
      let seconds = parseInt(p.seconds ?? 60);
      if (!Number.isFinite(seconds)) seconds = 60;
      const least = parseFloat(this.env.POLL_MIN_SECONDS || "") || POLL_SECONDS[0];
      seconds = Math.max(least, Math.min(POLL_SECONDS[1], seconds));
      this.meta.pollId++;
      this.saveMeta();
      this.poll = { id: this.meta.pollId, question, options, votes: {}, ends: Date.now() + seconds * 1000, open: true };
      this.savePoll();
      this.tellPoll();
      this.schedule();
    } else if (m.poll_close && this.poll && this.poll.open) {
      this.closePoll();
    } else if (Number.isInteger(m.ban)) {
      // banned: blocked (their device too), and every line of theirs taken back off everyone's page
      const who = m.ban as number;
      const tags = new Set(["w:" + who]);
      let name = "";
      for (const v of this.sockets("watch")) {
        const va = this.att(v);
        if (va.who === who) {
          if (va.device) tags.add("d:" + va.device);
          name = va.name || name;
        }
      }
      name = name || this.lastName(who) || "visitor";
      // (the register's notes are kept for days: the device each came from holds the ban after their socket's gone; and
      // a note signed as a page, the page, so it can't sign here again from another device, 11/22/2026)
      for (const [, line, dev] of this.notes) {
        const n = JSON.parse(line).note;
        if (n.who !== who) continue;
        if (dev) tags.add("d:" + dev);
        if (n.page) tags.add("c:" + n.page);
      }
      this.meta.blocked = [...new Set([...this.meta.blocked, ...tags])];
      this.meta.bans = [...(this.meta.bans || []).filter((b) => b.who !== who), { who, name, tags: [...tags] }];
      this.saveMeta();
      for (const [id] of this.chat.filter(([, line]) => JSON.parse(line).chat.who === who)) this.unsay(id);
      for (const [id] of this.notes.filter(([, line]) => JSON.parse(line).note.who === who)) this.unnote(id);
      this.tellBanned();
    } else if (Number.isInteger(m.unban)) {
      const gone = (this.meta.bans || []).find((b) => b.who === m.unban);
      const tags = new Set(gone ? gone.tags : ["w:" + m.unban]);
      this.meta.blocked = this.meta.blocked.filter((t) => !tags.has(t));
      this.meta.bans = (this.meta.bans || []).filter((b) => b.who !== m.unban);
      this.saveMeta();
      this.tellBanned();
    } else if (m.guess_open && typeof m.guess_open === "object") {
      const boss = oneLine(m.guess_open.boss, 40);
      if (!boss) return;
      this.meta.guessId = (this.meta.guessId || 0) + 1;
      this.saveMeta();
      this.guess = { id: this.meta.guessId, boss, what: oneLine(m.guess_open.what, 60) || "the next good drop", open: true, guesses: {} };
      this.saveGuess();
      this.tellGuess();
    } else if (m.guess_close && this.guess && this.guess.open) {
      this.guess.open = false; // (no more guesses; still waiting for the drop)
      this.saveGuess();
      this.tellGuess();
    } else if (m.guess_drop && this.guess && !this.guess.result) {
      this.decideGuess(this.nowKc(this.guess.boss), oneLine(typeof m.item === "string" ? m.item : "", 60));
    } else if (m.guess_off && this.guess) {
      const gone = this.guess.id;
      this.guess = null;
      this.saveGuess();
      this.broadcast(pyjson({ guess_gone: gone }));
    } else if (Number.isInteger(m.guess_min_value) && m.guess_min_value >= 0) {
      this.meta.guessMin = m.guess_min_value;
      this.saveMeta();
    } else if (typeof m.pings === "boolean") {
      if (!m.pings !== !!this.meta.pingsOff) {
        this.meta.pingsOff = !m.pings;
        this.saveMeta();
        this.tellViewers();
      }
    } else if (typeof m.chat_on === "boolean") {
      // (11/05/2026, Jace: "add ability to toggle chat off")
      if (!m.chat_on !== !!this.meta.chatOff) {
        this.meta.chatOff = !m.chat_on;
        this.saveMeta();
        this.tellViewers();
      }
    } else if (typeof m.title === "string") {
      // the broadcast's title (11/06/2026): one line, TITLE_MAX long; every status line carries it
      const title = oneLine(m.title, TITLE_MAX);
      if (title !== (this.meta.title || "")) {
        this.meta.title = title;
        this.saveMeta();
        this.tellViewers();
      }
    } else if (Number.isInteger(m.cap) && m.cap >= 0 && m.cap <= 10_000) {
      // (an addition to relay.py's protocol: the channel's own cap on viewers, from the client's settings)
      this.meta.cap = m.cap;
      this.saveMeta();
      this.seatWaiting();
      this.tellViewers();
    }
  }

  pollLine(): string {
    const p = this.poll!;
    const counts = p.options.map(() => 0);
    for (const pick of Object.values(p.votes)) counts[pick]++;
    return pyjson({ poll: { id: p.id, question: p.question, options: p.options, counts, open: p.open,
                            left: p.open ? Math.max(0, Math.round((p.ends - Date.now()) / 1000)) : 0 } });
  }

  tellPoll() { if (this.poll) this.broadcast(this.pollLine()); }

  // the drop guesses: he opens a round for a boss, and viewers guess the kill count the next good drop lands on (one
  // guess a device). Dink's kill counts keep the count; a drop from that boss worth guess_min_value, or his "it
  // dropped", decides it, the closest guess winning. (relay.py's, the same.)
  nowKc(boss: string): number | null {
    const got = (this.meta.kc || {})[String(boss).toLowerCase()];
    return got ? got[1] : null;
  }

  guessLine(): string {
    const g = this.guess!;
    return pyjson({ guess: { id: g.id, boss: g.boss, what: g.what, open: g.open, kc: this.nowKc(g.boss),
                             count: Object.keys(g.guesses).length,
                             result: g.result ? { kc: g.result.kc, item: g.result.item, winners: g.result.winners, off: g.result.off } : null } });
  }

  tellGuess() { if (this.guess) this.broadcast(this.guessLine()); }

  decideGuess(kc: number | null, item: string) {
    const g = this.guess;
    if (!g || g.result) return;
    const picks = kc === null ? [] : Object.values(g.guesses).map((v) => ({ off: Math.abs(v.kc - kc), name: v.name }));
    const best = picks.length ? Math.min(...picks.map((p) => p.off)) : null;
    const winners = best === null ? [] : [...new Set(picks.filter((p) => p.off === best).map((p) => p.name))].sort();
    g.open = false;
    g.result = { kc, item, winners, off: best, at: Date.now() };
    this.saveGuess();
    this.tellGuess();
    if (winners.length) {
      this.say("✼", `${item || "the drop"} at kill ${kc}: ${winners.join(", ")} guessed closest (${best} off)`, true);
    }
    this.schedule();
  }

  // Dink's kill counts and loot, for the guesses: the count kept per boss, and a big enough drop deciding the round
  dinkCounts(p: any) {
    if (!p || typeof p !== "object") return;
    const extra = p.extra && typeof p.extra === "object" ? p.extra : {};
    if (p.type === "KILL_COUNT") {
      const boss = String(extra.boss || "").trim(), count = parseInt(extra.count) || 0;
      if (boss && count > 0) {
        this.meta.kc = { ...(this.meta.kc || {}), [boss.toLowerCase()]: [boss, count] };
        this.saveMeta();
        if (this.guess && this.guess.boss.toLowerCase() === boss.toLowerCase()) this.tellGuess();
      }
    } else if (p.type === "LOOT" && this.guess && !this.guess.result) {
      const source = String(extra.source || "").trim().toLowerCase();
      if (source !== this.guess.boss.toLowerCase()) return;
      const least = this.meta.guessMin ?? GUESS_MIN_VALUE;
      let best: [number, string] | null = null;
      for (const i of Array.isArray(extra.items) ? extra.items : []) {
        const worth = (parseInt(i?.quantity) || 0) * (parseInt(i?.priceEach) || 0);
        if (worth >= least && (!best || worth > best[0])) best = [worth, String(i?.name || "a drop")];
      }
      if (best) {
        const kc = Number.isInteger(parseInt(extra.killCount)) ? parseInt(extra.killCount) : this.nowKc(source);
        this.decideGuess(kc, best[1]);
      }
    }
  }

  closePoll() {
    this.poll!.open = false;
    this.poll!.closed = Date.now();
    this.savePoll();
    this.tellPoll();
    this.schedule();
  }

  pollKept(): number { return (parseFloat(this.env.POLL_KEPT_SECONDS || "") * 1000) || POLL_KEPT; }

  // the poll's ending and its going, by alarm (an alarm outlasts a sleep)
  guessKept(): number { return (parseFloat(this.env.POLL_KEPT_SECONDS || "") * 1000) || GUESS_KEPT; }

  schedule() {
    const due: number[] = [];
    const p = this.poll, g = this.guess;
    if (p) due.push(p.open ? p.ends : (p.closed || 0) + this.pollKept());
    if (g && g.result) due.push(g.result.at + this.guessKept());
    due.push(...this.witDue());
    if (this.cardDue) due.push(this.cardDue); // (a Discord post waiting for its picture: discord.ts, "The picture")
    if (due.length) this.ctx.storage.setAlarm(Math.min(...due));
  }

  async alarm() {
    const p = this.poll, g = this.guess, now = Date.now();
    if (p && p.open && now >= p.ends - 5) this.closePoll();
    else if (p && !p.open && now >= (p.closed || 0) + this.pollKept() - 5) {
      this.poll = null;
      this.savePoll();
      this.broadcast(pyjson({ poll_gone: p.id }));
    }
    if (g && g.result && now >= g.result.at + this.guessKept() - 5) {
      this.guess = null;
      this.saveGuess();
      this.broadcast(pyjson({ guess_gone: g.id }));
    }
    if (this.witDue().some((t) => now >= t - 5)) await this.witnessCheck();
    await this.cardsDue(now);
    this.schedule();
  }

  // proving the name from the game itself (11/15/2026; witness.ts, docs/protocol.md "Proving a name"), for each party:
  // "" the page's holder (what the plugin sends on its key), or a challenger (11/15/2026, "Taking a name back"), by
  // its key's hash, whose plugin's messages feed only its own proof

  saveWit() { this.ctx.storage.put("witness", this.wit); this.ctx.storage.put("cwit", this.cwit); }

  /** A party's proof state. */
  witOf(party: string): Wit { return party ? (this.cwit[party] ??= {}) : this.wit; }

  /** A party's name and skills as its plugin last said them: the page's kept state for the holder, else its own. */
  witSaid(party: string): { name?: unknown; skills?: unknown } {
    return party ? (this.cwit[party]?.said || {}) : { name: this.game.kept.name, skills: this.game.kept.skills };
  }

  /** Whether a party's proof is still to be made: the page unproven, and (a challenger) still one. */
  witOpen(party: string): boolean {
    if (!this.meta.unproven || this.meta.proven) return false;
    return !party || (this.meta.challengers || []).some((c) => c.keyHash === party);
  }

  /** The holder's game message, for the proof (its logout, once the message is taken: fromGame). */
  witnessGame(fields: Fields) { this.witStart("", fields); }
  witnessOff() { this.witOff(""); }

  /** A party's game message: the name it's logged in as (only the page's own counts) and each skill's experience as
   *  it changes; a look is due WITNESS_LOOK after the last change. */
  witStart(party: string, fields: Fields) {
    if (!this.witOpen(party) || fields.off === true) return;
    const w = this.witOf(party);
    const n = typeof fields.name === "string" ? fields.name : this.witSaid(party).name;
    if (typeof n !== "string" || !nameFits(n, this.name)) return;
    if (w.name !== n) { w.name = n; w.seen = {}; }
    if (!fields.skills) return;
    const seen = (w.seen ??= {});
    if (noteSaid(seen, reported(fields.skills), Date.now())) {
      w.look = Date.now() + this.witnessLook();
      this.saveWit();
      this.schedule();
    }
  }

  /** A look, while they're logged in: what the hiscores don't show yet is hidden, and the side tab is told whether
   *  logging out now would prove it. (11/17/2026: a post's look is taken at once, postGame; the socket's still
   *  WITNESS_LOOK after its last change.) Left due if the hiscores can't be read, so the alarm tries again. */
  async witLook(party: string) {
    const w = this.witOf(party);
    if (!w.look || !w.name || !w.seen || !this.witOpen(party)) { w.look = undefined; return; }
    const at = Date.now();
    const h = await readXp(w.name, true, this.env.LOOKUP_UPSTREAM || null, USER_AGENT).catch(() => null);
    if (!w.seen) return;
    if (!h) { w.last = "the hiscores couldn't be read just now; trying again in a minute"; w.look = Math.max(w.look || 0, Date.now() + 60_000); return; }
    w.look = undefined;
    noteLook(w.seen, h, at);
    const hidden = Object.values(w.seen).filter((v) => v.hidden).length;
    w.last = hidden ? `ready: ${hidden} skill${hidden > 1 ? "s" : ""} gained that the hiscores don't have yet. Log out now, without`
      + " gaining more experience, and it's checked within a few minutes"
      : "nothing in this update is new to the hiscores yet: gain some experience, stop, then press Update my page";
  }

  witnessLook(): number {
    const t = parseFloat(this.env.WITNESS_LOOK_S || "");
    return t > 0 ? t * 1000 : WITNESS_LOOK;
  }

  /** A party logged out (or its plugin's gone): its hidden figures are claimed, and asked of the hiscores after a while. */
  async witOff(party: string) {
    const w = this.witOf(party);
    if (!this.witOpen(party) || !w.name || !w.seen) return;
    const claims = claimsFrom(w.seen), n = Object.keys(claims).length;
    const keep = party ? { said: w.said } : {};
    // (11/17/2026: each way it can end said apart, with what to do; the agent's read of two friends left unproven)
    const again = "gain some experience, stop, press Update my page, then log out once the side tab says ready";
    const last = n ? `logged out: ${n} skill${n > 1 ? "s" : ""} gained that the hiscores didn't have yet; asking them in a minute`
      : w.look ? "logged out before the hiscores were looked at: next time, wait a minute after your last experience (or, with"
        + " the Hub's plugin, till the side tab says ready) before logging out"
      : Object.keys(w.seen).length ? "logged out with nothing new to the hiscores in what your page last heard: " + again
      : "no update reached your page while you played: " + again;
    const next: Wit = n ? { ...keep, name: w.name, claims, tries: 0, next: Date.now() + this.witnessWait(0), last } : { ...keep, last };
    if (party) { if (this.witOpen(party)) this.cwit[party] = next; } else this.wit = next;
    this.saveWit();
    this.schedule();
  }

  witnessWait(i: number): number {
    const t = parseFloat(this.env.WITNESS_WAIT_S || "");
    return t > 0 ? t * 1000 : WITNESS_WAITS[Math.min(i, WITNESS_WAITS.length - 1)];
  }

  /** The parties' next looks and asks, for the alarm. */
  witDue(): number[] {
    const out: number[] = [];
    for (const w of [this.wit, ...Object.values(this.cwit)]) {
      if (w.look) out.push(w.look);
      if (w.claims && w.next) out.push(w.next);
    }
    return out;
  }

  /** Every party whose ask is due: the hiscores asked again; a claim found there exactly proves it, one not there yet
   *  is asked again later. */
  async witnessCheck() {
    const now = Date.now();
    for (const party of ["", ...Object.keys(this.cwit)]) {
      const w = this.witOf(party);
      if (w.look && now >= w.look - 5) await this.witLook(party);
      if (!w.claims || !w.next || now < w.next - 5) continue;
      if (!w.name || !this.witOpen(party)) { this.witClear(party); continue; }
      const h1 = await readXp(w.name, true, this.env.LOOKUP_UPSTREAM || null, USER_AGENT).catch(() => null);
      const said = h1 ? judge(w.claims, h1) : "wait";
      if (said === "proven" && this.witOpen(party)) { this.witProven(party); return; }
      if (said === "wait" && (w.tries || 0) + 1 < WITNESS_WAITS.length) {
        Object.assign(w, { tries: (w.tries || 0) + 1, next: Date.now() + this.witnessWait((w.tries || 0) + 1),
                           last: h1 ? "the hiscores haven't caught up yet; asking again later" : "the hiscores couldn't be read; asking again later" });
      } else {
        this.witClear(party);
        this.witOf(party).last = said === "no" ? "the hiscores went past what your page last heard: you gained experience after"
          + " your last update (or played somewhere else since). Next time: gain some, stop, press Update my page, then log out"
          + " once the side tab says ready"
          : "the hiscores never showed what was claimed: gain some experience, stop, press Update my page, then log out once"
          + " the side tab says ready";
      }
    }
    this.saveWit();
  }

  witClear(party: string) {
    if (party) { if (this.cwit[party]) this.cwit[party] = { said: this.cwit[party].said, last: this.cwit[party].last }; }
    else this.wit = { last: this.wit.last };
  }

  /** A party proven. The holder: the page is theirs, and every challenge is dropped. A challenger: the name is taken
   *  back (11/15/2026, Jace: "a proven player's claim replaces an unproven holder, and that holder's key stops
   *  working"): its key becomes the page's, the holder's stops, what the holder's plugin sent goes, and the
   *  challenger's plugin is told to come again (4012), when its key opens the page as the holder's. */
  witProven(party: string) {
    const ch = party ? (this.meta.challengers || []).find((c) => c.keyHash === party) : null;
    if (party && !ch) return;
    this.meta.proven = { at: Date.now(), ...((ch ? ch.account : this.meta.account) ? { account: ch ? ch.account : this.meta.account } : {}) };
    delete this.meta.unproven;
    delete this.meta.challengers;
    this.wit = {};
    this.cwit = {};
    if (ch) {
      this.meta.keyHash = ch.keyHash;
      if (ch.account) this.meta.account = ch.account; else delete this.meta.account;
      // (the holder's links to tend the chat go with their key: 11/16/2026, the review's second pass)
      delete this.meta.tends;
      delete this.meta.edits;
      for (const role of ["transmit", "desk", "sound", "game", "tend"] as Role[]) {
        for (const ws of this.sockets(role)) this.close(ws, 4003, "this name was proven by another: its key no longer opens it");
      }
      this.clearGame();
      this.offAir();
    }
    for (const ws of this.sockets("prove")) {
      const a = this.att(ws);
      if (ch && a.prover === party) this.close(ws, 4012, "proven: this page is yours now; connect again");
      else this.close(ws, 4003, "this name was proven by another");
    }
    this.saveMeta();
    this.saveWit();
  }

  // a challenger's plugin (11/15/2026; docs/protocol.md "Taking a name back"): its {"game"} messages kept only for its
  // own proof, never on the page or to anyone watching

  fromProve(ws: WebSocket, a: Att, msg: string) {
    if (ws.readyState !== OPEN || !a.prover) return;
    const now = Date.now(), read = (this.gameReads.get(ws) || []).filter((t) => now - t < 1000);
    this.gameReads.set(ws, read);
    if (read.length >= GAME_A_SECOND || msg.length > GAME_MESSAGE) return;
    read.push(now);
    let m: any;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== "object" || !m.game || typeof m.game !== "object" || Array.isArray(m.game)) return;
    const fields = gameFields(m.game), party = a.prover;
    if (!this.witOpen(party)) return;
    this.witStart(party, fields);
    const w = this.witOf(party);
    w.said = { ...(w.said || {}), ...(typeof fields.name === "string" ? { name: fields.name } : {}), ...(fields.skills ? { skills: fields.skills } : {}) };
    if (fields.off === true) this.witOff(party);
  }

  // Dink (a fallback: the client normally takes Dink's posts itself and sends reports as the transmitter)

  dinkSeen = new Map<string, number>(); // a Dink post -> when: the same one again within 10 s is dropped

  // (fromPlugin, 11/15/2026: the Outside plugin's own reports. Till 11/17/2026 they were dropped while the outstation
  // transmitted, as Dink's came through it then; since the Dink trim the outstation passes nothing on, so they're kept)
  async dink(request: Request, key: string, ip: string, fromPlugin = false): Promise<Response> {
    const no = await this.checkKey(key, ip);
    if (no) return new Response(null, { status: 403 });
    void fromPlugin;
    const payload = await dinkPayload(request);
    // (an outstation from before v0.2.0 passing Dink's posts on, trimmed, with its own "at" and without the region the
    // Wilderness is told by: dropped, as it can't be checked; Dink's own posts never carry "at". 11/17/2026, the review
    // before v0.2.0. The player's Dink pointed at the page itself, by the plugin's Copy my address for Dink, reports all)
    if (payload && typeof payload === "object" && typeof (payload as any).at === "number" && (payload as any).regionId === undefined) {
      return new Response(null, { status: 204 });
    }
    // (Dink posts each event once to each address it lists: listed twice, every event came twice)
    const now = Date.now(), seen = JSON.stringify(payload);
    for (const [k, t] of this.dinkSeen) if (now - t > 10_000) this.dinkSeen.delete(k);
    if (this.dinkSeen.has(seen)) return new Response(null, { status: 204 });
    this.dinkSeen.set(seen, now);
    // (nothing from the Wilderness or PvP, whatever Dink sends: text.ts's dinkSafe; 11/16/2026)
    const report = dinkSafe(payload) ? dinkReport(payload) : null;
    if (report) this.deliver(pyjson({ report }));
    this.dinkCounts(payload);
    return new Response(null, { status: 204 });
  }

  // clips on the player's Outside page (clips.ts): the upload and the taking down (its key, or the keeper's: admin,
  // which index.ts has already let through), the list (its watch code, if it has one)

  clipsUploads: number[] = []; // (in memory: a sleep forgets, which only loosens it)

  async clipList(): Promise<Clip[]> {
    const all = await this.ctx.storage.list<Clip>({ prefix: "clip:" });
    const most = parseInt(this.env.CLIPS_MOST || "") || 20, days = parseFloat(this.env.CLIPS_DAYS || "") || 30;
    const { kept, gone } = trim([...all.values()], most, days);
    if (gone.length) await this.dropClips(gone);
    return kept;
  }

  async dropClips(gone: Clip[]) {
    await this.ctx.storage.delete(gone.map((c) => "clip:" + c.id));
    await this.env.CLIPS?.delete(gone.flatMap((c) => [fileKey(this.name, c.id, "mp4"), fileKey(this.name, c.id, "jpg")]));
    for (const c of gone) this.tellClip({ clip_gone: c.id });
  }

  tellClip(msg: object) {
    const line = pyjson(msg);
    for (const v of [...this.seated(), ...this.sockets("desk"), ...this.sockets("look")]) this.send(v, line);
  }

  async clips(request: Request, q: URLSearchParams, ip: string, admin: boolean): Promise<Response> {
    const id = q.get("id") || "";
    if (request.method === "GET") {
      if (!admin && this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
      return json({ clips: await this.clipList() });
    }
    if (!admin) {
      // (the page's owner, its key or, for taking one down or keeping it, the plugin's Edit my page link (a tending
      // token, as the fights take it; 11/21/2026, round nine, Jace: "if someone has clips on their profile, could just
      // right click them and delete them"); an upload still needs the key)
      const bearer = (request.headers.get("authorization") || "").startsWith("Bearer ");
      if (bearer && (request.method === "DELETE" || id)) {
        const own = await this.fightOwner(request, q, ip);
        if (own !== true) return json({ error: own ? own[1] : "the page's owner only" }, own ? own[0] : 403);
      } else {
        const no = await this.checkKey(q.get("key") || "", ip);
        if (no) return json({ error: no[1] }, 403);
      }
    }
    if (request.method === "DELETE") {
      if (!ID.test(id)) return json({ error: "which clip?" }, 400);
      const c = await this.ctx.storage.get<Clip>("clip:" + id);
      if (!c) return json({ error: "no such clip" }, 404);
      await this.dropClips([c]);
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (request.method !== "POST" || admin) return new Response(null, { status: 405 });
    if (id) {
      // kept for good, or let go again
      if (!ID.test(id)) return json({ error: "which clip?" }, 400);
      const c = await this.ctx.storage.get<Clip>("clip:" + id);
      if (!c) return json({ error: "no such clip" }, 404);
      const keep = q.get("keep") === "1";
      if (keep && !c.kept && (await this.clipList()).filter((x) => x.kept).length >= KEPT_MOST) {
        return json({ error: `${KEPT_MOST} kept at most: let one go first` }, 409);
      }
      if (keep) c.kept = true; else delete c.kept;
      await this.ctx.storage.put("clip:" + id, c);
      this.tellClip({ clip_kept: { id, kept: keep } });
      await this.clipList(); // (let go, the oldest past the most go now)
      return json({ id, kept: keep });
    }
    if (!this.env.CLIPS) return json({ error: "this relay doesn't keep clips" }, 503);
    const now = Date.now(), most = parseInt(this.env.CLIPS_AN_HOUR || "") || 30;
    this.clipsUploads = this.clipsUploads.filter((t) => now - t < 3_600_000);
    if (this.clipsUploads.length >= most) return json({ error: `${most} clips an hour at most: try again later` }, 429);
    const got = await readUpload(request);
    if (Array.isArray(got)) return json({ error: got[1] }, got[0]);
    this.clipsUploads.push(now);
    const clip: Clip = { id: newId(), ...got.meta };
    await this.env.CLIPS.put(fileKey(this.name, clip.id, "mp4"), got.clip, { httpMetadata: { contentType: "video/mp4" } });
    await this.env.CLIPS.put(fileKey(this.name, clip.id, "jpg"), got.strip, { httpMetadata: { contentType: "image/jpeg" } });
    await this.ctx.storage.put("clip:" + clip.id, clip);
    const kept = await this.clipList(); // (the oldest past the most go, and are told gone)
    if (kept.some((c) => c.id === clip.id)) this.tellClip({ clip });
    return json({ id: clip.id }, 201);
  }

  // Recorded fights on the player's page (fights.ts; 11/20/2026). The list in this object's storage ("fight:<id>"), the
  // files in the CLIPS bucket (fights/<channel>/<id>.jsonl.gz), every file served through here so one kept to themselves
  // stays theirs.

  fightsUploads: number[] = []; // (in memory: a sleep forgets, which only loosens it)
  discordTests: number[] = []; // the owner's Discord test messages lately (the same)
  momentsUploads: number[] = []; // (the same, for scene moments)

  /** The list, trimmed (kept for good, the featured one, each boss's best and a fight that filled a collection log
   *  slot stay: 11/21/2026 to 12/03/2026), each boss's best marked `best`. */
  async fightList(): Promise<Fight[]> {
    await this.fightTimes(); // (begun before any trim takes a fight's times)
    const all = [...(await this.ctx.storage.list<Fight>({ prefix: "fight:" })).values()];
    const { most, days } = fightNumbers(this.env);
    const { stay, gone } = trimFights(all, most, days, Date.now(), (await this.ctx.storage.get<string>("fightFeatured")) ?? null);
    if (gone.length) await this.dropFights(gone);
    // (the pictures past their days: 12/06/2026, fights.ts's CARD_DAYS)
    const cards = cardsToDrop(stay, Date.now(), (await this.ctx.storage.get<string>("fightFeatured")) ?? null);
    if (cards.length && this.env.CLIPS) {
      await this.env.CLIPS.delete(cards.map((f) => cardKey(this.name, f.id, f.card!.type || "png")));
      for (const f of cards) delete f.card;
      await this.ctx.storage.put(Object.fromEntries(cards.map((f) => ["fight:" + f.id, f])));
    }
    return markBest(stay);
  }

  /** The times' history (fights.ts, "The times' history"): begun, the first time it's asked for, from the times the
   *  fights on the page already had. */
  async fightTimes(): Promise<TimeEntry[]> {
    const had = await this.ctx.storage.get<TimeEntry[]>("fightTimes");
    if (had) return had;
    let h: TimeEntry[] = [];
    for (const f of (await this.ctx.storage.list<Fight>({ prefix: "fight:" })).values()) if (f.times?.length) h = historyPut(h, f);
    await this.ctx.storage.put("fightTimes", h);
    return h;
  }

  /** A fight as it now stands, or fights gone from the page, told to the Directory for the Array's fights (fights.ts,
   *  "The Array's fights"; 11/26/2026): it keeps only the ones shown to anyone and answers only with the open list's
   *  pages, so a fight kept to themselves, or a friends-only page's, is never on the front page. One lost is one less
   *  tile until that fight changes again. */
  tellFeed(body: { fight: Fight } | { gone: string[]; taken_down: boolean }) {
    if (!this.name) return;
    // (a glimpse isn't a boss fight: the front page's newest fights and each boss's counts leave it out; update 10)
    if ("fight" in body && body.fight.glimpse) return;
    // (a new fight's answer names the Array's other pages that fought its boss within the hour: playstyle.ts's neighbours)
    this.ctx.waitUntil(this.tellDirectory("/fights-feed", JSON.stringify({ channel: this.name, ...body })).then(async (r) => {
      if (!("fight" in body) || !r || r.status !== 200) return;
      const got = (await r.json().catch(() => null)) as { near?: unknown; first?: unknown } | null, near = got?.near;
      if (Array.isArray(near) && near.length) await this.playNear(body.fight, near);
      // (the first on the Array to put up a kill of this boss: the pathfinder's, 12/08/2026)
      if (got?.first === true) await this.badgesBump("first" as BadgeId);
    }, () => undefined));
  }

  /** A profile's one read (index.ts's pageRead): each [address, path, query] answered by this object's own fetch, its
   *  text kept; a body that isn't text is left out, for the page to ask itself. */
  async pageRead(name: string, ip: string, asked: unknown): Promise<Response> {
    if (this.movedTo && this.meta.keyHash === null) return json({ moved: this.movedTo }); // (move.ts: the page went there)
    const out: Record<string, { s: number; h: Record<string, string>; b: string }> = {};
    const allowed = new Set(["/_keep", "/_game", "/_emotes", "/_fights", "/_clips", "/_proof"]);
    for (const a of Array.isArray(asked) ? asked.slice(0, 40) : []) {
      if (!Array.isArray(a) || typeof a[0] !== "string" || !allowed.has(a[1]) || typeof a[2] !== "string" || (a[2] && !a[2].startsWith("?"))) continue;
      try {
        const r = await this.fetch(new Request("https://channel" + a[1] + a[2], { headers: { "x-channel": name, "cf-connecting-ip": ip } }));
        const type = r.headers.get("content-type") || "";
        if (!/json|text/.test(type) && r.status === 200) continue;
        out[a[0]] = { s: r.status, h: Object.fromEntries(r.headers), b: await r.text() };
      } catch { /* that one asked by the page itself */ }
    }
    return json(out);
  }

  /** Fights gone: trimmed (their times stay in the history, without their ids) or taken down (their times go too). */
  async dropFights(gone: Fight[], takenDown = false) {
    this.tellFeed({ gone: gone.map((f) => f.id), taken_down: takenDown }); // (trimmed: still counted on the front page)
    await this.ctx.storage.put("fightTimes", historyGone(await this.fightTimes(), gone.map((f) => f.id), takenDown));
    await this.ctx.storage.delete(gone.map((f) => "fight:" + f.id));
    // (their scene moments with them, and the page's featured fight if it was one: 11/21/2026)
    await this.env.CLIPS?.delete(gone.flatMap((f) => [fightKey(this.name, f.id), momentKey(this.name, f.id), recapKey(this.name, f.id), ...(f.card ? [cardKey(this.name, f.id, f.card.type || "png")] : [])]));
    const featured = await this.ctx.storage.get<string>("fightFeatured");
    if (featured && gone.some((f) => f.id === featured)) await this.ctx.storage.delete("fightFeatured");
  }

  /** Whether a request is the page's owner: a tending token (Authorization: Bearer) that's good, or the key (?key=).
   *  A key given and wrong is refused (checkKey counts it); none given is just not the owner. */
  async fightOwner(request: Request, q: URLSearchParams, ip: string): Promise<boolean | [number, string]> {
    const auth = request.headers.get("authorization") || "";
    if (auth.startsWith("Bearer ")) {
      if (await this.tendUntil(auth.slice(7).trim())) return true;
      return [403, "this link to your page has run out: open it again from the plugin"];
    }
    if (!q.has("key")) return false;
    const no = await this.checkKey(q.get("key") || "", ip);
    return no ? [403, no[1]] : true;
  }

  /** The keeper's restore (backup.ts): without confirm, what it would do; with it, the storage replaced by the day's. */
  async restoreFrom(day: string, confirm: boolean): Promise<Response> {
    let got: unknown;
    try { got = await backupRead(this.env, day, "channels/" + this.name + ".obk"); } catch (e) { return json({ error: "the backup didn't open: " + String(e) }, 500); }
    if (!got || typeof got !== "object") return json({ error: "no backup of " + this.name + " on " + day }, 404);
    const entries = got as Record<string, unknown>, now = await this.ctx.storage.list();
    const theirs = Object.keys(entries), gone = [...now.keys()].filter((k) => !(k in entries)), added = theirs.filter((k) => !now.has(k));
    const plan = { channel: this.name, day, keys: theirs.length, now: now.size, would_add: added.slice(0, 50), would_delete: gone.slice(0, 50) };
    if (!confirm) return json({ ...plan, done: false, how: "POST again with ?confirm=1 to replace this channel's storage with it" });
    const n = await restoreStorage(this.ctx.storage, entries);
    return json({ ...plan, done: true, written: n });
  }

  /** The owner's Discord webhook and what goes to it (discord.ts). */
  async discordSet(): Promise<DiscordSet> {
    return { ...DISCORD_NONE, ...((await this.ctx.storage.get<DiscordSet>("discord")) || {}) };
  }

  /** A webhook's posted list (update 11: each its own, by its id; update 10's one list is the first's until it has its own). */
  async hookPosted(url: string, first: boolean): Promise<string[]> {
    const own = await this.ctx.storage.get<string[]>("discordPosted:" + hookId(url));
    if (own || !first) return own || [];
    return (await this.ctx.storage.get<string[]>("discordPosted")) || [];
  }

  /** GET or POST /fights/<channel>?discord=1 (discord.ts): the owner's only. */
  async discordRoute(request: Request, q: URLSearchParams, owner: boolean): Promise<Response> {
    if (!owner) return json({ error: "only the page's own" }, 403);
    const had = await this.discordSet();
    const posted = async (s: DiscordSet) => {
      let n = 0;
      for (const [i, h] of hooksOf(s).entries()) n += (await this.hookPosted(h.url, i === 0)).length;
      return n;
    };
    const reveal = q.get("reveal") !== null ? Number(q.get("reveal")) : -1;
    if (request.method === "GET") return json({ discord: discordShown(had, await posted(had), reveal) });
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (q.get("test") === "1") {
      const hook = hooksOf(had)[Number(q.get("hook") || "0")];
      if (!hook) return json({ error: "paste a webhook first" }, 400);
      // (12/05/2026, the protection audit: a test message is the only post an owner sends at will, so at most
      // DISCORD_TESTS in DISCORD_TEST_WINDOW; in memory, which a sleep forgets, which only loosens it)
      const t = Date.now();
      this.discordTests = this.discordTests.filter((x) => t - x < DISCORD_TEST_WINDOW);
      if (this.discordTests.length >= DISCORD_TESTS) return json({ error: "a few tests at a time: try again in a few minutes" }, 429);
      this.discordTests.push(t);
      const sent = await this.discordSend(hook, discordMessage(this.shownName() || "", this.name, { id: "", foe: "", label: "", at: 0, ticks: 0, died: false, taken: 0, dealt: 0, size: 0, public: true, up: 0 }, "test"));
      return sent === true ? json({ ok: true }) : json({ error: sent }, 502);
    }
    const body = await request.json().catch(() => null);
    const next = discordAsked(had, body);
    if (Array.isArray(next)) return json({ error: next[1] }, next[0]);
    await this.ctx.storage.put("discord", next);
    // (a webhook taken away: its posted list with it; update 10's one list goes with the first it belonged to)
    const kept = new Set(hooksOf(next).map((h) => hookId(h.url)));
    const firstHad = hooksOf(had)[0];
    for (const h of hooksOf(had)) if (!kept.has(hookId(h.url))) await this.ctx.storage.delete("discordPosted:" + hookId(h.url));
    if (!firstHad || !kept.has(hookId(firstHad.url))) await this.ctx.storage.delete("discordPosted");
    else if (hooksOf(next)[0]?.url !== firstHad.url && !(await this.ctx.storage.get("discordPosted:" + hookId(firstHad.url)))) {
      // (the first moved down the list: update 10's list becomes its own)
      const old = await this.ctx.storage.get<string[]>("discordPosted");
      if (old) await this.ctx.storage.put("discordPosted:" + hookId(firstHad.url), old);
      await this.ctx.storage.delete("discordPosted");
    }
    return json({ discord: discordShown(next, await posted(next), reveal) });
  }

  /** A message to one of the owner's webhooks: true, or why not (a deleted webhook let go, its reason kept for Edit my
   *  page). */
  async discordSend(s: DiscordHook, message: Record<string, unknown>): Promise<true | string> {
    let r: Response;
    // (12/06/2026: the post's picture sent with it as its own file, so Discord keeps its own copy and ours can go after
    // CARD_DAYS (fights.ts); if it can't be read, the post links to ours as before, and that picture is kept for good)
    const body = await this.discordWithPicture(message);
    try {
      r = await fetch(s.url + "?wait=false", { method: "POST", ...(body instanceof FormData ? { body } : { headers: { "content-type": "application/json" }, body }),
                                               signal: AbortSignal.timeout(10_000) }); // (12/05/2026: never held open by a stalled answer)
    } catch {
      return "Discord didn't answer: try again";
    }
    if (r.ok) return true;
    if (r.status === 401 || r.status === 404) {
      const broken = "the webhook was deleted in Discord: paste a new one";
      const now = await this.discordSet();
      if (now.url === s.url) await this.ctx.storage.put("discord", { ...now, broken });
      else if (now.more?.some((h) => h.url === s.url)) await this.ctx.storage.put("discord", { ...now, more: now.more.map((h) => h.url === s.url ? { ...h, broken } : h) });
      return broken;
    }
    return r.status === 429 ? "Discord asked to wait: try again in a minute" : "Discord refused it (" + r.status + ")";
  }

  /** A post's body: with its fight's picture attached (multipart, the embed showing attachment://), or as JSON linking
   *  to ours, that picture then marked `linked` so it's never dropped. */
  async discordWithPicture(message: Record<string, unknown>): Promise<FormData | string> {
    const embeds = message.embeds as { image?: { url?: string } }[] | undefined;
    const m = /\/fights\/[^/]+\/([A-Za-z0-9_-]{22})\/card\.(gif|png)$/.exec(embeds?.[0]?.image?.url || "");
    if (!m) return JSON.stringify(message);
    const obj = this.env.CLIPS ? await this.env.CLIPS.get(cardKey(this.name, m[1], m[2] as "gif" | "png")).catch(() => null) : null;
    if (!obj) {
      const f = await this.ctx.storage.get<Fight>("fight:" + m[1]);
      if (f?.card && !f.card.linked) { f.card.linked = true; await this.ctx.storage.put("fight:" + f.id, f); }
      return JSON.stringify(message);
    }
    const name = "card." + m[2], form = new FormData();
    form.append("payload_json", JSON.stringify({ ...message, embeds: [{ ...embeds![0], image: { url: "attachment://" + name } }, ...embeds!.slice(1)],
                                                 attachments: [{ id: 0, filename: name }] }));
    form.append("files[0]", new Blob([await obj.arrayBuffer()], { type: "image/" + m[2] }), name);
    return form;
  }

  /** The fight to each of the owner's webhooks whose ticks what just happened to it meets, once each (discord.ts). In
   *  the background. */
  discordMaybe(f: Fight, why: DiscordWhy) {
    if (!this.name) return;
    this.ctx.waitUntil((async () => {
      const go: { hook: DiscordHook; reason: CardWaiting["reason"] }[] = [];
      for (const [i, hook] of hooksOf(await this.discordSet()).entries()) {
        const reason = discordReason(hook, f, why);
        if (!reason) continue;
        const posted = await this.hookPosted(hook.url, i === 0);
        if (posted.includes(f.id)) continue;
        // (before the send: never twice)
        await this.ctx.storage.put(i === 0 && !(await this.ctx.storage.get("discordPosted:" + hookId(hook.url))) ? "discordPosted" : "discordPosted:" + hookId(hook.url), postedPut(posted, f.id));
        go.push({ hook, reason });
      }
      if (!go.length) return;
      // (its moment drawn first, when it has one and the workflow can be asked: discord.ts, "The picture")
      if (f.moment && !f.card && this.env.CARD_DISPATCH && this.env.CLIPS && (await this.cardAsk(f, go[0].reason, go.map((g) => [hookId(g.hook.url), g.reason])))) return;
      for (const g of go) await this.discordSend(g.hook, discordMessage(this.shownName() || "", this.name, f, g.reason));
    })().catch(() => undefined));
  }

  /** The soonest a waiting post gives up on its picture (kept here for schedule(); the alarm is the record's). */
  cardDue = 0;
  cardWait(): number { return (parseFloat(this.env.CARD_WAIT_S || "") * 1000) || CARD_WAIT; }

  /** The workflow asked to draw a fight's moment, its post kept waiting for it: true, or false if GitHub refused (the
   *  post then goes at once). discord.ts, "The picture". */
  async cardAsk(f: Fight, reason: CardWaiting["reason"], hooks?: [string, CardWaiting["reason"]][]): Promise<boolean> {
    const words = cardWords(this.shownName() || "", this.name, f, reason);
    let r: Response;
    try {
      r = await fetch((this.env.CARD_API || "https://api.github.com") + "/repos/" + (this.env.CARD_REPO || "jhmcubed/outstation") + "/dispatches", {
        method: "POST",
        headers: { authorization: "Bearer " + this.env.CARD_DISPATCH, accept: "application/vnd.github+json", "user-agent": "outside-relay", "content-type": "application/json" },
        body: JSON.stringify({ event_type: "moment-card", client_payload: { channel: this.name, id: f.id, what: words.what, line: words.line, addr: "outside.wiki/" + this.name } }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return false;
    }
    if (!r.ok) return false;
    const waiting = (await this.ctx.storage.get<Record<string, CardWaiting>>("cardWaiting")) || {};
    const due = Date.now() + this.cardWait();
    waiting[f.id] = { reason, due, ...(hooks ? { hooks } : {}) };
    await this.ctx.storage.put("cardWaiting", waiting);
    this.cardDue = Math.min(...Object.values(waiting).map((w) => w.due));
    this.schedule();
    return true;
  }

  /** The waiting posts whose picture came (`id`) or whose wait is over, sent; the rest left waiting. */
  async cardsDue(now: number, id?: string) {
    const waiting = (await this.ctx.storage.get<Record<string, CardWaiting>>("cardWaiting")) || {};
    const go = Object.keys(waiting).filter((k) => k === id || now >= waiting[k].due - 5);
    if (go.length) {
      const hooks = hooksOf(await this.discordSet());
      for (const k of go) {
        const w = waiting[k];
        delete waiting[k];
        const f = await this.ctx.storage.get<Fight>("fight:" + k);
        // (one taken down or hidden while it waited isn't posted; each webhook it was waiting for, still set and whole)
        if (!f || f.public !== true) continue;
        const to: [DiscordHook, CardWaiting["reason"]][] = w.hooks
          ? w.hooks.flatMap(([id, reason]) => hooks.filter((h) => hookId(h.url) === id).map((h): [DiscordHook, CardWaiting["reason"]] => [h, reason]))
          : hooks.slice(0, 1).map((h): [DiscordHook, CardWaiting["reason"]] => [h, w.reason]);
        for (const [h, reason] of to) if (!h.broken) await this.discordSend(h, discordMessage(this.shownName() || "", this.name, f, reason));
      }
      if (Object.keys(waiting).length) await this.ctx.storage.put("cardWaiting", waiting);
      else await this.ctx.storage.delete("cardWaiting");
    }
    const left = Object.values(waiting).map((w) => w.due);
    this.cardDue = left.length ? Math.min(...left) : 0;
  }

  /** The workflow's picture of a fight's moment (index.ts's /admin/fights/<channel>/<id>/card): kept, and the post
   *  waiting for it sent (discord.ts, "The picture"). */
  async cardPut(request: Request, id: string): Promise<Response> {
    const f = FIGHT_ID.test(id) ? await this.ctx.storage.get<Fight>("fight:" + id) : undefined;
    if (!f) return json({ error: "no such fight" }, 404);
    if (!this.env.CLIPS) return json({ error: "no storage here" }, 503);
    const n = Number(request.headers.get("content-length") || "0");
    if (n > CARD_MOST) return json({ error: "a picture is 4 MB at most" }, 413);
    const b = new Uint8Array(await request.arrayBuffer());
    const type = cardType(b);
    if (!type) return json({ error: "a picture is a 1200 by 630 PNG or a 400 by 210 GIF" }, 415);
    if (f.card && (f.card.type || "png") !== type) await this.env.CLIPS.delete(cardKey(this.name, id, f.card.type || "png"));
    await this.env.CLIPS.put(cardKey(this.name, id, type), b, { httpMetadata: { contentType: "image/" + type } });
    f.card = { size: b.length, at: Date.now(), ...(type === "gif" ? { type } : {}) };
    await this.ctx.storage.put("fight:" + id, f);
    await this.cardsDue(Date.now(), id);
    this.schedule();
    return json({ id, card: f.card }, 201);
  }

  /** /fights/<channel>[/<id>] (index.ts, which has checked the switch): the list, an upload, a file, shown or kept, taken
   *  down. fights.ts has the routes. */
  async fights(request: Request, q: URLSearchParams, ip: string, keeper = false): Promise<Response> {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    // (the keeper's, index.ts's /admin/fights: only a moment for a fight that has none, 11/26/2026; or, with replace=1,
    // one made again over a moment an older plugin made wrong, 11/28/2026)
    if (keeper) {
      if (request.method === "POST" && q.get("card") === "1") return this.cardPut(request, q.get("id") || "");
      if (request.method !== "POST" || q.get("moment") !== "1") return json({ error: "only a moment" }, 405);
      const f = FIGHT_ID.test(q.get("id") || "") ? await this.ctx.storage.get<Fight>("fight:" + q.get("id")) : undefined;
      if (!f) return json({ error: "no such fight" }, 404);
      if (f.moment && q.get("replace") !== "1") return json({ error: "this fight has its moment" }, 409);
    }
    const owner = keeper ? true : await this.fightOwner(request, q, ip);
    if (Array.isArray(owner)) return json({ error: owner[1] }, owner[0]);
    // (the owner's Discord: discord.ts, 12/04/2026)
    if (q.get("discord") === "1" && !keeper) return this.discordRoute(request, q, owner);
    const id = q.get("id") || "";
    // (the fight's scene moment, 11/21/2026: index.ts's /moment and /moment.bin)
    const moment = q.get("moment") === "1", card = q.get("card") === "1";
    if (request.method === "GET" || request.method === "HEAD") {
      if (!owner && this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
      const list = await this.fightList();
      if (q.get("file") === "1") {
        const f = FIGHT_ID.test(id) ? list.find((x) => x.id === id) : undefined;
        // (an unlisted one to anyone who has its link, as a shown one: fights.ts, "Unlisted")
        if (!f || !openedBy(f, !!owner)) return json({ error: "no such fight" }, 404);
        if (moment && !f.moment) return json({ error: "no moment kept of this fight" }, 404);
        if (card && (!f.card || (f.card.type || "png") !== q.get("type"))) return json({ error: "no picture of this fight" }, 404);
        const r = await serveFile(this.env.CLIPS, card ? cardKey(this.name, f.id, f.card!.type || "png") : moment ? momentKey(this.name, f.id) : fightKey(this.name, f.id), request);
        // (a fight kept to themselves, or on a friends-only page, never kept by a cache along the way; a shown or unlisted
        // one five minutes, so one hidden again or taken down stops being served soon after)
        const h = new Headers(r.headers);
        // (12/06/2026: a moment or a picture never changes once made, so a browser that has one keeps it a week and a
        // profile seen again asks nothing; only in that browser, which has already been shown it. The recording itself
        // keeps its five minutes)
        h.set("cache-control", !openedBy(f, false) || this.meta.code ? "private, no-store" : moment || card ? "private, max-age=604800" : "public, max-age=300");
        return new Response(r.body, { status: r.status, headers: h });
      }
      // (the featured one marked, and named only to whoever can see it; an unlisted one only to whoever names it, ?with=;
      // the times' history as this viewer may see it)
      const shown = listed(list, !!owner, await this.ctx.storage.get<string>("fightFeatured"), q.get("with"));
      // (the gone switch's keys let go: fights.ts, "A boss's best with the kept ones")
      if (owner && (await this.ctx.storage.get("fightBestShown")) !== undefined) await this.ctx.storage.delete("fightBestShown");
      return json({ ...shown, history: historyShown(await this.fightTimes(), !!owner, shown.fights), owner, ...fightNumbers(this.env) });
    }
    if (!owner) return json({ error: "only the page's own" }, 403);
    if (request.method === "DELETE") {
      if (!FIGHT_ID.test(id)) return json({ error: "which fight?" }, 400);
      const f = await this.ctx.storage.get<Fight>("fight:" + id);
      if (!f) return json({ error: "no such fight" }, 404);
      if (moment) {
        await this.env.CLIPS?.delete(momentKey(this.name, id));
        delete f.moment;
        await this.ctx.storage.put("fight:" + id, f);
        this.tellFeed({ fight: f });
      } else await this.dropFights([f], true);
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (id) {
      if (!FIGHT_ID.test(id)) return json({ error: "which fight?" }, 400);
      const f = await this.ctx.storage.get<Fight>("fight:" + id);
      if (!f) return json({ error: "no such fight" }, 404);
      if (moment) {
        // the scene moment (fights.ts): one a fight, a new one in the old one's place
        if (!this.env.CLIPS) return json({ error: "this relay doesn't keep fights" }, 503);
        const now = Date.now();
        this.momentsUploads = this.momentsUploads.filter((t) => now - t < 3_600_000);
        if (this.momentsUploads.length >= MOMENTS_AN_HOUR) return json({ error: `${MOMENTS_AN_HOUR} moments an hour at most: try again later` }, 429);
        const got = await readMoment(request, q, f.ticks);
        if (Array.isArray(got)) return json({ error: got[1] }, got[0]);
        this.momentsUploads.push(now);
        await this.env.CLIPS.put(momentKey(this.name, id), got.file, { httpMetadata: { contentType: "application/octet-stream" } });
        f.moment = { tick: got.tick, size: got.file.length, at: now };
        await this.ctx.storage.put("fight:" + id, f);
        this.tellFeed({ fight: f });
        return json({ id, moment: f.moment }, 201);
      }
      // its kill times, as its page read them from the file (fights.ts, "Kill times", 11/22/2026)
      if (q.get("times") === "1") {
        const times = await readTimesBody(request);
        if (timesRefused(times)) return json({ error: times[1] }, times[0]);
        // (badges.ts: a personal best read in it now that wasn't before, counted once)
        const newBest = !(f.times || []).some((t) => t.best) && times.some((t) => t.best);
        f.times = times;
        await this.ctx.storage.put("fight:" + id, f);
        if (newBest) await this.badgesBump("best");
        this.tellFeed({ fight: f });
        // (12/13/2026, ghillie: two months-old CoX bests posted at 4:19 when his page read them: a page reading an old
        // fight's times isn't news, so only a best newly read in a fight put up within the day goes)
        if (newBest && Date.now() - (f.up || 0) < 24 * 3600 * 1000) this.discordMaybe(f, "times");
        await this.ctx.storage.put("fightTimes", historyPut(await this.fightTimes(), f, times));
        return json({ id, times });
      }
      // shown, kept to themselves or unlisted, featured or not, kept for good or not (any of them in one request;
      // 11/21/2026: kept, fights.ts's "Kept for good": featuring keeps it, letting the featured one go unfeatures it;
      // 12/02/2026: public=unlisted, fights.ts's "Unlisted")
      const pub = q.get("public"), feat = q.get("featured"), keepQ = q.get("kept");
      const ok = (v: string | null) => v === null || v === "1" || v === "0";
      const shownTo = shownAsked(pub);
      if ((pub === null && feat === null && keepQ === null) || (pub !== null && !shownTo) || !ok(feat) || !ok(keepQ)) return json({ error: "public=1|0|unlisted, featured=1|0 or kept=1|0" }, 400);
      const keep = keptAsked(keepQ, feat);
      if (Array.isArray(keep)) return json({ error: keep[1] }, keep[0]);
      if (keep === true && !f.kept) {
        const { kept: most } = fightNumbers(this.env);
        const already = (await this.fightList()).filter((x) => x.kept && x.id !== id).length;
        if (already >= most) {
          return json({ error: most ? `${most} fights kept for good at most: let one go first` : "fights aren't kept for good here", kept: already, most }, 409);
        }
      }
      const wasKept = !!f.kept, wasPublic = f.public;
      if (shownTo) setShown(f, shownTo);
      if (keep === true) f.kept = true;
      else if (keep === false) delete f.kept;
      await this.ctx.storage.put("fight:" + id, f);
      // (its times in the history shown or kept to themselves with it; and on the front page or off it)
      if (pub !== null) await this.ctx.storage.put("fightTimes", historyPublic(await this.fightTimes(), id, f.public));
      if (pub !== null) this.tellFeed({ fight: f });
      if (keep === true && !wasKept) this.discordMaybe(f, "kept");
      else if (pub !== null && f.public && !wasPublic) this.discordMaybe(f, "shown");
      if (feat === "1") await this.ctx.storage.put("fightFeatured", id);
      else if ((feat === "0" || keep === false) && (await this.ctx.storage.get<string>("fightFeatured")) === id) await this.ctx.storage.delete("fightFeatured");
      return json({ id, public: f.public, unlisted: !!f.unlisted, featured: (await this.ctx.storage.get<string>("fightFeatured")) === id, kept: !!f.kept });
    }
    // (the switch for a boss's best with the kept ones, gone: fights.ts, "A boss's best with the kept ones")
    if (q.has("bestshow")) return json({ error: BEST_SHOW_GONE }, 410);
    if (!this.env.CLIPS) return json({ error: "this relay doesn't keep fights" }, 503);
    const now = Date.now(), most = FIGHTS_AN_HOUR;
    this.fightsUploads = this.fightsUploads.filter((t) => now - t < 3_600_000);
    if (this.fightsUploads.length >= most) {
      // (when the oldest of the hour's leaves it, for the plugin's automatic sends to wait for: 11/21/2026)
      const wait = Math.max(1, Math.ceil((this.fightsUploads[0] + 3_600_000 - now) / 1000));
      const r = json({ error: `${most} fights an hour at most: try again later`, retry_after: wait }, 429);
      r.headers.set("retry-after", String(wait));
      r.headers.set("access-control-expose-headers", "retry-after");
      return r;
    }
    const got = await readFight(request);
    if (Array.isArray(got)) return json({ error: got[1] }, got[0]);
    this.fightsUploads.push(now);
    const fight: Fight = { id: newFightId(), ...got.meta, public: got.public === true || (got.public === null && fightNumbers(this.env).public_default), up: now };
    if (got.public === "unlisted") fight.unlisted = true;
    await this.env.CLIPS.put(fightKey(this.name, fight.id), got.file, { httpMetadata: { contentType: "application/gzip" } });
    // (its moment in the same upload, 11/21/2026: the plugin's automatic sends; not counted against MOMENTS_AN_HOUR, it
    // came with its fight)
    if (got.moment) {
      await this.env.CLIPS.put(momentKey(this.name, fight.id), got.moment.file, { httpMetadata: { contentType: "application/octet-stream" } });
      fight.moment = { tick: got.moment.tick, size: got.moment.file.length, at: now };
      // (and its picture, drawn by the plugin as it went up: update 10, discord.ts's "The picture")
      const type = got.card ? cardType(got.card) : null;
      if (got.card && type) {
        await this.env.CLIPS.put(cardKey(this.name, fight.id, type), got.card, { httpMetadata: { contentType: "image/" + type } });
        fight.card = { size: got.card.length, at: now, ...(type === "gif" ? { type } : {}) };
      }
    }
    // (update 10: a time timed by Outside is a best only against the page's own Outside times for that boss)
    if (fight.times?.some((k) => k.by === "outside")) fight.times = outsideBests(await this.fightTimes(), fight);
    await this.ctx.storage.put("fight:" + fight.id, fight);
    // (its kill count into the session it was fought in, exact where Dink and the game's kept counts aren't: summary.ts)
    if (!fight.died && !fight.glimpse && foughtIn(this.meta.summary, String(fight.label || fight.foe || ""), fight.kc, fight.at || now)) { this.saveMeta(); this.tellSummary(); }
    // (badges.ts: a fight recorded, ever; one died in; one with a personal best)
    await this.badgesBump("record", ...(fight.died ? ["fell" as BadgeId] : []), ...(fight.times?.some((t) => t.best) ? ["best" as BadgeId] : []));
    // (how they play: the small hours, a second wind, steadiness; playstyle.ts, 12/06/2026)
    await this.playFight(fight);
    // (its kill times, if its meta carried them, into the times' history)
    if (fight.times?.length) await this.ctx.storage.put("fightTimes", historyPut(await this.fightTimes(), fight));
    // (the oldest past the most go; then the new one told to the Array's fights, if it's still here)
    if ((await this.fightList()).some((x) => x.id === fight.id)) {
      this.tellFeed({ fight });
      this.discordMaybe(fight, "put");
    }
    return json({ fight }, 201);
  }

  // Invites (11/07/2026; docs/protocol.md, "Invites"): this outstation hands out channels of its own, as the keeper does
  // (index.ts's mint, the same steps), INVITES_START to begin with and one more every INVITE_EVERY_S on air.
  //   GET  ?key=              {"left", "earned", "used", "hours", "next_in_s"}
  //   POST {"key", "player"}  {"channel", "key", "code", "left"}: a new channel for that player, its row in the
  //                           Directory saying it came from this one ("by")
  // An invite is counted only once the new channel has its key, so nothing that fails loses one. While one's being made
  // its name is held here (inviting), so two posts at once can't both take the last invite: this object handles one
  // request at a time, but another can come in while this one waits on the Directory or the new channel.

  invitePosts: number[] = []; // when this outstation last posted for an invite (in memory: a sleep forgets, which only loosens it)
  inviting = new Set<string>();

  async invites(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if (request.method !== "GET" && request.method !== "POST") return new Response(null, { status: 405 });
    const body = request.method === "POST" ? ((await request.json().catch(() => null)) as { key?: unknown; player?: unknown } | null) : null;
    const key = request.method === "GET" ? q.get("key") || "" : typeof body?.key === "string" ? body.key : "";
    const no = await this.keyRefusal(key, ip);
    if (no) return json({ error: no[1] }, no[0]);
    const used = () => this.meta.invited || [];
    if (request.method === "GET") return json(inviteNumbers(this.secondsInAll(), used()));
    const now = Date.now();
    this.invitePosts = this.invitePosts.filter((t) => now - t < 3_600_000);
    if (this.invitePosts.length >= INVITES_AN_HOUR) return json({ error: `${INVITES_AN_HOUR} invites an hour at most: try again later` }, 429);
    this.invitePosts.push(now);
    const player = typeof body?.player === "string" ? body.player : "";
    if (!PLAYER.test(player)) return json({ error: "a player's name: 1 to 12 letters, numbers and _, lower case" }, 400);
    if (player === this.name.toLowerCase()) return json({ error: "that's your own outstation" }, 400);
    if (inviteNumbers(this.secondsInAll(), used()).left - this.inviting.size <= 0) {
      return json({ error: `no invites left: one more every ${INVITE_EVERY_S / 3600} hours on air` }, 409);
    }
    const taken = () => json({ error: "that name has an outstation already" }, 409);
    if (this.inviting.has(player)) return taken();
    this.inviting.add(player);
    try {
      const dir = this.dir();
      const row = "https://dir/?name=" + encodeURIComponent(player);
      // the name in the Directory first (only if nobody has it), then the new channel's key; the row taken back if the
      // key can't be made
      let r: Response;
      try {
        r = await dir.fetch(row + "&by=" + encodeURIComponent(this.name), { method: "PUT" });
      } catch {
        this.directory = null; // (a stub that failed: a new one next time, tellDirectory's; not sent again here, as the
        return json({ error: "the invite didn't go through: try again" }, 503); // name may have been taken by it)
      }
      if (r.status === 409) return taken();
      if (!r.ok) return json({ error: "the invite didn't go through: try again" }, 503);
      let minted: Response | null = null;
      try {
        minted = await this.env.CHANNEL.get(this.env.CHANNEL.idFromName(player))
          .fetch(new Request(new URL("/_mint?new=1", request.url).toString(), { method: "POST", headers: { "x-channel": player } }));
      } catch { /* (below) */ }
      const got = minted && minted.ok ? ((await minted.json()) as { key?: string }) : null;
      if (!got?.key) {
        await dir.fetch(row, { method: "DELETE" }).catch(() => null);
        return minted?.status === 409 ? taken() : json({ error: "the invite didn't go through: try again" }, 503);
      }
      this.meta.invited = [...used(), player];
      this.saveMeta();
      return json({ channel: player, key: got.key, code: attachCode(relayOf(request.url), player, got.key),
                    left: inviteNumbers(this.secondsInAll(), used()).left });
    } finally {
      this.inviting.delete(player);
    }
  }

  /** Why an HTTP route's key won't do for this channel, as [its status, its reason], or null: the invites' check. 404
   *  for a channel nobody's handed out; 403 for a key under 8 characters, the wrong key, or past the wrong-key limit
   *  (checkKey's reasons). */
  async keyRefusal(key: string, ip: string): Promise<[number, string] | null> {
    if (this.meta.keyHash === null) return [404, "no outstation called that here"];
    const no = await this.checkKey(key, ip);
    return no ? [403, no[1]] : null;
  }

  // Jace's admin (index.ts checks the admin token before it reaches here)

  // (onlyNew: an invite's, which never takes a channel that has a key already, whatever the Directory says)
  /** Taking a name back (11/15/2026; docs/protocol.md "Taking a name back"): a claim on a name held unproven gives a
   *  challenger's key, which opens only a proving socket; proven, it becomes the page's (witProven). 409 on a name
   *  that's proven, vouched for, or nobody's. */
  async challenge(account: string): Promise<Response> {
    if (this.meta.keyHash === null || !this.meta.unproven || this.meta.proven) return json({ error: "that name has an outstation already" }, 409);
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    const key = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const now = Date.now(), keyHash = await this.hash(key);
    const list = (this.meta.challengers || []).filter((c) => now - c.at < CHALLENGE_DAYS * 86_400_000);
    for (const gone of list.splice(0, Math.max(0, list.length - (CHALLENGERS - 1)))) delete this.cwit[gone.keyHash];
    list.push({ keyHash, at: now, ...(account ? { account: await this.hash("account:" + account) } : {}) });
    this.meta.challengers = list;
    this.saveMeta();
    this.saveWit();
    return json({ key });
  }

  // (claim: the plugin's own, unproven; anything else (the keeper's, an invite's) is vouched for and clears it)
  async mint(onlyNew = false, claim = false, account = ""): Promise<Response> {
    if (onlyNew && this.meta.keyHash !== null) return json({ error: "that name has an outstation already" }, 409);
    if (this.movedTo) { this.movedTo = ""; this.ctx.storage.delete("movedTo"); } // (the old name claimed again: no longer a way to the moved page)
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    const key = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    this.meta.keyHash = await this.hash(key);
    delete this.meta.proven;
    delete this.meta.challengers;
    this.wit = {};
    this.cwit = {};
    this.ctx.storage.delete(["witness", "cwit"]);
    if (claim) {
      this.meta.unproven = true;
      if (account) this.meta.account = await this.hash("account:" + account);
    } else {
      delete this.meta.unproven;
      delete this.meta.account;
    }
    if (onlyNew) this.meta.pending = true; // (an invite's: not taken up till its key's used; the keeper's leaves it as it was)
    this.saveMeta();
    delete this.meta.tends; // (the old key's links to tend the chat go with it)
    delete this.meta.edits; // (and its links to edit the page)
    this.saveMeta();
    for (const role of ["transmit", "desk", "sound", "game", "tend"] as Role[]) {
      for (const ws of this.sockets(role)) this.close(ws, 4003, "this channel has a new key");
    }
    this.clearGame(); // (whoever has the new key starts with none)
    this.offAir();
    return Response.json({ key });
  }

  // kept for the player's page (keep.ts): the bank and the model, one of each, in the channel's own storage

  keepUploads: number[] = []; // (in memory, as clipsUploads)

  async kept(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    const what = q.get("what") || "";
    if (what === "motions" || what === "motion") return this.motions(request, q, ip, what);
    if (what === "live" || what === "livemotion" || what === "livemotions") return this.liveKeep(request, q, ip, what);
    if (what === "layout" && request.method !== "GET") return this.layoutWrite(request, q, ip);
    if (what === "stillback") return this.stillBack(request, q, ip);
    if (!(what in KEEP_MOST)) return json({ error: "kept: bank, deathbank, clog or model" }, 404);
    if (request.method === "GET") {
      if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
      const got = await this.ctx.storage.get<{ data?: unknown; at: number; r2?: boolean }>("keep:" + what);
      if (!got) return json({ error: "nothing kept" }, 404);
      if (got.r2) {
        // (a model, with its motion: in the bucket, past what one stored value holds; 11/15/2026)
        const o = await this.env.CLIPS?.get(this.keepKey(what));
        if (!o) return json({ error: "nothing kept" }, 404);
        // (the still before it, when one's kept: its time, for the owner's "go back" (stillBack); 12/06/2026)
        const before = what === "model" ? await this.ctx.storage.get<{ at: number }>("keep:modelBefore") : undefined;
        return new Response('{"' + what + '": ' + (await o.text()) + ', "at": ' + got.at + (before ? ', "before": ' + before.at : "") + "}",
                            { headers: { "content-type": "application/json", "cache-control": "no-cache", "access-control-allow-origin": "*" } });
      }
      return json({ [what]: got.data, at: got.at });
    }
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    if (request.method === "DELETE") {
      if (what === "model") await this.keepStillBefore();
      await this.ctx.storage.delete("keep:" + what);
      await this.env.CLIPS?.delete(this.keepKey(what));
      this.tellClip({ kept: { what, at: null } });
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const now = Date.now();
    this.keepUploads = this.keepUploads.filter((t) => now - t < 3_600_000);
    if (this.keepUploads.length >= KEEP_AN_HOUR * 2) return json({ error: `${KEEP_AN_HOUR * 2} an hour at most, every kind together: try again later` }, 429);
    const raw = await request.text();
    if (raw.length > KEEP_MOST[what]) return json({ error: `at most ${KEEP_MOST[what]} bytes` }, 413);
    let d: unknown;
    try { d = JSON.parse(raw); } catch { return json({ error: "not JSON" }, 400); }
    const shaped = keepShape(what, d);
    if (typeof shaped === "string") return json({ error: shaped }, 400);
    this.keepUploads.push(now);
    if ((what === "model" || what === "encounter" || what === "goal") && this.env.CLIPS) {
      if (what === "model") await this.keepStillBefore();
      await this.env.CLIPS.put(this.keepKey(what), JSON.stringify(shaped), { httpMetadata: { contentType: "application/json" } });
      await this.ctx.storage.put("keep:" + what, { at: now, r2: true });
    } else {
      if (raw.length > 1900 * 1024) return json({ error: "too big for this relay" }, 413);
      // (the collection log's added slots go into what's kept: update 7, keep.ts's clogMerge)
      const data = what === "clog" ? clogMerge((await this.ctx.storage.get<{ data?: unknown }>("keep:clog"))?.data, shaped as Record<string, unknown>) : shaped;
      await this.ctx.storage.put("keep:" + what, { data, at: now });
      if (what === "clog") await this.badgesFromClog(data); // (badges.ts: the log's share, its pets, the driest)
    }
    this.tellClip({ kept: { what, at: now } });
    return json({ what, at: now });
  }

  keepKey(what: string): string { return `keep/${this.name}/${what}.json`; }

  /* The still before (12/06/2026, Jace, after a Capture a still replaced his by accident: "would you be able to get the
     previous one back for me?"; it couldn't be, as nothing kept it). Each new still, or its removal, first copies the one
     it replaces to keep/<channel>/model-before.json (one, the last), and GET /keep/<channel>/model says when it was
     captured ("before"). The page's owner swaps the two back with POST /keep/<channel>/stillback (stillBack), so a
     second press undoes the first. */
  async keepStillBefore(): Promise<void> {
    const was = await this.ctx.storage.get<{ at: number; r2?: boolean }>("keep:model");
    if (!was?.r2 || !this.env.CLIPS) return;
    const o = await this.env.CLIPS.get(this.keepKey("model"));
    if (!o) return;
    await this.env.CLIPS.put(this.keepKey("model-before"), await o.text(), { httpMetadata: { contentType: "application/json" } });
    await this.ctx.storage.put("keep:modelBefore", { at: was.at });
  }

  /** POST /keep/<channel>/stillback: the still before and the one now swapped (the page's owner: an editing or tending
   *  token, as the layout's, or the page's key). 200 {"at", "before"}; 404 when there's no still before. */
  async stillBack(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const auth = request.headers.get("authorization") || "";
    if (auth.startsWith("Bearer ")) {
      const t = auth.slice(7).trim();
      if (!(await this.editUntil(t)) && !(await this.tendUntil(t))) return json({ error: "this link to edit your page has run out: open it again from the plugin" }, 403);
    } else {
      const no = await this.checkKey(q.get("key") || "", ip);
      if (no) return json({ error: no[1] }, 403);
    }
    if (!this.env.CLIPS) return json({ error: "this relay doesn't keep stills" }, 503);
    const before = await this.ctx.storage.get<{ at: number }>("keep:modelBefore");
    const old = before ? await this.env.CLIPS.get(this.keepKey("model-before")) : null;
    if (!before || !old) return json({ error: "no still before this one is kept" }, 404);
    const oldText = await old.text();
    const now = await this.ctx.storage.get<{ at: number; r2?: boolean }>("keep:model");
    const cur = now?.r2 ? await this.env.CLIPS.get(this.keepKey("model")) : null;
    const type = { httpMetadata: { contentType: "application/json" } };
    if (cur && now) {
      await this.env.CLIPS.put(this.keepKey("model-before"), await cur.text(), type);
      await this.ctx.storage.put("keep:modelBefore", { at: now.at });
    } else {
      await this.env.CLIPS.delete(this.keepKey("model-before"));
      await this.ctx.storage.delete("keep:modelBefore");
    }
    await this.env.CLIPS.put(this.keepKey("model"), oldText, type);
    await this.ctx.storage.put("keep:model", { at: before.at, r2: true });
    this.tellClip({ kept: { what: "model", at: before.at } });
    return json({ at: before.at, before: cur && now ? now.at : null });
  }

  /** When an editing token runs out (ms), or 0 for none that's good (a bad shape, unknown, or run out). */
  async editUntil(token: string): Promise<number> {
    if (!TEND_TOKEN.test(token)) return 0;
    const h = await this.hash(token), now = Date.now();
    const t = (this.meta.edits || []).find((x) => x.hash === h && x.until > now);
    return t ? t.until : 0;
  }

  /** /edit/<channel> (index.ts; 11/21/2026, update 6): POST ?key= {"token"} from the plugin's "Edit my page", a token of
   *  43 base64url characters kept as its SHA-256 for EDIT_MS (200 {"until"}; 400 a bad token; 403 the wrong key; 404
   *  nobody's); GET with Authorization: Bearer <token>, the page asking what its token may do: 200 {"until", "may":
   *  "edit"} for an editing token, {"until", "may": "tend"} for a tending one (it may edit too); 403 run out or unknown. */
  async editToken(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if (request.method === "GET") {
      const auth = request.headers.get("authorization") || "", t = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      const e = await this.editUntil(t);
      if (e) return json({ until: e, may: "edit" });
      const td = await this.tendUntil(t);
      if (td) return json({ until: td, may: "tend" });
      return json({ error: "this link to edit your page has run out: open it again from the plugin" }, 403);
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    let token: unknown;
    try { token = ((await request.json()) as { token?: unknown }).token; } catch { token = undefined; }
    if (typeof token !== "string" || !TEND_TOKEN.test(token)) return json({ error: "a token: 43 base64url characters" }, 400);
    const now = Date.now(), until = now + EDIT_MS, h = await this.hash(token);
    this.meta.edits = [...(this.meta.edits || []).filter((x) => x.until > now && x.hash !== h), { hash: h, until }].slice(-EDITS_MOST);
    this.saveMeta();
    return json({ until });
  }

  layoutUploads: number[] = []; // (in memory, as keepUploads)

  /** POST or DELETE /keep/<channel>/layout (keep.ts's layout; 11/21/2026, update 6): the page's arrangement and its theme
   *  song, written by its owner only: an editing token or a tending one (Authorization: Bearer), or the key (?key=).
   *  A POST carries the parts it changes ({"arrange"?, "hero"?, "theme"?, "badges"?}, null taking one away), merged into what's
   *  kept; DELETE takes the whole layout away (the page as every page has it). LAYOUT_AN_HOUR writes an hour. */
  async layoutWrite(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const auth = request.headers.get("authorization") || "";
    if (auth.startsWith("Bearer ")) {
      const t = auth.slice(7).trim();
      if (!(await this.editUntil(t)) && !(await this.tendUntil(t))) return json({ error: "this link to edit your page has run out: open it again from the plugin" }, 403);
    } else {
      const no = await this.checkKey(q.get("key") || "", ip);
      if (no) return json({ error: no[1] }, 403);
    }
    const now = Date.now();
    this.layoutUploads = this.layoutUploads.filter((t) => now - t < 3_600_000);
    if (this.layoutUploads.length >= LAYOUT_AN_HOUR) return json({ error: `${LAYOUT_AN_HOUR} changes an hour at most: try again later` }, 429);
    if (request.method === "DELETE") {
      this.layoutUploads.push(now);
      await this.ctx.storage.delete("keep:layout");
      this.tellClip({ kept: { what: "layout", at: null } });
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const raw = await request.text();
    if (raw.length > LAYOUT_MOST) return json({ error: `at most ${LAYOUT_MOST} bytes` }, 413);
    let d: unknown;
    try { d = JSON.parse(raw); } catch { return json({ error: "not JSON" }, 400); }
    // (the owner's time zone, 12/06/2026: sent beside the layout by their own browser, kept in the meta for the small
    // hours' badge, never in the layout anyone reads; playstyle.ts)
    if (d && typeof d === "object" && !Array.isArray(d) && "tz" in d) {
      const o = d as Record<string, unknown>, tz = readTz(o.tz);
      delete o.tz;
      if (tz !== null && tz !== this.meta.tz) { this.meta.tz = tz; this.saveMeta(); }
      if (!Object.keys(o).length) return json({ tz: true });
    }
    const shaped = layoutShape(d);
    if (typeof shaped === "string") return json({ error: shaped }, 400);
    this.layoutUploads.push(now);
    const was = (await this.ctx.storage.get<{ data?: Record<string, unknown> }>("keep:layout"))?.data || {};
    const next: Record<string, unknown> = { ...was };
    for (const [k, v] of Object.entries(shaped)) { if (v === null) delete next[k]; else next[k] = v; }
    if (Object.keys(next).length) await this.ctx.storage.put("keep:layout", { data: next, at: now });
    else await this.ctx.storage.delete("keep:layout");
    this.tellClip({ kept: { what: "layout", at: now } });
    return json({ layout: next, at: now });
  }

  // the live view (keep.ts, 11/15/2026): the model in their gear now, and a live motion an animation in that gear, in the
  // bucket; the list (keep:live: the gear, and each motion's animation and when) in the channel's storage
  //   POST /keep/<ch>/live?key=&gear=          GET /keep/<ch>/live?code=          {"live", "gear", "at"}
  //   POST /keep/<ch>/livemotion?key=&gear=&anim=   GET /keep/<ch>/livemotion?anim=&code=   {"livemotion", "anim", "at"}
  //   GET /keep/<ch>/livemotions?code=          {"gear", "anims": [{"anim", "at", "frames"}]}
  async liveKeep(request: Request, q: URLSearchParams, ip: string, what: string): Promise<Response> {
    type Live = { gear: string; at: number; anims: { anim: string; at: number; frames: number }[] };
    const state = (await this.ctx.storage.get<Live>("keep:live")) || { gear: "", at: 0, anims: [] };
    const headers = { "content-type": "application/json", "cache-control": "no-cache", "access-control-allow-origin": "*" };
    if (request.method === "GET") {
      if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
      if (what === "livemotions") return json({ gear: state.gear, anims: state.anims });
      if (what === "live") {
        const o = state.gear ? await this.env.CLIPS?.get(this.keepKey("live/model")) : null;
        if (!o) return json({ error: "nothing live" }, 404);
        return new Response('{"live": ' + (await o.text()) + ', "gear": ' + JSON.stringify(state.gear) + ', "at": ' + state.at + "}", { headers });
      }
      const anim = q.get("anim") || "", row = state.anims.find((a) => a.anim === anim);
      const o = row ? await this.env.CLIPS?.get(this.keepKey("live/" + anim)) : null;
      if (!row || !o) return json({ error: "no such live motion" }, 404);
      return new Response('{"livemotion": ' + (await o.text()) + ', "anim": ' + JSON.stringify(anim) + ', "at": ' + row.at + "}", { headers });
    }
    if (request.method !== "POST" || what === "livemotions") return new Response(null, { status: 405 });
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    if (!this.env.CLIPS) return json({ error: "this relay doesn't keep the live view" }, 503);
    const gear = q.get("gear") || "", anim = q.get("anim") || "";
    if (!GEAR.test(gear)) return json({ error: "gear: the gear's mark" }, 400);
    if (what === "livemotion" && !ANIM.test(anim)) return json({ error: "anim: the animation's id, or idle" }, 400);
    const now = Date.now();
    this.liveUploads = this.liveUploads.filter((t) => now - t < 3_600_000);
    if (this.liveUploads.length >= 240) return json({ error: "too many live uploads this hour" }, 429);
    const raw = await request.text();
    if (raw.length > KEEP_MOST[what]) return json({ error: `at most ${KEEP_MOST[what]} bytes` }, 413);
    let d: unknown;
    try { d = JSON.parse(raw); } catch { return json({ error: "not JSON" }, 400); }
    const shaped = keepShape(what, d);
    if (typeof shaped === "string") return json({ error: shaped }, 400);
    this.liveUploads.push(now);
    if (what === "live") {
      // (a new gear: its live motions start over, the old gear's let go)
      if (gear !== state.gear && state.anims.length) await this.env.CLIPS.delete(state.anims.map((a) => this.keepKey("live/" + a.anim)));
      await this.env.CLIPS.put(this.keepKey("live/model"), JSON.stringify(shaped), { httpMetadata: { contentType: "application/json" } });
      const next: Live = { gear, at: now, anims: gear === state.gear ? state.anims : [] };
      await this.ctx.storage.put("keep:live", next);
      this.tellClip({ kept: { what: "live", gear, at: now } });
      return json({ what, gear, at: now });
    }
    if (gear !== state.gear) return json({ error: "that gear isn't the live one" }, 409);
    let anims = state.anims.filter((a) => a.anim !== anim);
    // (the oldest let go past LIVE_MOST)
    while (anims.length >= LIVE_MOST) {
      const old = anims.reduce((x, y) => (y.at < x.at ? y : x));
      await this.env.CLIPS.delete(this.keepKey("live/" + old.anim));
      anims = anims.filter((a) => a !== old);
    }
    await this.env.CLIPS.put(this.keepKey("live/" + anim), JSON.stringify(shaped), { httpMetadata: { contentType: "application/json" } });
    const frames = ((shaped as Record<string, { v: unknown[] }>).frames?.v || []).length;
    anims.push({ anim, at: now, frames });
    await this.ctx.storage.put("keep:live", { ...state, anims });
    this.tellClip({ kept: { what: "livemotion", gear, anim, at: now } });
    return json({ what, gear, anim, at: now });
  }

  liveUploads: number[] = [];

  // the motion library (keep.ts, 11/15/2026): each motion in the bucket under its name, the list in the channel's storage
  async motions(request: Request, q: URLSearchParams, ip: string, what: string): Promise<Response> {
    const list = (await this.ctx.storage.get<{ name: string; at: number; frames: number }[]>("keep:motions")) || [];
    if (request.method === "GET") {
      if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
      // ("first": null, never chosen: the page plays "idle" if there is one)
      if (what === "motions") { const first = await this.ctx.storage.get<string>("keep:motionsFirst"); return json({ motions: list, first: first ?? null }); }
      const name = (q.get("name") || "").toLowerCase(), row = list.find((m) => m.name === name);
      const o = row ? await this.env.CLIPS?.get(this.keepKey("motion/" + name)) : null;
      if (!row || !o) return json({ error: "no such motion" }, 404);
      return new Response('{"motion": ' + (await o.text()) + ', "name": ' + JSON.stringify(name) + ', "at": ' + row.at + "}",
                          { headers: { "content-type": "application/json", "cache-control": "no-cache", "access-control-allow-origin": "*" } });
    }
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    // (11/15/2026, Jace: "allow them to have a static set of gear/animation of their choosing"): the one their page shows
    // first ("" the still model); POST /keep/<channel>/motions?key=&first=<name>
    if (what === "motions") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      const first = (q.get("first") || "").trim().toLowerCase();
      if (first && !list.some((m) => m.name === first)) return json({ error: "no such motion" }, 404);
      await this.ctx.storage.put("keep:motionsFirst", first);
      this.tellClip({ kept: { what: "motion", name: first, at: Date.now() } });
      return json({ first });
    }
    const name = (q.get("name") || "").trim().toLowerCase();
    if (!MOTION_NAME.test(name)) return json({ error: "a motion's name: 1 to 24 letters, numbers, spaces, - or _" }, 400);
    if (!this.env.CLIPS) return json({ error: "this relay doesn't keep motions" }, 503);
    if (request.method === "DELETE") {
      if (!list.some((m) => m.name === name)) return json({ error: "no such motion" }, 404);
      await this.env.CLIPS.delete(this.keepKey("motion/" + name));
      const rest = list.filter((m) => m.name !== name);
      await this.ctx.storage.put("keep:motions", rest);
      this.tellClip({ kept: { what: "motion", name, at: null } });
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const now = Date.now();
    this.keepUploads = this.keepUploads.filter((t) => now - t < 3_600_000);
    if (this.keepUploads.length >= KEEP_AN_HOUR * 2) return json({ error: `${KEEP_AN_HOUR * 2} an hour at most, every kind together: try again later` }, 429);
    const others = list.filter((m) => m.name !== name);
    if (others.length >= MOTIONS_MOST) return json({ error: `${MOTIONS_MOST} motions at most: ::outsideforget one first` }, 409);
    const raw = await request.text();
    if (raw.length > KEEP_MOST.motion) return json({ error: `at most ${KEEP_MOST.motion} bytes` }, 413);
    let d: unknown;
    try { d = JSON.parse(raw); } catch { return json({ error: "not JSON" }, 400); }
    const shaped = keepShape("motion", d);
    if (typeof shaped === "string") return json({ error: shaped }, 400);
    this.keepUploads.push(now);
    await this.env.CLIPS.put(this.keepKey("motion/" + name), JSON.stringify(shaped), { httpMetadata: { contentType: "application/json" } });
    const frames = ((shaped as Record<string, { v: unknown[] }>).frames?.v || []).length;
    await this.ctx.storage.put("keep:motions", [...others, { name, at: now, frames }]);
    this.tellClip({ kept: { what: "motion", name, at: now } });
    return json({ what: "motion", name, at: now });
  }

  // the broadcaster's own emotes (emotes.ts): the list in storage, the pictures in the CLIPS bucket

  emoteUploads: number[] = [];

  async emoteList(): Promise<Emote[]> {
    return (await this.ctx.storage.get<Emote[]>("emotes")) || [];
  }

  async dropEmotes() {
    const all = await this.emoteList();
    if (!all.length) return;
    await this.env.CLIPS?.delete(all.map((e) => emoteKey(this.name, e.id, e.ext)));
    await this.ctx.storage.delete("emotes");
    this.tellClip({ emotes: [] });
  }

  async emotes(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (request.method === "GET") {
      if (this.meta.code && (q.get("code") || "") !== this.meta.code) return json({ error: "wrong watch code" }, 403);
      return json({ emotes: await this.emoteList() });
    }
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    const name = q.get("name") || "";
    if (!EMOTE_NAME.test(name)) return json({ error: "a name of 2 to 24 letters, numbers or _" }, 400);
    let list = await this.emoteList();
    const had = list.find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (request.method === "DELETE") {
      if (!had) return json({ error: "no such emote" }, 404);
      await this.env.CLIPS?.delete(emoteKey(this.name, had.id, had.ext));
      list = list.filter((e) => e !== had);
      await this.ctx.storage.put("emotes", list);
      this.tellClip({ emotes: list });
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (!this.env.CLIPS) return json({ error: "this relay doesn't keep emotes" }, 503);
    const now = Date.now();
    this.emoteUploads = this.emoteUploads.filter((t) => now - t < 3_600_000);
    if (this.emoteUploads.length >= EMOTES_AN_HOUR) return json({ error: `${EMOTES_AN_HOUR} uploads an hour at most: try again later` }, 429);
    const body = new Uint8Array(await request.arrayBuffer());
    if (body.length > EMOTE_BYTES) return json({ error: `an emote is ${EMOTE_BYTES / 1024} KB at most` }, 413);
    const ext = emoteKind(body);
    if (!ext) return json({ error: "a PNG, a JPEG or a GIF" }, 415);
    const rest = list.filter((e) => e !== had);
    if (rest.length >= EMOTES_MOST) return json({ error: `${EMOTES_MOST} emotes at most: take one away first` }, 409);
    if (rest.reduce((n, e) => n + e.size, 0) + body.length > EMOTES_BYTES) {
      return json({ error: `${EMOTES_BYTES / 1024 / 1024} MB of emotes at most: take one away first` }, 409);
    }
    this.emoteUploads.push(now);
    const e: Emote = { name, id: newId(), ext, size: body.length, at: now };
    await this.env.CLIPS.put(emoteKey(this.name, e.id, ext), body, { httpMetadata: { contentType: EMOTE_TYPES[ext], cacheControl: "public, max-age=31536000, immutable" } });
    if (had) await this.env.CLIPS.delete(emoteKey(this.name, had.id, had.ext));
    list = [...rest, e];
    await this.ctx.storage.put("emotes", list);
    this.tellClip({ emotes: list });
    return json(e);
  }

  /** DELETE /channels/<channel>?key= (index.ts; 11/16/2026, the permissions review: a player with only the plugin can
   *  take their own page down): everything the channel holds goes, as taking it back does, and with it what taking it
   *  back leaves for the keeper (its clips, chat, reports, summary, time on air, proof). The name is free again
   *  (index.ts drops its row and its year). */
  /** (move.ts) The old page's storage put here, merged with what this name held; the Worker then restarts this object
   *  (_reset), so nothing in memory writes the old state back over it. */
  async moveImport(request: Request): Promise<Response> {
    const b = (await request.json().catch(() => null)) as { entries?: unknown } | null;
    if (!b || !b.entries || typeof b.entries !== "object") return json({ error: "what to put here?" }, 400);
    const from = fromJson(b.entries) as Record<string, unknown>;
    const onto = this.meta.keyHash !== null ? await dump(this.ctx.storage) : null;
    const n = await restoreStorage(this.ctx.storage, movedStorage(from, onto, this.name));
    return json({ written: n, merged: onto !== null });
  }

  /** (move.ts) The old page, once its storage and files are the new name's: everyone on it let go, its storage gone, and
   *  a way to the new page kept till the name's claimed again. */
  async moveOut(request: Request): Promise<Response> {
    const b = (await request.json().catch(() => null)) as { to?: unknown } | null;
    const to = typeof b?.to === "string" ? b.to : "";
    if (!to) return json({ error: "moved where?" }, 400);
    for (const role of ["transmit", "desk", "sound", "game", "tend", "watch", "look", "prove"] as Role[]) {
      for (const ws of this.sockets(role)) this.close(ws, 4003, "this page moved to Outside.wiki/" + to);
    }
    this.clearGame();
    this.offAir();
    await this.ctx.storage.deleteAll();
    this.meta = { keyHash: null, code: "", cap: 0, chatId: 0, pollId: 0, nextWho: 0, seq: 0,
                  hostNames: [], blocked: [], soundInfo: null, state: "open" };
    this.chat = [];
    this.notes = [];
    this.poll = null;
    this.reports = [];
    this.sessions = [];
    this.guess = null;
    this.wit = {};
    this.cwit = {};
    this.links = LINKS_NONE;
    this.movedTo = to;
    await this.ctx.storage.put({ name: this.name, movedTo: { to, at: Date.now() } });
    return json({ moved: to });
  }

  async takedown(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (request.method !== "DELETE") return new Response(null, { status: 405 });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    for (const role of ["watch", "look", "tend"] as Role[]) {
      for (const ws of this.sockets(role)) this.close(ws, 4003, "this page was taken down");
    }
    await this.revoke();
    const clips = await this.ctx.storage.list<Clip>({ prefix: "clip:" });
    if (clips.size) await this.dropClips([...clips.values()]);
    const fights = await this.ctx.storage.list<Fight>({ prefix: "fight:" });
    if (fights.size) await this.dropFights([...fights.values()], true);
    await this.ctx.storage.deleteAll();
    this.meta = { keyHash: null, code: "", cap: 0, chatId: 0, pollId: 0, nextWho: 0, seq: 0,
                  hostNames: [], blocked: [], soundInfo: null, state: "open" };
    this.chat = [];
    this.notes = [];
    this.poll = null;
    this.reports = [];
    this.sessions = [];
    this.guess = null;
    this.wit = {};
    this.cwit = {};
    if (this.name) this.ctx.storage.put("name", this.name);
    return new Response(null, { status: 204 });
  }

  /** PUT /code/<channel>?key= {"code"} (index.ts; 11/16/2026, the permissions review): friends only from the plugin: a
   *  watch code ("" for anyone), viewers whose code no longer matches let go. Answers {"code": true | false}.
   *  (11/17/2026, Jace: "the who-sees-it fix"; the plugin owns who sees the page.) GET, with the key: {"code": "<it>"},
   *  so the outstation reads the code the plugin set rather than keeping one of its own. A transmitter's empty code no
   *  longer clears it (openTransmit). */
  async setCode(request: Request, q: URLSearchParams, ip: string): Promise<Response> {
    if (request.method !== "PUT" && request.method !== "GET") return new Response(null, { status: 405 });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const no = await this.checkKey(q.get("key") || "", ip);
    if (no) return json({ error: no[1] }, 403);
    if (request.method === "GET") return json({ code: this.meta.code || "" });
    let code: unknown;
    try { code = ((await request.json()) as { code?: unknown }).code; } catch { code = undefined; }
    if (typeof code !== "string" || code.length > 64 || (code !== "" && !/^[A-Za-z0-9_-]{4,64}$/.test(code))) {
      return json({ error: "a watch code: 4 to 64 letters, numbers, - or _ (or none)" }, 400);
    }
    this.meta.code = code;
    this.saveMeta();
    for (const v of [...this.sockets("watch"), ...this.sockets("look")]) {
      if ((this.att(v).code || "") !== code) this.close(v, 4003, "the watch code changed");
    }
    this.tellListing();
    this.tellViewers();
    return json({ code: code !== "" });
  }

  // the supporter mark (12/03/2026; support.ts): the keeper's, through index.ts's /admin/supporters. GET: the mark as
  // stored; PUT {since?, until?}: set; DELETE: gone. Only for a channel handed out.
  async support(request: Request): Promise<Response> {
    if (request.method === "GET") return json({ supporter: this.meta.supporter || null });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if (request.method === "DELETE") {
      delete this.meta.supporter;
      this.saveMeta();
      return json({ supporter: null });
    }
    if (request.method !== "PUT") return new Response(null, { status: 405 });
    let body: unknown = null;
    try { body = await request.json(); } catch { /* (supportShape says so) */ }
    const got = supportShape(body, Date.now());
    if ("error" in got) return json(got, 400);
    this.meta.supporter = got;
    this.saveMeta();
    return json({ supporter: got });
  }

  /** The supporter mark as /proof shows it ({supporter: {since}}), or nothing. */
  supportField(): { supporter?: { since: string } } {
    const shown = supportShown(this.meta.supporter, Date.now());
    return shown ? { supporter: shown } : {};
  }

  // the founder's line (12/03/2026; support.ts "Founders"; kept as the field researcher's mark was, whose `for` it is):
  // the keeper's, through index.ts's /admin/founders. GET: as stored; PUT {for}: set; DELETE: gone. Only for a channel
  // handed out.
  async research(request: Request): Promise<Response> {
    if (request.method === "GET") return json({ researcher: this.meta.researcher || null });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if (request.method === "DELETE") {
      delete this.meta.researcher;
      this.saveMeta();
      return json({ researcher: null });
    }
    if (request.method !== "PUT") return new Response(null, { status: 405 });
    let body: unknown = null;
    try { body = await request.json(); } catch { /* (researchShape says so) */ }
    const got = researchShape(body, Date.now());
    if ("error" in got) return json(got, 400);
    this.meta.researcher = got;
    this.saveMeta();
    return json({ researcher: got });
  }

  /** The founder's mark as /proof shows it ({founder: {no, since, for?}}: the teal ✼ that was the field researcher's;
   *  `for` the keeper's line, kept as the researcher's), or nothing for a page that isn't one of the first hundred. */
  async founderField(): Promise<{ founder?: { no: number; since: string | null; for?: string } }> {
    if (this.meta.keyHash === null) return {};
    if (!this.meta.founder) {
      try {
        const dir = this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName("directory"));
        const got = (await (await dir.fetch("https://dir/founder?channel=" + encodeURIComponent(this.name))).json()) as { no: number; since: string | null; full: boolean };
        if (got.no > 0 || got.full) { this.meta.founder = { no: got.no, since: got.since }; this.saveMeta(); }
        else return {};
      } catch { return {}; }
    }
    const f = this.meta.founder;
    if (!f || !(f.no > 0)) return {};
    const line = researchShown(this.meta.researcher)?.for;
    return { founder: { no: f.no, since: f.since, ...(line ? { for: line } : {}) } };
  }

  // ---- badges (badges.ts, 12/03/2026): kept here so they're only ever raised ----
  badgeRec: BadgeRecord | null = null;
  badgeClog: { data: unknown } | null = null; // (the kept log, as last read or written: read for the driest)

  /** The badges kept, read from storage once; and whether it was made just now. A page that had none yet starts from
   *  what's here now (its fights, its register, the game's skills and counts, its log), so what it reached before
   *  badges were kept counts too: a caller whose news is already in that (a fight stored, a note counted) adds nothing
   *  more when it was made just now. */
  async badgesRecord(): Promise<[BadgeRecord, boolean]> {
    if (this.badgeRec) return [this.badgeRec, false];
    const kept = await this.ctx.storage.get<BadgeRecord>("badges");
    if (kept) {
      this.badgeRec = kept;
      // (a driest kept from clue tiers, before it was bosses only: worked out again, once)
      if (retireClues(kept)) {
        const dry = await this.dryNow(await this.badgesClog());
        if (dry) raise(kept, { dry }, Date.now());
        await this.ctx.storage.put("badges", kept);
      }
      // (a driest kept from a set's later pieces counted against every kill, before DRY_SETS: worked out again, once)
      if (!(await this.ctx.storage.get<boolean>("dry-sets"))) {
        if (retireSets(kept)) {
          const dry = await this.dryNow(await this.badgesClog());
          if (dry) raise(kept, { dry }, Date.now());
        }
        await this.ctx.storage.put({ badges: kept, "dry-sets": true });
      }
      // (a record from before the ladders, 12/03/2026: the log's share and the 200m skills taken away and worked out again
      // in their new units, the log's slots and total experience; and the new badges from what's kept now, once)
      if (((await this.ctx.storage.get<number>("badges-v")) || 1) < BADGES_V) {
        retireUnits(kept);
        raise(kept, this.badgesNow(await this.badgesClog()), Date.now());
        await this.ctx.storage.put({ badges: kept, "badges-v": BADGES_V });
      }
      return [kept, false];
    }
    const rec: BadgeRecord = {}, fights = await this.fightList(), clog = await this.badgesClog();
    const facts: Facts = {
      record: fights.length, fell: fights.filter((f) => f.died).length, best: fights.filter((f) => (f.times || []).some((t) => t.best)).length,
      notes: this.meta.noteId || this.notes.length, ...this.badgesNow(clog),
    };
    const dry = await this.dryNow(clog);
    if (dry) facts.dry = dry;
    raise(rec, facts, Date.now());
    this.badgeRec = rec;
    await this.ctx.storage.put({ badges: rec, "badges-v": BADGES_V });
    return [rec, true];
  }
  /** The driest now from this log: its sets' next pieces counted from when their pieces had were first seen (badges.ts's
   *  DRY_SETS; storage "dry-since", written only when that changes). */
  drySinceKept: DrySince | null | undefined;
  async dryNow(clog: unknown): Promise<ReturnType<typeof dryFact>> {
    const hi = await this.hiKills();
    if (this.drySinceKept === undefined) this.drySinceKept = (await this.ctx.storage.get<DrySince>("dry-since")) || null;
    const [since, changed] = drySince(this.game.kept.counts, clog, hi, this.drySinceKept);
    if (changed) { this.drySinceKept = since; await this.ctx.storage.put("dry-since", since); }
    return dryFact(this.game.kept.counts, clog, DROP_RATES, hi, since);
  }
  /** What the game's kept parts say now: the skills, the log, the quests, diaries, combat achievements and counts. */
  badgesNow(clog: unknown): Facts {
    const k = this.game.kept;
    return { ...skillFacts(k.skills), ...clogFacts(clog), ...progressFacts({ quests: k.quests, diaries: k.diaries, combat: k.combat, counts: k.counts, music: k.music, worn: k.worn, inv: k.inv }) };
  }
  async badgesClog(): Promise<unknown> {
    if (!this.badgeClog) this.badgeClog = { data: (await this.ctx.storage.get<{ data?: unknown }>("keep:clog"))?.data };
    return this.badgeClog.data;
  }
  async badgesSave(): Promise<void> { if (this.badgeRec) await this.ctx.storage.put("badges", this.badgeRec); }

  // (bone dry from day one, 12/16/2026, Jace: "Make it retroactive": at a logout the hiscores' boss kills are read and
  // kept, so an item missing from the log counts every kill of its boss, not only those since the plugin came. One read
  // a logout at most every HI_KILLS_GAP, made from the logout's own message: no request of the page's or an alarm's)
  hiKillsKept: { at: number; kills: HiKills } | null | undefined;
  async hiKills(): Promise<HiKills | null> {
    if (this.hiKillsKept === undefined) this.hiKillsKept = (await this.ctx.storage.get<{ at: number; kills: HiKills }>("hikills")) || null;
    return this.hiKillsKept ? this.hiKillsKept.kills : null;
  }
  async hiKillsRead(): Promise<void> {
    try {
      const n = this.game.kept.name;
      if (typeof n !== "string" || !n || !nameFits(n, this.name)) return;
      await this.hiKills();
      if (this.hiKillsKept && Date.now() - this.hiKillsKept.at < HI_KILLS_GAP) return;
      const kills = await readKills(n, this.env.LOOKUP_UPSTREAM || null, USER_AGENT);
      if (!kills) return;
      this.hiKillsKept = { at: Date.now(), kills };
      await this.ctx.storage.put("hikills", this.hiKillsKept);
      await this.badgesFromGame();
    } catch { /* (never in a logout's way) */ }
  }

  /** One more of each counting badge named (a fight recorded, died in, with a best; a note left). */
  async badgesBump(...ids: BadgeId[]): Promise<void> {
    try {
      const [rec, made] = await this.badgesRecord();
      if (made || !ids.length) return;
      const now = Date.now();
      for (const id of ids) bump(rec, id, now);
      await this.badgesSave();
    } catch { /* (never in the way of what it counts) */ }
  }

  /** The game's skills, counts, quests, diaries or combat achievements came: maxed, the experience, the caves, the
   *  clues, every quest and diary, the tier, and the driest now. */
  async badgesFromGame(): Promise<void> {
    try {
      const [rec] = await this.badgesRecord();
      const k = this.game.kept;
      const facts: Facts = { ...skillFacts(k.skills), ...progressFacts({ quests: k.quests, diaries: k.diaries, combat: k.combat, counts: k.counts, music: k.music, worn: k.worn, inv: k.inv }) };
      // (a driest kept from kills counted whole, now that their shares have come: worked out again, once; sharedKills)
      const unshared = retireUnshared(rec, k.counts);
      const dry = await this.dryNow(await this.badgesClog());
      if (dry) facts.dry = dry;
      const dryWas = rec.dry ? rec.dry.n : 0;
      if (raise(rec, facts, Date.now()) || unshared) await this.badgesSave();
      if ((rec.dry ? rec.dry.n : 0) !== dryWas) this.droughtTell(rec);
      this.forecastCheck(dry, null);
    } catch { /* (never in a post's way) */ }
  }

  /** The collection log came (as now kept): its share, its pets, the driest, and a dry item had at last marked. */
  async badgesFromClog(data: unknown): Promise<void> {
    try {
      this.badgeClog = { data };
      const [rec] = await this.badgesRecord();
      const facts = clogFacts(data), dry = await this.dryNow(data);
      if (dry) facts.dry = dry;
      const was = (rec.dry?.items || []).filter((i) => !i.got).map((i) => i.id);
      const rose = raise(rec, facts, Date.now()), got = markGot(rec, hadSet(data));
      if (rose || got) await this.badgesSave();
      // (the drought: the Array's dry board, and a line in the aether when one breaks; 12/06/2026)
      if (rose || got) this.droughtTell(rec, got ? (rec.dry?.items || []).find((i) => i.got && was.includes(i.id)) : undefined);
      this.forecastCheck(dry, hadSet(data));
    } catch { /* (never in a log's way) */ }
  }

  /** PUT /_trips {"trips": [[fight id, …], …]}: the keeper's, from PUT /admin/trips/<channel> (12/03/2026; fights.ts's
   *  tripsTold): fights sent before trips were, put into trips; answers {"trips": [{id, fights: [id, …]}]}. */
  async tripsPut(request: Request): Promise<Response> {
    if (request.method !== "PUT") return new Response(null, { status: 405 });
    if (this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    const body = await request.json().catch(() => null);
    const got = tripsTold(await this.fightList(), body, newFightId);
    if (!Array.isArray(got) || (got.length === 2 && typeof got[0] === "number")) {
      const [st, why] = got as unknown as [number, string];
      return json({ error: why }, st);
    }
    const trips = new Map<string, string[]>();
    for (const f of got as Fight[]) {
      await this.ctx.storage.put("fight:" + f.id, f);
      const k = f.trip!.id; trips.set(k, [...(trips.get(k) || []), f.id]);
    }
    return json({ trips: [...trips].map(([id, fights]) => ({ id, fights })) });
  }

  /** POST /_badges {"year": true}: index.ts, once a year's posted to the record (counted once in each year it is).
   *  PUT /_badges {"record": n}: the keeper's, from PUT /admin/badges/<channel> (12/03/2026): the encounters a player
   *  recorded before the page began counting them, raised by hand, never lowered; answers {"record": n} as now kept. */
  async badgesTold(request: Request): Promise<Response> {
    if (request.method === "PUT" && this.meta.keyHash === null) return json({ error: "no outstation called that here" }, 404);
    if ((request.method !== "POST" && request.method !== "PUT") || this.meta.keyHash === null) return new Response(null, { status: 405 });
    const b = (await request.json().catch(() => null)) as { year?: unknown; record?: unknown; cheer?: unknown; salute?: unknown; first?: unknown } | null;
    const [rec] = await this.badgesRecord();
    const now = Date.now();
    if (request.method === "PUT") {
      const n = b ? b.record : undefined;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 1_000_000) return new Response("record: a whole number, 1 to 1000000", { status: 400 });
      if (raise(rec, { record: n }, now)) await this.badgesSave();
      return Response.json({ record: rec.record ? rec.record.n : 0 });
    }
    if (b && b.year === true && yearPosted(rec, new Date(now).getUTCFullYear(), now)) await this.badgesSave();
    // (12/08/2026: the aether's, a gz or o7 from another page; the Directory's, the firsts it found before it kept them)
    if (b && (b.cheer === true || b.salute === true)) { bump(rec, (b.cheer === true ? "cheer" : "salute") as BadgeId, now); await this.badgesSave(); }
    if (b && typeof b.first === "number" && Number.isInteger(b.first) && b.first > 0 && b.first < 1000 && raise(rec, { first: b.first } as Facts, now)) await this.badgesSave();
    return new Response(null, { status: 204 });
  }

  /** The badges as the page's proof carries them (badges.ts's badgesShown): to anyone for a page open to anyone and not
   *  marked unproven (as the chat's !outside: a name claimed by someone else, never proven, would show their game under
   *  the player's name); to the page's own key always. */
  async badgesField(own: boolean): Promise<{ badges?: ReturnType<typeof badgesShown>; titles?: ReturnType<typeof titlesOf>; drySince?: DrySince }> {
    if (!own && (this.meta.code || this.meta.unproven)) return {};
    try {
      const rec = (await this.badgesRecord())[0], shown = badgesShown(rec);
      // (and where a set that drops piece after piece is counted from, 12/16/2026: the page's goal list counts the next
      // piece from the same kills; badges.ts's drySince, storage "dry-since", already read with the badges)
      if (this.drySinceKept === undefined) this.drySinceKept = (await this.ctx.storage.get<DrySince>("dry-since")) || null;
      const since = this.drySinceKept && Object.keys(this.drySinceKept).length ? this.drySinceKept : null;
      // (and the titles, each with how far along: playstyle.ts, 12/06/2026)
      return { ...(Object.keys(shown).length ? { badges: shown } : {}), titles: titlesOf(rec as never), ...(since ? { drySince: since } : {}) };
    } catch { return {}; }
  }

  // ---- how they play (playstyle.ts, 12/06/2026): the new badges and the titles ----
  playRec: PlayState | null = null;
  async playState(): Promise<PlayState> {
    if (!this.playRec) this.playRec = readState(await this.ctx.storage.get("play"));
    return this.playRec;
  }
  /** A fight put up: the small hours (by the owner's time zone, once known), a trip's second wind, the steady run. */
  async playFight(fight: Fight): Promise<void> {
    try {
      const s = await this.playState(), got = fromFight(s, fight, readTz(this.meta.tz));
      await this.ctx.storage.put("play", s);
      if (!got.bump.length && !Object.keys(got.raise).length && !got.by) return;
      const [rec] = await this.badgesRecord(), now = Date.now();
      for (const id of got.bump) bump(rec, id as BadgeId, now);
      for (const [id, n] of Object.entries(got.by || {})) bump(rec, id as BadgeId, now, n as number);
      raise(rec, got.raise as Facts, now);
      await this.badgesSave();
    } catch { /* (never in a fight's way) */ }
  }
  /** The Directory's answer to a fight told: the other pages that fought its boss within the hour; each new one counts. */
  async playNear(fight: Fight, near: unknown[]): Promise<void> {
    try {
      const feed = near.filter((e): e is { channel: string; at: number; boss: string } => !!e && typeof e === "object" && typeof (e as any).channel === "string" && typeof (e as any).at === "number" && typeof (e as any).boss === "string");
      if (!feed.length) return;
      const s = await this.playState(), got = neighbours(s, this.name, { at: fight.at, boss: feed[0].boss }, feed);
      await this.ctx.storage.put("play", s);
      if (!got.length) return;
      const [rec] = await this.badgesRecord();
      bump(rec, "neighbour" as BadgeId, Date.now(), got.length);
      await this.badgesSave();
    } catch { /* (never in a fight's way) */ }
  }
  /** A new session after one that ended `ended`: the days off added up (fresh), the longest break kept (away). */
  async playSession(ended: number, now: number): Promise<void> {
    try {
      const days = daysOff(ended, now);
      const [rec] = await this.badgesRecord();
      // (a session logged: the regular's, 12/08/2026)
      bump(rec, "regular" as BadgeId, now);
      if (!days) { await this.badgesSave(); return; }
      bump(rec, "fresh" as BadgeId, now, days);
      raise(rec, { away: days } as Facts, now);
      await this.badgesSave();
    } catch { /* (never in a login's way) */ }
  }
  /** A world played on: one more for the globetrotter if it's new. */
  async playWorlds(world: unknown): Promise<void> {
    try {
      const s = await this.playState();
      if (!playWorld(s, world)) return;
      await this.ctx.storage.put("play", s);
      const [rec] = await this.badgesRecord();
      if (raise(rec, { globe: (s.worlds || []).length } as Facts, Date.now())) await this.badgesSave();
    } catch { /* (never in a message's way) */ }
  }
  /** The title the page wears, for the aether ({title: {name, place}}), if it's earned one and chosen it. */
  async titleWorn(): Promise<{ title?: { name: string; place: "pre" | "post" } }> {
    try {
      const layout = (await this.ctx.storage.get<{ data?: Record<string, unknown> }>("keep:layout"))?.data;
      if (!layout || !layout.title) return {};
      const t = worn((await this.badgesRecord())[0] as never, layout.title);
      return t ? { title: t } : {};
    } catch { return {}; }
  }
  /** The drought (12/06/2026): this page's driest told to the Directory's board (only a page on the open list, proven or
   *  vouched); and, when an item it was dry for came at last at its rate or past it, one line in the aether. */
  /** On the drought's list: a page on the open list, proven or vouched. */
  droughtable(): boolean {
    return !!this.name && this.meta.keyHash !== null && !this.meta.code && !this.meta.pending && !this.meta.unproven;
  }

  /** Forecasts (12/06/2026, forecast.ts): this page's open one settled from its own game (the item in its log a HIT,
   *  its kills past the mark a MISS) and told to the Directory; then, with none open, a new one from its driest now.
   *  `had`: the log's items when the log just came (null: the game's counts came). A request only when one settles or
   *  opens. */
  forecastCheck(dry: { n: number; items: { id: number; name: string; from: string[]; kills: number; got?: true; after?: string[] }[] } | null, had: Set<number> | null): void {
    if (this.env.FORECASTS !== "1") return;
    const f = this.meta.forecast, now = Date.now();
    if (f) {
      const kills = killsNow(this.game.kept.counts, f.from), side = outcome(f, kills, !!had && had.has(f.itemId));
      if (!side) return;
      delete this.meta.forecast;
      this.saveMeta();
      // (settled before the next is opened: the Directory takes them in order)
      const settled = this.tellDirectory("/forecast", JSON.stringify({ channel: this.name, settle: { id: f.id, side, kills } })).then(() => undefined, () => undefined);
      this.ctx.waitUntil(settled.then(() => this.forecastOpen(dry, had, now)));
      return;
    }
    this.forecastOpen(dry, had, now);
  }

  forecastOpen(dry: { n: number; items: { id: number; name: string; from: string[]; kills: number; got?: true; after?: string[] }[] } | null, had: Set<number> | null, now: number): void {
    if (this.meta.forecast || this.meta.forecastOff || !this.droughtable() || !dry) return;
    // (a set's next piece counted since a piece came is left out: its kills aren't the boss's whole count, the forecast's start)
    const item = dry.items.find((i) => !i.got && !i.after && !(had && had.has(i.id)));
    const made = item ? makeForecast(this.name, item, dry.n, now) : null;
    if (!made) return;
    this.meta.forecast = made;
    this.saveMeta();
    this.ctx.waitUntil(this.tellDirectory("/forecast", JSON.stringify({ channel: this.name, open: made })).then(() => undefined, () => undefined));
  }

  /** The owner asked (from the aether's socket, which knew them by their key) to be forecast or not: not, and the open
   *  one's called off, every stake back. */
  async forecastMe(request: Request): Promise<Response> {
    const on = new URL(request.url).searchParams.get("on") === "1";
    if (on === !this.meta.forecastOff) return json({ off: !on });
    if (on) delete this.meta.forecastOff; else { this.meta.forecastOff = true; delete this.meta.forecast; }
    this.saveMeta();
    await this.tellDirectory("/forecast", JSON.stringify({ channel: this.name, off: !on })).catch(() => undefined);
    return json({ off: !on });
  }

  droughtTell(rec: BadgeRecord, broke?: { name: string }): void {
    if (!this.name || this.meta.keyHash === null || this.meta.code || this.meta.pending || this.meta.unproven || !rec.dry) return;
    const d = rec.dry, items = d.items || [], open = items.find((i) => !i.got);
    const row = { channel: this.name, n: d.n, item: (open || items[0])?.name || "", got: !open && items.length > 0 };
    this.ctx.waitUntil(this.tellDirectory("/drought", JSON.stringify(row)).then(() => undefined, () => undefined));
    if (broke && d.n >= 1) {
      this.ctx.waitUntil(this.env.AETHER.get(this.env.AETHER.idFromName("aether")).fetch("https://aether/_drought",
        { method: "POST", body: JSON.stringify({ page: this.name, item: broke.name, x: d.n }) }).then(() => undefined, () => undefined));
    }
  }

  async revoke(): Promise<Response> {
    this.meta.keyHash = null;
    delete this.meta.pending; // (handed out again later, it's pending only if an invite hands it out)
    delete this.meta.supporter; // (the name's gone: its thanks go with it; index.ts takes it off the keeper's list)
    delete this.meta.researcher; // (and the field researcher's mark, likewise)
    delete this.meta.founder; // (and its founder's number: the Directory leaves its place empty)
    delete this.meta.tends;
    delete this.meta.edits;
    this.saveMeta(); // (after the deletes, 12/03/2026: they went in memory only, till the next save)
    // (its badges too: the name handed out again starts with none; badges.ts)
    this.badgeRec = null;
    this.badgeClog = null;
    this.hiKillsKept = undefined;
    this.drySinceKept = undefined;
    await this.ctx.storage.delete(["badges", "badges-v", "hikills", "dry-since", "dry-sets"]); // (and the kills and sets the driest counted from)
    for (const role of ["transmit", "desk", "sound", "game", "tend"] as Role[]) {
      for (const ws of this.sockets(role)) this.close(ws, 4003, "this channel was taken back");
    }
    this.clearGame();
    await this.dropEmotes(); // (its emotes go with it: emotes.ts)
    this.offAir();
    return new Response(null, { status: 204 });
  }
}

// Dink's JSON: the payload_json part of a multipart post, or a plain JSON body
/** "0.10.2" as [0, 10, 2]; anything after a "-" or "+" (a pre-release) is left out, a part that isn't a number is 0. */
export function versionNumbers(v: string): number[] {
  const core = v.trim().replace(/^[vV]/, "").split(/[-+]/, 1)[0];
  const parts = core.split(".").slice(0, 3).map((p) => (/^\d+$/.test(p) ? parseInt(p, 10) : 0));
  while (parts.length < 3) parts.push(0);
  return parts;
}

/** Whether a client saying version v is older than min (no min, or no version said: never). */
export function tooOld(v: string | null, min: string): boolean {
  if (!min || v === null) return false;
  const a = versionNumbers(v), b = versionNumbers(min);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

async function dinkPayload(request: Request): Promise<unknown> {
  try {
    const type = (request.headers.get("content-type") || "").toLowerCase();
    if (type.startsWith("multipart/")) {
      const form = await request.formData();
      const part = form.get("payload_json");
      if (part === null) return null;
      return JSON.parse(typeof part === "string" ? part : await (part as Blob).text());
    }
    return JSON.parse(await request.text());
  } catch {
    return null;
  }
}

