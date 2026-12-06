// The drought (12/06/2026, ghillie: "maybe the message board could be tied to the dry streak shame board since everyone
// shares that same pain of going dry for something"): the Array's dry board, from each page's driest (badges.ts's "dry":
// the expected drops its kills would bring for an item it hasn't had, at most, kept only ever raised). Each page tells
// the Directory its row when its driest changes (channel.ts's droughtTell); the Directory keeps the driest DROUGHT_KEPT
// in its storage ("drought", one row) and hands the driest DROUGHT_SHOWN of the open list's pages out with the globe's one
// read (GET /globe's "drought"), so the front page's chatbox needs no request of its own. A page whose drought broke (the
// item came) stays on it for DROUGHT_BROKE_DAYS, marked got, so the board can cheer it; then it goes.
// The jokes are on the drop table, never the player: only pages on the open list are on it, as their badges are.
// Imports nothing, so node runs its tests (test/playstyle_test.mts).

export interface DroughtRow { channel: string; n: number; item: string; got?: true; at: number }
export const DROUGHT_KEPT = 40, DROUGHT_SHOWN = 10, DROUGHT_BROKE_DAYS = 7;

/** A page's row as told (PUT /drought {channel, n, item, got}), checked; null if it isn't one. */
export function readRow(v: unknown, now: number): DroughtRow | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.channel !== "string" || !/^[A-Za-z0-9_.~-]{1,64}$/.test(o.channel)) return null;
  if (typeof o.n !== "number" || !(o.n > 0) || o.n > 1000) return null;
  const item = typeof o.item === "string" ? o.item.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 60) : "";
  if (!item) return null;
  return { channel: o.channel, n: Math.floor(o.n * 10) / 10, item, ...(o.got === true ? { got: true as const } : {}), at: now };
}

/** The board with a page's row put in (its old one out), driest first, the broken ones past their days gone. */
export function droughtPut(list: DroughtRow[], row: DroughtRow, now: number): DroughtRow[] {
  const out = list.filter((r) => r.channel !== row.channel && !(r.got && now - r.at > DROUGHT_BROKE_DAYS * 86_400_000));
  out.push(row);
  out.sort((a, b) => b.n - a.n || a.at - b.at);
  return out.slice(0, DROUGHT_KEPT);
}

/** What the globe's read hands out: the open list's pages only, the driest DROUGHT_SHOWN. */
export function droughtShown(list: DroughtRow[], open: Set<string>, now: number): DroughtRow[] {
  return list.filter((r) => open.has(r.channel) && !(r.got && now - r.at > DROUGHT_BROKE_DAYS * 86_400_000)).slice(0, DROUGHT_SHOWN);
}
