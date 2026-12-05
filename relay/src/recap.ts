// An encounter's recap (12/05/2026): two or three plain sentences about one fight on a player's page, written by a
// small language model on Cloudflare's Workers AI, grounded in what the recording's ticks say: Debrief's coach
// (jhmcubed/debrief, src/coach/coach.ts) reads the recording where reading it is free (the reader's browser, or the
// Outside MCP server on the player's own computer) and sends its numbers here.
//
//   POST /recap/<channel>/<id>[?code=<watch code>]   body {"facts": RecapFacts}
//        200 {"id", "recap", "facts", "model", "cached": bool, "at"}; 400 facts that don't fit the fight; 404 no such
//        encounter for this reader; 429 the fight's or the day's recaps used up; 503 Workers AI didn't answer
//
// Why the reading isn't done here: a recording is up to 8 MB of JSON lines, and a Worker on the Free plan has 10 ms
// of CPU a request. Why that's safe to trust anyway:
// - Only numbers are taken from the sender (TickFacts below, each checked and bounded by the fight's own length), so
//   nothing a browser writes can reach the model as words: no prompt injection. The boss, the kill count, the kill
//   time and the page's earlier kills come from the relay's own record of the fight (encounterFacts).
// - The numbers are cross-checked with the relay's own (the fight's length, whether they died, the game's kill time).
// - A recap is kept under the SHA-256 of the facts it was written from. Debrief's coach is deterministic, so every
//   honest reader of a fight sends the same facts and gets the one recap written for them; a made-up set of numbers
//   gets a recap of its own that no honest reader is ever shown. Content-addressed, it can't be poisoned.
// - Each fight keeps RECAP_VERSIONS at most, and the relay writes RECAP_DAY a day at most, so nobody can spend the
//   account's free allowance (other parts of Outside use it too).
//
// What it costs, with nothing to pay: Workers AI's free 10,000 Neurons a day (reset 00:00 UTC; past them a request
// fails, the Free plan never bills). RECAP_MODEL (Llama 3.1 8B, fp8 fast) is about 4,100 Neurons a million tokens in and
// 34,900 out (12/05/2026); a recap is about 700 in and 120 out, so about 7 Neurons, and RECAP_DAY of them at most about
// 1,400 (the ASCII maker on outside.wiki has its own cap). A read is one Worker request, one Durable Object request (the channel's list: a fight kept to themselves,
// taken down or on a friends-only page without its code is never recapped) and one R2 read; a new recap, one R2 write.
// It's in limits.ts's writes lane (a POST).

import { bossKey, timeSeconds, type Fight, type TimeEntry } from "./fights";

export const RECAP_MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
export const RECAP_V = 1; // (raise it when the prompt changes: every recap is written again when next asked)
export const COACH_VS = [1]; // the versions of Debrief's coach whose facts are taken (its COACH_V)
export const RECAP_MOST = 600; // characters of a recap at most
export const RECAP_VERSIONS = 3; // recaps kept for one fight at most (sets of facts it was asked with)
export const RECAP_DAY = 200; // new recaps the relay writes in a day (UTC) at most

/** Workers AI's binding, as much of it as a recap uses. */
export interface RecapAi {
  run(model: string, input: { messages: { role: string; content: string }[]; max_tokens?: number; temperature?: number }): Promise<unknown>;
}

/** What the relay's own record says of the fight: the boss, the game's kill time and count, the page's earlier kills. */
export interface EncounterFacts {
  boss: string;
  died: boolean;
  kill_count?: number;
  kill_time?: string; // the game's time for the kill, as written
  personal_best?: string; // the best the game named, when this wasn't it
  new_personal_best?: boolean;
  team?: string;
  earlier_kills_timed?: number; // the page's earlier kill times for this boss
  earlier_best?: string; // the quickest of them
  earlier_average?: string; // their mean, as m:ss
  rank?: number; // where this time falls among them and it (1: the quickest)
  trip_kill?: number; // its place in a trip of kills
}

/** What the recording's ticks say, as Debrief's coach counted them (its recapFacts): numbers only. */
export interface TickFacts {
  v: number;
  length: number;
  kill_seconds: number | null;
  died: boolean;
  attacks: number;
  specials: number;
  lost_ticks: number;
  no_target_ticks: number;
  lost_stretches: { from: number; ticks: number; phase: number | null }[];
  weapon_swaps: number;
  lost_after_swaps: number;
  hits_taken: number;
  damage_taken: number;
  damage_taken_unprotected: number;
  biggest_hits: { t: number; amount: number; protected: boolean }[];
  protection_off_ticks: number;
  phase_ticks: number[];
}

const mmss = (s: number) => {
  const m = Math.floor(s / 60), r = s - m * 60;
  const rs = r.toFixed(r % 1 ? 1 : 0);
  return m + ":" + (r < 10 ? "0" : "") + rs;
};

/** The relay's own facts for one fight, from it and the page's history of kill times (oldest first, as the list gives). */
export function encounterFacts(fight: Fight, history: TimeEntry[]): EncounterFacts {
  const boss = (fight.label || "").trim() || (fight.foe || "").trim() || "an encounter";
  const f: EncounterFacts = { boss, died: !!fight.died };
  if (fight.kc) f.kill_count = fight.kc;
  const time = (fight.times || []).find((k) => k.by !== "outside") || (fight.times || [])[0];
  if (time) {
    f.kill_time = time.time;
    if (time.best) f.new_personal_best = true;
    else if (time.pb) f.personal_best = time.pb;
    if (time.team) f.team = time.team;
    const key = bossKey(time.boss || boss), sec = timeSeconds(time.time);
    const earlier = history.filter((e) => e.key === key && e.at < fight.at && (e.team || "") === (time.team || "") && (e.by || "") === (time.by || ""))
      .map((e) => timeSeconds(e.time)).filter((s) => Number.isFinite(s) && s > 0);
    if (earlier.length && Number.isFinite(sec)) {
      f.earlier_kills_timed = earlier.length;
      f.earlier_best = mmss(Math.min(...earlier));
      f.earlier_average = mmss(earlier.reduce((a, b) => a + b, 0) / earlier.length);
      f.rank = 1 + earlier.filter((s) => s < sec).length;
    }
  }
  if (fight.trip) f.trip_kill = fight.trip.no;
  return f;
}

/** The sender's facts checked: exactly TickFacts's fields, each a bounded whole number (or a boolean), and in keeping
 *  with the relay's own record of the fight. The facts rebuilt field by field (so nothing else rides along), or why not. */
export function checkTickFacts(raw: unknown, fight: Fight): { facts: TickFacts } | { error: string } {
  const no = (why: string) => ({ error: "facts: " + why });
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return no("not an object");
  const r = raw as Record<string, unknown>;
  const T = Math.max(1, fight.ticks || 0);
  const int = (v: unknown, most: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= most;
  const KEYS = ["v", "length", "kill_seconds", "died", "attacks", "specials", "lost_ticks", "no_target_ticks", "lost_stretches", "weapon_swaps",
    "lost_after_swaps", "hits_taken", "damage_taken", "damage_taken_unprotected", "biggest_hits", "protection_off_ticks", "phase_ticks"];
  const extra = Object.keys(r).filter((k) => !KEYS.includes(k));
  if (extra.length) return no("unknown field " + extra[0]);
  if (!int(r.v, 1000) || !COACH_VS.includes(r.v)) return no("v is a coach version this relay takes (" + COACH_VS.join(", ") + ")");
  for (const k of ["length", "attacks", "specials", "lost_ticks", "no_target_ticks", "weapon_swaps", "lost_after_swaps", "hits_taken", "protection_off_ticks"])
    if (!int(r[k], T)) return no(k + " is a whole number from 0 to the fight's ticks (" + T + ")");
  for (const k of ["damage_taken", "damage_taken_unprotected"]) if (!int(r[k], 1_000_000)) return no(k + " is a whole number");
  if (typeof r.died !== "boolean") return no("died is true or false");
  if (r.died !== !!fight.died) return no("died isn't what the fight says");
  if ((r.damage_taken_unprotected as number) > (r.damage_taken as number)) return no("more damage unprotected than taken");
  if ((r.lost_after_swaps as number) > (r.lost_ticks as number)) return no("more lost after swaps than lost");
  let killSeconds: number | null = null;
  if (r.kill_seconds !== null) {
    if (typeof r.kill_seconds !== "number" || !Number.isFinite(r.kill_seconds) || r.kill_seconds < 0 || r.kill_seconds > 36000) return no("kill_seconds is seconds, or null");
    killSeconds = Math.round(r.kill_seconds * 100) / 100;
    const told = (fight.times || []).find((k) => k.by !== "outside");
    if (told && Math.abs(timeSeconds(told.time) - killSeconds) > 1.2) return no("kill_seconds isn't the game's kill time");
  }
  const arr = (v: unknown, most: number): v is unknown[] => Array.isArray(v) && v.length <= most;
  if (!arr(r.lost_stretches, 3)) return no("lost_stretches is 3 at most");
  if (!arr(r.biggest_hits, 3)) return no("biggest_hits is 3 at most");
  if (!arr(r.phase_ticks, 12)) return no("phase_ticks is 12 at most");
  const stretches: TickFacts["lost_stretches"] = [];
  for (const x of r.lost_stretches) {
    const o = (x || {}) as Record<string, unknown>;
    if (Object.keys(o).sort().join() !== "from,phase,ticks" || !int(o.from, T) || !int(o.ticks, T) || (o.phase !== null && !int(o.phase, 12)))
      return no("a lost stretch is {from, ticks, phase}");
    stretches.push({ from: o.from as number, ticks: o.ticks as number, phase: o.phase as number | null });
  }
  const hits: TickFacts["biggest_hits"] = [];
  for (const x of r.biggest_hits) {
    const o = (x || {}) as Record<string, unknown>;
    if (Object.keys(o).sort().join() !== "amount,protected,t" || !int(o.t, T) || !int(o.amount, 1000) || typeof o.protected !== "boolean")
      return no("a big hit is {t, amount, protected}");
    hits.push({ t: o.t as number, amount: o.amount as number, protected: o.protected as boolean });
  }
  const phases: number[] = [];
  for (const x of r.phase_ticks) { if (!int(x, T)) return no("phase_ticks are ticks"); phases.push(x); }
  return { facts: {
    v: r.v, length: r.length as number, kill_seconds: killSeconds, died: r.died, attacks: r.attacks as number, specials: r.specials as number,
    lost_ticks: r.lost_ticks as number, no_target_ticks: r.no_target_ticks as number, lost_stretches: stretches,
    weapon_swaps: r.weapon_swaps as number, lost_after_swaps: r.lost_after_swaps as number, hits_taken: r.hits_taken as number,
    damage_taken: r.damage_taken as number, damage_taken_unprotected: r.damage_taken_unprotected as number, biggest_hits: hits,
    protection_off_ticks: r.protection_off_ticks as number, phase_ticks: phases,
  } };
}

/** The messages a recap is asked with. */
export function recapMessages(encounter: EncounterFacts, ticks: TickFacts): { role: string; content: string }[] {
  return [
    { role: "system", content:
      "You write a short recap of one Old School RuneScape boss encounter for the player's page, like a calm coach. Use " +
      "only the facts in the JSON you're given: never invent names, gear, mechanics, mistakes or numbers. Two or three " +
      "plain sentences, lower case, no emoji, no hashtags, no headings, no advice beyond what the numbers show. " +
      "\"encounter\" is the game's record: kill_time is the game's own time (prefer it), rank among earlier kills (1 is " +
      "their quickest). \"ticks\" is read from the recording, one tick is 0.6 seconds: lost_ticks are ticks a weapon was " +
      "ready and a target alive but no attack began; lost_stretches are the longest runs of them (from is the tick it " +
      "began; phase is the boss's phase number, 1 first); damage_taken_unprotected is damage taken with no protection " +
      "prayer up; protection_off_ticks are ticks the boss was alive with no protection prayer up; phase_ticks is each " +
      "phase's length. Say how it went, then the one or two numbers most worth their attention." },
    { role: "user", content: JSON.stringify({ encounter, ticks }) },
  ];
}

/** A model's answer made into a recap: its text, trimmed, unquoted, one paragraph, RECAP_MOST at most; "" if none. */
export function cleanRecap(out: unknown): string {
  let t = typeof out === "string" ? out : (out && typeof (out as { response?: unknown }).response === "string" ? (out as { response: string }).response : "");
  t = t.replace(/\s+/g, " ").trim().replace(/^["'“]+|["'”]+$/g, "").trim();
  if (t.length > RECAP_MOST) {
    const cut = t.slice(0, RECAP_MOST), end = cut.lastIndexOf(". ");
    t = end > 80 ? cut.slice(0, end + 1) : cut.trimEnd() + "…";
  }
  return t;
}

/** A fight's recaps, one object (so taking the fight down takes them with it: channel.ts dropFights). */
export const recapKey = (channel: string, id: string) => "recaps/" + channel + "/" + id + ".json";
const dayKey = (now: number) => "recaps/day/" + new Date(now).toISOString().slice(0, 10) + ".json";

interface Written { recap: string; model: string; at: number }
interface Kept { v: number; by: Record<string, Written> } // (by the SHA-256 of the facts it was written from)

async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}

export type RecapResult =
  | { recap: string; facts: { encounter: EncounterFacts; ticks: TickFacts }; model: string; cached: boolean; at: number }
  | { error: string; status: number };

/** The recap for a fight the reader may see, from facts its recording gave: the one kept for the same facts, else a
 *  new one, kept. */
export async function recapFor(env: { AI?: RecapAi; CLIPS?: R2Bucket }, channel: string, fight: Fight, history: TimeEntry[], raw: unknown, now = Date.now()): Promise<RecapResult> {
  if (fight.glimpse) return { error: "recaps are for encounters, not glimpses", status: 404 };
  const checked = checkTickFacts(raw, fight);
  if ("error" in checked) return { error: checked.error, status: 400 };
  const facts = { encounter: encounterFacts(fight, history), ticks: checked.facts };
  const hash = await sha256(JSON.stringify(facts));
  const key = recapKey(channel, fight.id);
  let kept: Kept = { v: RECAP_V, by: {} };
  if (env.CLIPS) {
    try {
      const o = await env.CLIPS.get(key);
      if (o) {
        const k = JSON.parse(await o.text()) as Kept;
        if (k.v === RECAP_V && k.by && typeof k.by === "object") kept = k;
      }
    } catch { /* (unreadable: written again) */ }
  }
  const had = kept.by[hash];
  if (had) return { recap: had.recap, facts, model: had.model, cached: true, at: had.at };
  if (Object.keys(kept.by).length >= RECAP_VERSIONS) return { error: "this encounter has had all the recaps it may: its facts keep changing", status: 429 };
  if (!env.AI) return { error: "recaps aren't on here", status: 503 };
  // (the day's count: one small object, read and written with each new recap; near enough under a race)
  let day = 0;
  if (env.CLIPS) {
    try { const o = await env.CLIPS.get(dayKey(now)); if (o) day = Number((JSON.parse(await o.text()) as { n?: number }).n) || 0; } catch { /* (none yet) */ }
    if (day >= RECAP_DAY) return { error: "the day's recaps are written: try again after 00:00 UTC", status: 429 };
  }
  let out: unknown;
  try {
    out = await env.AI.run(RECAP_MODEL, { messages: recapMessages(facts.encounter, facts.ticks), max_tokens: 180, temperature: 0.3 });
  } catch {
    return { error: "no recap can be written right now (the day's free allowance may be used up): try again after 00:00 UTC", status: 503 };
  }
  const recap = cleanRecap(out);
  if (!recap) return { error: "the model gave no recap: try again", status: 502 };
  if (env.CLIPS) {
    kept.by[hash] = { recap, model: RECAP_MODEL, at: now };
    try {
      await env.CLIPS.put(key, JSON.stringify(kept), { httpMetadata: { contentType: "application/json" } });
      await env.CLIPS.put(dayKey(now), JSON.stringify({ n: day + 1 }), { httpMetadata: { contentType: "application/json" } });
    } catch { /* (served all the same) */ }
  }
  return { recap, facts, model: RECAP_MODEL, cached: false, at: now };
}
