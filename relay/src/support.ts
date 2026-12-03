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
