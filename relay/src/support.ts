// The supporter mark (12/03/2026; docs/protocol.md "Supporters"): thanks, on a page, to someone who chose to help pay
// for Outside's running costs. The keeper sets it by hand (PUT /admin/supporters/<channel>), only when the supporter has
// named their page and asked for it. It unlocks nothing: no feature, limit, room or speed differs for a page that has it
// (RuneLite's Plugin Hub prohibits new plugins with "significant functionality locked behind paid external services",
// and Jagex's Fan Content Policy is non-commercial; ghillie's claude/outside-launch.md, "Supporters").
//
// Only `since` is ever shown (GET /proof/<channel>'s `supporter`). `until` is when it stops showing (epoch ms; null: no
// end), for a pledge that ended: the keeper sets it, and the mark goes quietly on its own.

export interface Support { since: string; until: number | null }

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Today's date as "YYYY-MM-DD", in UTC. */
export function today(now: number): string { return new Date(now).toISOString().slice(0, 10); }

/** The keeper's body ({since?: "YYYY-MM-DD", until?: ms | null}) as a mark, or what's wrong with it. No `since`: today. */
export function supportShape(body: unknown, now: number): Support | { error: string } {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { error: "a JSON object: {since?, until?}" };
  const b = body as { since?: unknown; until?: unknown };
  for (const k of Object.keys(b)) if (k !== "since" && k !== "until") return { error: "only since and until: not " + k };
  let since = today(now);
  if (b.since !== undefined) {
    const m = typeof b.since === "string" ? DAY.exec(b.since) : null;
    // (a real day: 2026-02-30 isn't one; and not after tomorrow, whatever the keeper's clock says)
    const ms = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    if (!m || isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== b.since) return { error: "since: a day, YYYY-MM-DD" };
    if (ms > now + 86_400_000) return { error: "since: not a day still to come" };
    since = b.since as string;
  }
  let until: number | null = null;
  if (b.until !== undefined && b.until !== null) {
    if (typeof b.until !== "number" || !Number.isFinite(b.until) || b.until <= 0) return { error: "until: epoch ms, or null" };
    until = Math.round(b.until);
  }
  return { since, until };
}

/** What a page shows of a mark: {since} while it lasts, null once `until` has passed or there's none. */
export function supportShown(s: Support | null | undefined, now: number): { since: string } | null {
  if (!s || typeof s.since !== "string") return null;
  if (s.until != null && s.until <= now) return null;
  return { since: s.since };
}

/** The keeper's list (the Directory's "supporters"): each channel's mark, those whose `until` has passed marked ended. */
export function supportList(rows: Record<string, Support>, now: number): { channel: string; since: string; until: number | null; ended: boolean }[] {
  return Object.keys(rows).sort().map((channel) => ({
    channel, since: rows[channel].since, until: rows[channel].until ?? null, ended: supportShown(rows[channel], now) === null,
  }));
}

// The field researcher's mark (12/03/2026, Jace: "go with the field researcher teal mark"; docs/protocol.md "Field
// researchers"): thanks, on a page, to someone who helped build Outside: tested an update before the Hub had it,
// reported a bug that was fixed, gave an idea that shipped. The supporter's mark is for money; this one is for work,
// and is never bought. The keeper sets it by hand (PUT /admin/researchers/<channel>), with `for`, a short line of what
// they did, shown in its tip if given. It unlocks nothing, as the supporter's doesn't. It has no end: the keeper
// takes it off (DELETE) if ever it should go.

export interface Research { since: string; for: string | null }

/** `for`'s longest, in characters. */
export const RESEARCH_FOR_MOST = 120;

/** The keeper's body ({since?: "YYYY-MM-DD", for?: "a line" | null}) as a mark, or what's wrong with it. No `since`: today.
 *  `for` is one line of plain words: no control characters, and none of | < > (the page's tip splits its title at |). */
export function researchShape(body: unknown, now: number): Research | { error: string } {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { error: "a JSON object: {since?, for?}" };
  const b = body as { since?: unknown; for?: unknown };
  for (const k of Object.keys(b)) if (k !== "since" && k !== "for") return { error: "only since and for: not " + k };
  const day = supportShape(b.since === undefined ? {} : { since: b.since }, now);
  if ("error" in day) return day;
  let line: string | null = null;
  if (b.for !== undefined && b.for !== null) {
    if (typeof b.for !== "string") return { error: "for: a line of words, or null" };
    const t = b.for.trim().replace(/\s+/g, " ");
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f|<>]/.test(t)) return { error: "for: plain words (no | < > or control characters)" };
    if (t.length > RESEARCH_FOR_MOST) return { error: "for: " + RESEARCH_FOR_MOST + " characters at most" };
    line = t || null;
  }
  return { since: day.since, for: line };
}

/** What a page shows of a mark: {since, for?}, or null when there's none. */
export function researchShown(r: Research | null | undefined): { since: string; for?: string } | null {
  if (!r || typeof r.since !== "string") return null;
  return r.for ? { since: r.since, for: r.for } : { since: r.since };
}

/** The keeper's list (the Directory's "researchers"): each channel's mark. */
export function researchList(rows: Record<string, Research>): { channel: string; since: string; for: string | null }[] {
  return Object.keys(rows).sort().map((channel) => ({ channel, since: rows[channel].since, for: rows[channel].for ?? null }));
}
