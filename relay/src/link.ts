// Alts under one page (plugin update 11; planned 11/22/2026, docs/hub-submission.md "Update 11"; Jace: "people like
// might being able to have one profile that ties all of their characters together as a package"). Each character keeps
// its own key and page; a main links its alts by a one-time code, never its key.
//
//   POST   /link/<main>?key=<main's key>                     a code for an alt: {"code", "until"} (LINK_MINUTES, one use)
//   POST   /link/<alt>?key=<alt's key>&code=<code>           the alt claims it: {"links"} (the alt's own: its main)
//   GET    /link/<channel>?key=<key>                         the owner's: {"links": {"main"?, "alts", "most"}}
//   POST   /link/<main>?key=<key>&alt=<alt>&shown=1|0        the main shows a link on both pages, or keeps it to itself
//   DELETE /link/<channel>/<other>?key=<key>                 either side unlinks, at once, no code
//   GET    /game/<channel>                                   adds "alts": [{channel, name}] (a main's, shown ones only)
//                                                            or "main": {channel, name} (an alt's, when shown)
//
// The rules: at most ALTS_MOST alts a main; an alt has one main; a main can't be an alt, nor an alt a main; a channel
// can't link itself. Links start private (Jace, 11/22/2026: "private to begin with"); the main chooses which show. A
// code is kept only as its SHA-256, in the Directory's storage beside the main it's for (so the alt's channel finds it
// with the code alone), for LINK_MINUTES, and taken by its first use; an alt's channel allows CODE_TRIES wrong codes in
// CODE_TRY_WINDOW. Codes are CODE_LENGTH characters of CODE_ALPHABET (no 0/O, 1/I/L), read without case or spaces.

export const ALTS_MOST = 10;
export const LINK_MINUTES = 10;
export const CODE_LENGTH = 8;
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_TRIES = 5, CODE_TRY_WINDOW = 10 * 60_000;

/** One side's record of a link: the other channel, its name as the game showed it then, and whether it's shown. */
export interface LinkTo {
  channel: string;
  name: string;
  shown: boolean;
  at: number;
}

/** A channel's links: its main (an alt's), or its alts (a main's); never both. */
export interface Links {
  main?: LinkTo;
  alts: LinkTo[];
}

export const LINKS_NONE: Links = { alts: [] };

/** A new code, CODE_LENGTH characters of CODE_ALPHABET, from the crypto source. */
export function newCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const out: string[] = [];
  // (rejection sampling: 248 is the largest multiple of 31 under 256, so each letter is as likely)
  while (out.length < CODE_LENGTH) {
    for (const b of random(CODE_LENGTH * 2)) {
      if (b < 248 && out.length < CODE_LENGTH) out.push(CODE_ALPHABET[b % CODE_ALPHABET.length]);
    }
  }
  return out.join("");
}

/** A code as typed, made plain (upper case, no spaces or dashes), or null if it can't be one. */
export function codeOf(typed: string | null): string | null {
  if (!typed) return null;
  const c = typed.toUpperCase().replace(/[\s-]+/g, "");
  if (c.length !== CODE_LENGTH) return null;
  for (const ch of c) if (!CODE_ALPHABET.includes(ch)) return null;
  return c;
}

/** Why a main can't hand out a code now, or null. */
export function mayGiveCode(main: Links): string | null {
  if (main.main) return "this character is an alt of " + main.main.name + ": unlink it first to make it a main";
  if (main.alts.length >= ALTS_MOST) return "at most " + ALTS_MOST + " alts";
  return null;
}

/** Why an alt can't claim a code now (before the code's looked at), or null. */
export function mayClaim(alt: Links): string | null {
  if (alt.main) return "this character is already an alt of " + alt.main.name + ": unlink it first";
  if (alt.alts.length) return "this character has alts of its own: a main can't be an alt";
  return null;
}

/** Why the main can't take this alt (the code checked), or null. */
export function mayLink(main: Links, mainChannel: string, alt: string): string | null {
  if (alt === mainChannel) return "that code is this character's own: use it on another character";
  if (main.main) return "that character became an alt itself: ask for a new code";
  if (main.alts.some((a) => a.channel === alt)) return null; // (linked already: claiming again changes nothing)
  if (main.alts.length >= ALTS_MOST) return "that main has " + ALTS_MOST + " alts already";
  return null;
}

/** A link added (the main's side: an alt; the alt's: its main), private to begin with; one already there kept. */
export function linked(l: Links, side: "alt" | "main", other: string, name: string, now: number): Links {
  if (side === "main") return { alts: [], main: l.main && l.main.channel === other ? l.main : { channel: other, name, shown: false, at: now } };
  if (l.alts.some((a) => a.channel === other)) return l;
  return { ...l, alts: [...l.alts, { channel: other, name, shown: false, at: now }] };
}

/** A link taken away, from either side. Whether it was there. */
export function unlinked(l: Links, other: string): [Links, boolean] {
  if (l.main && l.main.channel === other) return [{ alts: l.alts }, true];
  const alts = l.alts.filter((a) => a.channel !== other);
  return [{ ...l, alts }, alts.length !== l.alts.length];
}

/** A link shown on both pages, or kept to the owner (from either side's record). Whether it was there. */
export function shownSet(l: Links, other: string, shown: boolean): [Links, boolean] {
  if (l.main && l.main.channel === other) return [{ ...l, main: { ...l.main, shown } }, true];
  let hit = false;
  const alts = l.alts.map((a) => (a.channel === other ? ((hit = true), { ...a, shown }) : a));
  return [{ ...l, alts }, hit];
}

/** The other side's name brought up to date (as the game now shows it), when it's told. */
export function renamed(l: Links, other: string, name: string): Links {
  if (l.main && l.main.channel === other) return { ...l, main: { ...l.main, name } };
  return { ...l, alts: l.alts.map((a) => (a.channel === other ? { ...a, name } : a)) };
}

/** The other side moved to a new name (move.ts): its link follows it. */
export function rechanneled(l: Links, from: string, to: string): Links {
  if (l.main && l.main.channel === from) return { ...l, main: { ...l.main, channel: to } };
  return { ...l, alts: l.alts.map((a) => (a.channel === from ? { ...a, channel: to } : a)) };
}

/** What anyone reading the page sees (GET /game): only the shown links. */
export function linksPublic(l: Links): { alts?: { channel: string; name: string }[]; main?: { channel: string; name: string } } {
  if (l.main) return l.main.shown ? { main: { channel: l.main.channel, name: l.main.name } } : {};
  const alts = l.alts.filter((a) => a.shown).map((a) => ({ channel: a.channel, name: a.name }));
  return alts.length ? { alts } : {};
}

/** What the owner sees (GET /link): every link, shown or not. */
export function linksOwn(l: Links): Record<string, unknown> {
  return { ...(l.main ? { main: l.main } : {}), alts: l.alts, most: ALTS_MOST };
}

/** The wrong-code tries still counting, and whether another may be made now. */
export function triesLeft(tries: number[], now: number): [number[], boolean] {
  const t = tries.filter((x) => now - x < CODE_TRY_WINDOW);
  return [t, t.length < CODE_TRIES];
}
