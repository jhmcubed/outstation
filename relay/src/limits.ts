// The relay's rate limits (12/05/2026, the protection audit; ghillie's claude/backlog.md section 11): what one address
// may ask of the relay in a minute, checked in the Worker before anything reaches a Durable Object.
//
// Why: on the Free plan the whole account has 100k Durable Object requests a day (12/02/2026 used 109,788), and nearly
// every route that isn't held (held.ts) wakes a channel or the Directory. One script asking in a loop could spend the
// day's budget and take every page down until 00:00 UTC. A request turned away here still counts as a Worker request,
// but never as a Durable Object one, and the Worker's budget has more room.
//
// Two lanes, each a Workers Rate Limiting binding (wrangler.jsonc's "ratelimits"; free, counted per Cloudflare location
// and approximate, as Cloudflare documents it) keyed by the address:
//   - writes (LIMIT_WRITES, 60 a minute): every POST, PUT and DELETE that reaches a channel or the Directory
//     (the plugin's snapshots, its keeps and Dink, claims, requests, reports, invites, edits, the owner's settings and
//     Discord box). The plugin sends about one a minute, with short bursts when it catches up.
//   - reads (LIMIT_READS, 300 a minute): every GET that reaches a channel or the Lookups (a page, its fights' files,
//     the chat, the log, the proof, the lookups). A profile opening asks for a few dozen.
// Never limited (each its own reason):
//   - a fight's upload and its moment (POST /fights/<channel>, /fights/<channel>/<id>/moment): Jace's standing rule,
//     12/04/2026, "every fight is still uploaded to the relay". The owner's own changes to a fight (kept, shown) go
//     the same way, as they always have; only the Discord box (?discord=1) is a write like any other.
//   - the held reads (the globe, the open list, the aether's read, the Array, the stars, the almanac): already answered
//     from the Worker's memory most of the time (held.ts).
//   - files straight from the bucket (a clip's, an emote's: R2, no Durable Object), sockets (one request each, then
//     messages the channel itself limits), CORS preflights, and the keeper's /admin routes (the token).
// The limits are set in wrangler.jsonc; LIMITS="off" (the protocol tests, which ask hundreds of times a minute from one
// address) switches both off. With no binding (an older wrangler, a test), nothing is limited.

export type Lane = "writes" | "reads" | null;

/** Which lane a request goes in, or null for none (above). */
export function laneOf(method: string, parts: string[], q: URLSearchParams, upgrade: boolean): Lane {
  const m = method.toUpperCase();
  if (m === "OPTIONS" || upgrade) return null;
  const first = parts[0] || "";
  if (first === "admin" || first === "test") return null;
  const reading = m === "GET" || m === "HEAD";
  if (first === "fights") {
    if (!reading && q.get("discord") !== "1") return null; // (a fight's upload, its moment, the owner's changes to one)
    return reading ? "reads" : "writes";
  }
  if (["globe", "channels", "array", "stars", "almanac", "aether", "settle", "home"].includes(first) && reading) return null;
  // (a clip's or an emote's own file: straight from R2)
  if ((first === "clips" || first === "emotes") && parts.length === 3 && reading) return null;
  if (parts.length === 0) return null;
  return reading ? "reads" : "writes";
}

/** The answer to a request over its lane's limit. */
export function tooMany(lane: "writes" | "reads"): Response {
  return Response.json({ error: lane === "writes" ? "too many changes from here in a minute: wait a minute and try again"
                                                  : "too many requests from here in a minute: wait a minute and try again" },
                       { status: 429, headers: { "retry-after": "60", "access-control-allow-origin": "*", "access-control-expose-headers": "retry-after", "cache-control": "no-store" } });
}

/** Whether a request may go on: false when its lane's binding says this address is over the limit. A binding that
 *  fails lets it through (the limits protect the budget; they must never take the relay down themselves). */
export async function withinLimits(lane: Lane, ip: string, env: { LIMITS?: string; LIMIT_WRITES?: RateLimit; LIMIT_READS?: RateLimit }): Promise<boolean> {
  if (!lane || !ip || env.LIMITS === "off") return true;
  const binding = lane === "writes" ? env.LIMIT_WRITES : env.LIMIT_READS;
  if (!binding) return true;
  try {
    return (await binding.limit({ key: lane + ":" + ip })).success;
  } catch {
    return true;
  }
}
