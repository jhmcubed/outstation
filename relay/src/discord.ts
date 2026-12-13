// A page's fights posted to its owner's own Discord (12/04/2026; ghillie's claude/outstation.md; Jace: "people should be
// able to filter which ones get posted to Discord, like recordings for PB's or clogs rather than all of them. Still allow
// for all of them to be posted if the user decides for that").
//
// The owner pastes a Discord webhook (Server Settings → Integrations → Webhooks → Copy Webhook URL) into Edit my page and
// ticks which fights go: every fight, personal bests, collection log slots, or the ones they keep for good. The relay
// posts the fight's outside.wiki link there, which Discord unfurls as the fight (outside.wiki's fightPreview). Nothing
// new from the plugin: the relay already has every fight, its slots (update 9) and, once a page has read them, its times.
//
//   GET  /fights/<channel>?discord=1               the owner's: {"discord": {set, all, best, slots, kept, broken?, posted,
//                                                  hooks}} (a webhook itself is sent back only shortened, or whole when
//                                                  asked for by ?reveal=; update 11's several webhooks, below)
//   POST /fights/<channel>?discord=1               the owner's: {"url"?: a webhook, or "" to take it away, "all"?, "best"?,
//                                                  "slots"?, "kept"?: booleans}; anything left out stays as it was
//   POST /fights/<channel>?discord=1&test=1        the owner's: a test message to the webhook now
//
// When a fight goes (channel.ts discordMaybe), once each, newest first, only one shown to anyone (never one kept to
// themselves nor an unlisted one, whose link the owner keeps to themselves):
//   - put up: with "all"; with "slots" when it filled a collection log slot; with "best" when its meta carried a
//     personal best;
//   - its times read (?times=1, the owner's page reading the recording): with "best" when they newly hold a personal best
//     and the fight went up within the day (12/13/2026: older ones read later were posted as news).
//     Since update 10 (12/04/2026) the plugin reads the game's time lines itself (EncounterTimes.java) and sends them
//     in the upload's meta, so a PB goes as it's put up; a fight from an older plugin goes when a page has read it;
//   - kept for good (?kept=1): with "kept";
//   - shown to anyone after being kept to themselves (?public=1): whatever it would have gone for when it was put up;
//   - a glimpse (update 10: a pet, a level, a log slot, a combat task outside a fight), put up or shown: with "glimpses"
//     (true when never set), its own line.
// The webhook's own answer: a 404 or 401 means it was deleted in Discord, so it's let go and Edit my page says why
// (broken); a 429 or a failure is let go for that fight alone. Discord allows a webhook about 30 messages a minute;
// the relay takes at most FIGHTS_AN_HOUR fights an hour, so a page never comes near it.
//
// Only Discord's own webhook addresses are taken (WEBHOOK), so the relay can't be pointed at anything else.
//
// The picture (12/05/2026, Jace: "showing a reconstructed moment with that drop, pb, pet, level etc. ... in the preview
// card"): a fight with a scene moment waits for its moment to be drawn before it's posted, so Discord's preview shows
// the moment itself, with what happened written over it, rather than the page's card. Cloudflare's free plan gives a
// request 10 ms, far too little to draw a moment of 2 MB, so the drawing is done by a GitHub workflow in this repository
// (.github/workflows/moment-card.yml, tools/moment-card: the moment drawn by outside.wiki's own moment.js in headless
// Chromium). Since update 10 the plugin draws it itself as the fight goes up (MomentCard.java: the moment turning once,
// a looping GIF of 400 by 210, as a profile's tile turns; Jace: "an animated rotating gif of the moment"), so such a
// fight is posted at once, its picture as the post's own embed so the GIF plays; the workflow is for older plugins'
// fights.: the relay starts it with the GitHub token CARD_DISPATCH (repository_dispatch "moment-card", with the words
// cardWords gives), the workflow sends the picture back to POST /admin/fights/<channel>/<id>/card with CARD_TOKEN, the
// relay keeps it in R2 (fights.ts's cardKey; served at /fights/<channel>/<id>/card.png to whoever may open the fight,
// outside.wiki's fight preview using it as its picture) and posts. A post whose picture hasn't come within CARD_WAIT
// goes without it (the channel's alarm), as one does when CARD_DISPATCH isn't set or the fight has no moment. Nothing
// about which fights go, or when they're uploaded, changes.

import type { Fight, Glimpse } from "./fights";
import { fightName } from "./fights";

export const WEBHOOK = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/(\d{15,22})\/([A-Za-z0-9_-]{30,100})$/;
export const POSTED_MOST = 200;

export interface DiscordHook {
  url: string;
  all: boolean;
  best: boolean;
  slots: boolean;
  kept: boolean;
  glimpses?: boolean; // (update 10) each glimpse (a pet, a level, a log slot, a combat task) as it goes up; true when unset
  broken?: string; // why it stopped (the webhook deleted in Discord), until a new one's pasted
}

/** What's stored: the first webhook as update 10 kept its one, and (update 11) the others, each with its own ticks. */
export interface DiscordSet extends DiscordHook {
  more?: DiscordHook[];
}

export const DISCORD_NONE: DiscordSet = { url: "", all: false, best: true, slots: true, kept: true, glimpses: true };

// ---- several webhooks (update 11, 12/05/2026; ghillie deferred it from update 10: "multiple webhooks each with their
// own ticks, like Dink", and "a shortened webhook URL with the full one behind an eye button") ----
//
//   GET  ?discord=1            adds "hooks": [{short, all, best, slots, kept, glimpses, broken?}], every webhook in order
//                              (the first is the one update 10's plugin and the older page show as "the webhook")
//   GET  ?discord=1&reveal=<i> the same, with webhook i's whole address as its "url" (the plugin's eye button), the
//                              owner's only, as every ?discord=1 is
//   POST ?discord=1            {"hooks": [{url, all, best, slots, kept, glimpses}]}: the whole list, in order, at most
//                              HOOKS_MOST (a hook's "url" may be left out as {"keep": i}: webhook i as it is stored, its
//                              ticks given beside it), so the plugin needn't hold a webhook to change its ticks;
//                              without "hooks", the first's, as update 10 sends
//   POST ?discord=1&test=1&hook=<i>  the test message to webhook i (0 when left out)
// Each webhook has its own "posted" list (storage "discordPosted:<webhook id>", update 10's "discordPosted" read as the
// first's), so a fight goes once to each webhook whose ticks it meets.

export const HOOKS_MOST = 5;

/** Every webhook set, in order. */
export function hooksOf(s: DiscordSet): DiscordHook[] {
  const { more, ...first } = s;
  return [first, ...(more || [])].filter((h) => h.url);
}

/** The list stored as the first and the rest; none: `ticks` kept with no webhook (update 10's way). */
export function hooksSet(hooks: DiscordHook[], ticks: DiscordHook): DiscordSet {
  const list = hooks.filter((h) => h.url).slice(0, HOOKS_MOST);
  if (!list.length) {
    const { more: _, broken: __, ...first } = ticks as DiscordSet;
    return { ...first, url: "" };
  }
  const [first, ...more] = list;
  return more.length ? { ...first, more } : { ...first };
}

/** A webhook's id, Discord's number in its address (the key its posted list is kept by), or "" */
export function hookId(url: string): string {
  return WEBHOOK.exec(url)?.[1] || "";
}

/** A webhook's address shortened to show: its host, the id's last 4 and the token's first 4 ("discord.com/…5678/abcd…",
 *  narrow enough for the plugin's side tab). */
export function hookShort(url: string): string {
  const m = WEBHOOK.exec(url);
  if (!m) return "";
  const host = url.replace(/^https:\/\//, "").replace(/\/.*$/, "");
  return host + "/…" + m[1].slice(-4) + "/" + m[2].slice(0, 4) + "…";
}

/** What the owner sent, put over what was set: [status, reason] when it won't do. With "hooks", the whole list (update
 *  11); else the first webhook's alone, the rest kept (update 10's plugin and page). */
export function discordAsked(had: DiscordSet, body: unknown): DiscordSet | [number, string] {
  if (!body || typeof body !== "object" || Array.isArray(body)) return [400, "send {url, all, best, slots, kept, glimpses}"];
  const b = body as Record<string, unknown>;
  if (b.hooks !== undefined) {
    if (!Array.isArray(b.hooks)) return [400, "hooks is a list"];
    if (b.hooks.length > HOOKS_MOST) return [400, "at most " + HOOKS_MOST + " webhooks"];
    const stored = hooksOf(had), list: DiscordHook[] = [], seen = new Set<string>();
    for (const h of b.hooks as unknown[]) {
      if (!h || typeof h !== "object" || Array.isArray(h)) return [400, "each webhook is {url, all, best, slots, kept, glimpses}"];
      const o = h as Record<string, unknown>;
      let base: DiscordHook = { ...DISCORD_NONE, url: "" };
      if (o.keep !== undefined) {
        if (typeof o.keep !== "number" || !stored[o.keep]) return [400, "no webhook " + String(o.keep) + " to keep"];
        base = { ...stored[o.keep] };
      } else {
        const same = typeof o.url === "string" ? stored.find((x) => x.url === (o.url as string).trim()) : undefined;
        if (same) base = { ...same };
      }
      const one = hookAsked(base, o);
      if (Array.isArray(one)) return one;
      if (!one.url) continue;
      if (seen.has(one.url)) return [400, "that webhook is in the list twice"];
      seen.add(one.url);
      list.push(one);
    }
    return hooksSet(list, had);
  }
  const first = hookAsked(had, b);
  if (Array.isArray(first)) return first;
  const { more, ...one } = first as DiscordSet;
  return hooksSet([one, ...(more || []).filter((h) => h.url !== one.url)], one);
}

/** One webhook's address and ticks, put over what it had. */
function hookAsked(had: DiscordHook, b: Record<string, unknown>): DiscordHook | [number, string] {
  const next: DiscordHook = { ...had };
  if (b.url !== undefined) {
    if (typeof b.url !== "string") return [400, "the webhook is a Discord webhook's address"];
    const u = b.url.trim();
    if (u && !WEBHOOK.test(u)) return [400, "that isn't a Discord webhook: in Discord, Server Settings, Integrations, Webhooks, Copy Webhook URL"];
    if (u !== had.url) delete next.broken;
    next.url = u;
  }
  for (const k of ["all", "best", "slots", "kept", "glimpses"] as const) {
    if (b[k] === undefined) continue;
    if (typeof b[k] !== "boolean") return [400, k + " is true or false"];
    next[k] = b[k] as boolean;
  }
  return next;
}

/** What the owner's page is told: never a webhook itself, but each shortened, and the one asked for (`reveal`) whole. */
export function discordShown(s: DiscordSet, posted: number, reveal = -1): Record<string, unknown> {
  const hooks = hooksOf(s).map((h, i) => ({ short: hookShort(h.url), ...(i === reveal ? { url: h.url } : {}), all: h.all, best: h.best, slots: h.slots,
    kept: h.kept, glimpses: h.glimpses !== false, ...(h.broken ? { broken: h.broken } : {}) }));
  return { set: !!s.url, all: s.all, best: s.best, slots: s.slots, kept: s.kept, glimpses: s.glimpses !== false, ...(s.broken ? { broken: s.broken } : {}), posted, hooks };
}

export type DiscordWhy = "put" | "times" | "kept" | "shown";

/** Why this fight goes to Discord now, or null: what the owner ticked, and what just happened to it. */
export function discordReason(s: DiscordHook, f: Fight, why: DiscordWhy): "fight" | "best" | "slots" | "kept" | "glimpse" | null {
  if (!s.url || s.broken || f.public !== true) return null;
  // (a glimpse, update 10: with its own tick as it's put up or shown, else as a slot or kept as any fight)
  if (f.glimpse && (why === "put" || why === "shown") && s.glimpses !== false) return "glimpse";
  // (update 11: an encounter marked with a glimpse's kind, a raid's purple or a kill count milestone, goes with the
  // glimpses' tick too: one post, its words naming every mark)
  if (f.marks?.length && (why === "put" || why === "shown") && s.glimpses !== false) return "glimpse";
  const best = !!f.times?.some((t) => t.best), slots = !!f.slots?.length;
  if (why === "kept") return s.kept && f.kept ? "kept" : null;
  if (why === "times") return s.best && best ? "best" : null;
  // put up, or shown to anyone now
  if (s.best && best) return "best";
  if (s.slots && slots) return "slots";
  // (a trip's walk out, the teleport after its last kill, isn't a kill: never an "every fight" post, which went up with
  // the page's card for want of a moment; 12/05/2026, ghillie testing update 10)
  if (s.all && !f.trip?.end) return "fight";
  if (why === "shown" && s.kept && f.kept) return "kept";
  return null;
}

/** "1:48" → "1:48"; ticks → m:ss when the game gave no time. */
/** A raid's short name, as players say it (12/06/2026, Jace: "it should probably just say CoX, ToA, TFA, or ToB"), from
 *  the fight's label, or "": not a raid. The plugin's MomentCard.raidShort says the same on the picture. */
export function raidShort(label?: string): string {
  const l = label || "";
  return l.startsWith("Chambers of Xeric") ? "CoX" : l.startsWith("Theatre of Blood") ? "ToB" : l.startsWith("Tombs of Amascut") ? "ToA"
    : l.startsWith("The Fractured Archive") || l.startsWith("Fractured Archive") ? "TFA" : "";
}

export function fightLength(f: Fight): string {
  const t = f.times?.find((x) => x.best) ?? f.times?.[f.times.length - 1];
  if (t) return t.time;
  const s = Math.round(f.ticks * 0.6);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

/** The message: one line in Discord's markdown, and the fight's link on its own (Discord unfurls it as the fight). */
/** The posts' own picture: the game's ✼ (RuneScape Large's, as outside.wiki's mark draws it) in lime on black, crisp
 *  at Discord's sizes (12/05/2026, Jace: "use the osrs star for the discord webhook icon/profile picture"). */
export const AVATAR = "https://outside.wiki/discord-avatar.png?v=4"; // (?v= when the picture changes: Discord keeps a picture by its address)

export function discordMessage(name: string, channel: string, f: Fight, reason: "fight" | "best" | "slots" | "kept" | "glimpse" | "test"): Record<string, unknown> {
  const clean = (s: string) => s.replace(/[\\*_~`|>#@<[\]()]/g, "").slice(0, 60);
  const who = clean(name || channel), foe = clean(raidShort(f.label) || fightName(f));
  const link = "https://outside.wiki/" + encodeURIComponent(channel) + "/fight/" + f.id;
  let line: string;
  if (reason === "test") line = `✼ **${who}**'s fights will be posted here, from outside.wiki`;
  else if (reason === "best") line = `✼ **${who}** · ${foe} · new personal best, ${fightLength(f)}${f.times?.find((x) => x.best)?.by === "outside" ? " (timed by Outside)" : ""}`;
  else if (reason === "slots") line = `✼ **${who}** · ${foe} · new collection log slot${f.slots!.length > 1 ? "s" : ""}: ${f.slots!.map(clean).join(", ")}`;
  else if (reason === "glimpse") line = `✼ **${who}** · ${glimpseWords(f, foe)}`;
  else if (reason === "kept") line = `✼ **${who}** · ${foe} · kept for good · ${fightLength(f)}`;
  else line = `✼ **${who}** · ${foe} · ${f.died ? "fell after " + fightLength(f) : (kcWords(f) ? kcWords(f) + " · " : "") + fightLength(f)}`;
  // (with the moment's picture, update 10: the post carries it as its own embed, so a turning GIF plays in Discord, and
  // the link in <> so Discord doesn't unfurl it a second time)
  if (reason !== "test" && f.card) {
    const picture = "https://relay.ghillie.workers.dev/fights/" + encodeURIComponent(channel) + "/" + f.id + "/card." + (f.card.type || "png");
    // (12/05/2026, ghillie: each post says what kind it is, in its line, its title and its picture's caption alike)
    const kind = reason === "best" ? "new personal best" : reason === "slots" ? "new collection log slot" + (f.slots!.length > 1 ? "s" : "")
      : reason === "kept" ? "kept for good" : f.died ? "fell" : kcWords(f);
    const title = f.glimpse ? `${glimpseWords(f, foe)} · ${who}'s glimpse` : reason === "glimpse" ? `${glimpseWords(f, foe)} · ${who}'s fight`
      : `${foe}${kind ? " · " + kind : ""} · ${who}'s fight`;
    return {
      content: line + "\n<" + link + ">",
      username: "Outside", avatar_url: AVATAR,
      allowed_mentions: { parse: [] },
      embeds: [{ title: title.slice(0, 256), url: link, color: 0xb9ff00, image: { url: picture } }],
    };
  }
  return {
    content: reason === "test" ? line + "\nhttps://outside.wiki/" + encodeURIComponent(channel) : line + "\n" + link,
    username: "Outside", avatar_url: AVATAR,
    allowed_mentions: { parse: [] },
  };
}

/** A kill's count as the game gave it in the fight ("kc 1,198"), or "" when it gave none (12/05/2026, ghillie: an every
 *  kill post names its kill count, where the picture said "recovered footage" again). */
export function kcWords(f: Fight): string {
  return f.kc && f.kc > 0 ? "kc " + f.kc.toLocaleString("en-US") : "";
}

/** A glimpse in words, for its post: "a pet: Heron", "Fishing level 99", "a new collection log slot: Heron"; with its
 *  marks after (update 11: "elite clue 412 · a big drop: 3rd age amulet worth 9.1M"); an encounter marked, its foe and
 *  its marks ("Chambers of Xeric · a purple: Twisted bow"). */
export function glimpseWords(f: Fight, foe: string): string {
  const own = f.glimpse ? markWords(f.glimpse, foe) : foe;
  return [own, ...(f.marks ?? []).map((m) => markWords(m.kind, m.what))].join(" · ");
}

/** One kind's words. */
export function markWords(kind: Glimpse, what: string): string {
  const w = what.replace(/[\\*_~`|>#@<[\]()]/g, "").slice(0, 60);
  switch (kind) {
    case "pet": return "a pet" + (w && w !== "a pet" ? ": " + w : "");
    case "slot": return "a new collection log slot: " + w;
    case "task": return "a combat task: " + w;
    case "drop": return "a big drop: " + w;
    case "purple": return "a purple: " + w;
    case "quest": return "quest complete: " + w;
    case "diary": return w + " complete";
    case "death": return "a death";
    default: return w; // a level, a kill count ("Vorkath kc 1200"), a clue ("elite clue 412"), experience ("Fishing 50M xp")
  }
}

/** How long a post waits for its picture before it goes without one (the workflow takes about a minute). */
export const CARD_WAIT = 5 * 60_000;

/** A post waiting for its picture: why it goes, and when it gives up waiting. */
export interface CardWaiting {
  reason: "fight" | "best" | "slots" | "kept" | "glimpse";
  due: number;
  hooks?: [string, CardWaiting["reason"]][]; // (update 11) each webhook it goes to, by id, and why; none: the first, for reason
}

/** The words written over the moment's picture: what happened, large, and the line under it (who, against what, the
 *  time or the item), each at most 60 characters; the ✼ is drawn in the game's own glyph. */
export function cardWords(name: string, channel: string, f: Fight, reason: CardWaiting["reason"]): { what: string; line: string } {
  const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  const who = clean(name || channel), foe = clean(raidShort(f.label) || fightName(f));
  const line = (...parts: string[]) => clean(parts.filter(Boolean).join(" ✼ "));
  if (reason === "glimpse") {
    if (f.glimpse === "pet") return { what: "a pet", line: line(who, foe !== "a pet" ? foe : "") };
    if (f.glimpse === "slot") return { what: "new collection log slot", line: line(who, foe) };
    if (f.glimpse === "task") return { what: "combat task", line: line(who, foe) };
    if (f.glimpse === "level") return { what: clean(foe.replace(/^(.*) level (\d+)$/, "level $2")), line: line(who, foe.replace(/ level \d+$/, "")) };
    // (update 11's kinds, the plugin's MomentCard's words)
    if (f.glimpse === "drop") return { what: "a big drop", line: line(who, foe) };
    if (f.glimpse === "purple") return { what: "a purple", line: line(who, foe) };
    if (f.glimpse === "kc") return { what: clean(foe.replace(/^.* (kc [\d,]+)$/, "$1")), line: line(who, foe.replace(/ kc [\d,]+$/, "")) };
    if (f.glimpse === "clue") return { what: clean(foe.replace(/ \d+$/, "")), line: line(who, foe.replace(/^.* clue (\d+)$/, "number $1")) };
    if (f.glimpse === "quest") return { what: "quest complete", line: line(who, foe) };
    if (f.glimpse === "diary") return { what: "diary complete", line: line(who, foe) };
    if (f.glimpse === "xp") return { what: clean(foe.replace(/^.* (\d+M xp)$/, "$1")), line: line(who, foe.replace(/ \d+M xp$/, "")) };
    if (f.glimpse === "death") return { what: "the subject fell", line: line(who) };
    // (an encounter marked: a purple first, else its first mark)
    if (!f.glimpse && f.marks?.length) {
      const m = f.marks.find((x) => x.kind === "purple") ?? f.marks[0];
      return { what: m.kind === "purple" ? "a purple" : clean(markWords(m.kind, m.what).replace(/:.*$/, "")), line: line(who, foe, m.kind === "purple" || m.kind === "drop" ? m.what : "") };
    }
    return { what: "a glimpse", line: line(who, foe) };
  }
  if (reason === "best") return { what: "new personal best", line: line(who, foe, fightLength(f)) };
  if (reason === "slots") return { what: "new collection log slot" + (f.slots!.length > 1 ? "s" : ""), line: line(who, foe, f.slots!.map(clean).join(", ")) };
  if (reason === "kept") return { what: "kept for good", line: line(who, foe, fightLength(f)) };
  return { what: f.died ? "the subject fell" : kcWords(f) || "recovered footage", line: line(who, foe, fightLength(f)) };
}

/** The ids already posted, the newest last, at most POSTED_MOST. */
export function postedPut(posted: string[], id: string): string[] {
  return [...posted.filter((x) => x !== id), id].slice(-POSTED_MOST);
}
