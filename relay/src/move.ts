// A page moved to a new name (12/08/2026; plugin update 11, hub part `rename`). A player who changes their name in the
// game kept their old page under the old name and had to start a new one (dru, 12/07: "if I did a name change what do
// you think the process would be to move one page to another?"; Jace: "definitely want to make it automatic").
//
//   POST /move/<old>?key=<the old page's key>  {"to": "<new name, a channel's form>", "account": "<account hash>"}
//        the plugin's, when the character logged in isn't the page its key is for: 200 {"channel", "key", "code"}
//        (the same key, now the new page's); 403 the wrong key, or the account isn't the one the old page was proven
//        (or claimed) with; 404 no page; 409 the new name is someone else's
//   POST /admin/move/<old>?to=<new>[&confirm=1]  the keeper's: without confirm, what it would do
//
// The account hash RuneLite gives (`client.getAccountHash()`) stays the same through a name change, and each page keeps
// only a hash of the one it was claimed or proven with (Channel's meta.account, meta.proven.account): the old page moves
// only for the same account. The new name is unproven till its next logout's look (witness.ts), as any claim is.
//
// What moves: the old channel's whole storage (fights, times, badges, the register, sessions, the kept page, the
// Discord webhooks, links), its files in R2 (fights/, clips/, emotes/, keep/), its year (Records), its row in the
// Directory (since when, its founder number, its supporter mark) and its alts' links. A new name that's already a page
// of the same account (dru made one first) is merged: its key, proof, kept page and game state stay, everything else
// comes from the old page (its arrangement too), the fights of both are kept and each badge is the higher. The old name is free to claim
// again; till someone does, its page answers {"moved": "<new>"} and outside.wiki/<old> goes to the new page.

/** Storage keys the new name keeps when it was a page already (the newer state of the same account), if it has them. */
const TARGET_WINS = new Set(["game", "presence", "witness", "cwit", "links", "discord", "fightFeatured"]);
/** Storage key prefixes whose entries are the union of both (by id): the old page's win a clash. */
const UNION = ["fight:", "clip:", "discordPosted:"];
/** Worked out again from the fights once the move's done. */
const DROPPED = new Set(["fightTimes", "movedTo"]);

interface MetaLike {
  keyHash?: string | null;
  unproven?: boolean;
  account?: string;
  proven?: { at: number; account?: string };
  challengers?: unknown[];
  tends?: unknown;
  edits?: unknown;
  code?: string;
  hostNames?: string[];

}

/** The account hash's hash a page was proven (or claimed) with, or null. */
export function accountOf(meta: MetaLike | undefined | null): string | null {
  return meta?.proven?.account || meta?.account || null;
}

/** Each badge the higher of the two (its date the one that reached it). */
export function badgesMerged(a: Record<string, { n: number; at: number }> | undefined, b: Record<string, { n: number; at: number }> | undefined): Record<string, { n: number; at: number }> {
  const out: Record<string, { n: number; at: number }> = { ...(a || {}) };
  for (const [id, k] of Object.entries(b || {})) if (!out[id] || (k && k.n > out[id].n)) out[id] = k;
  return out;
}

/** The new page's storage: the old page's, moved to `to`, merged with what the new name already held (onto, or null
 *  for a name nobody had). */
export function movedStorage(from: Record<string, unknown>, onto: Record<string, unknown> | null, to: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(from)) if (!DROPPED.has(k) && k !== "witness" && k !== "cwit") out[k] = v;
  out.name = to;
  const meta = { ...((from.meta as MetaLike) || {}) } as MetaLike & Record<string, unknown>;
  const theirs = onto && (onto.meta as MetaLike | undefined)?.keyHash ? (onto.meta as MetaLike) : null;
  if (theirs) {
    // (the new name's own key, proof and links to tend or edit: the player's plugin holds that key now)
    for (const f of ["keyHash", "unproven", "account", "proven", "challengers", "tends", "edits", "code"] as const) {
      if (theirs[f] === undefined) delete meta[f]; else meta[f] = theirs[f] as never;
    }
    for (const [k, v] of Object.entries(onto!)) {
      if (k === "meta" || k === "name" || DROPPED.has(k)) continue;
      if (k === "keep:layout" && k in from) continue; // (the old page's arrangement, which the player made, stays)
      if (TARGET_WINS.has(k) || k.startsWith("keep:")) out[k] = v;
      else if (UNION.some((p) => k.startsWith(p)) && !(k in out)) out[k] = v;
    }
    out.badges = badgesMerged(from.badges as never, onto!.badges as never);
    const sessions = [...((from.sessions as { since: number }[]) || []), ...((onto!.sessions as { since: number }[]) || [])];
    if (sessions.length) out.sessions = sessions.sort((a, b) => (b.since || 0) - (a.since || 0));
  } else {
    // (a name nobody had: the same key, the new name unproven till its next logout's look; the account kept for it)
    const acct = accountOf(meta);
    delete meta.proven;
    delete meta.challengers;
    meta.unproven = true;
    if (acct) meta.account = acct;
  }
  meta.hostNames = [...new Set([...(meta.hostNames || []), to.toLowerCase()])];
  out.meta = meta;
  return out;
}

/** The founders' list with the old page's place given to the new name (and the new name's own place, if it had one,
 *  left empty: never given again, as a page taken back's). */
export function foundersMoved(list: string[], from: string, to: string): string[] {
  const i = list.indexOf(from), j = list.indexOf(to);
  if (i < 0) return list;
  const out = [...list];
  if (j >= 0) out[j] = "";
  out[i] = to;
  return out;
}

/** The R2 prefixes a channel's files live under. */
export const FILE_PREFIXES = ["fights/", "clips/", "emotes/", "keep/"];
