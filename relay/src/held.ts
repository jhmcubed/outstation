// The held answers (12/02/2026, Jace: "build the relay guard"). One page's bug (outside-groups, a React effect that
// reloaded its lists in an endless loop) read GET /channels and GET /array/events about 70 times a second from one open
// tab, and each read went through to the Directory: about 90,000 Durable Object requests in under an hour, the whole of
// the Free plan's 100,000 a day. So the public reads every page makes of the Directory are held here, in the Worker's
// own memory, for a few seconds (HOLD_MS), and every request in that time is given the held answer:
//
//   GET /channels        10 s   (the globe reads it every 20 s; the Directory's own rows are up to 5 minutes old)
//   GET /array/events     5 s   (the front page reads it every 8 s): the whole feed held, every since answered from it
//   GET /array/fights    30 s   (each limit and boss its own)
//   GET /stars           30 s   (read every 2 minutes)
//   GET /almanac         60 s   (its sources are fetched every 5 minutes at most)
//   GET /aether          10 s   (12/04/2026: the globe read it every 20 s, each straight to the aether's object)
//   GET /globe            5 s   (12/04/2026, below: the Directory's one answer, each since answered from its feed)
//
// A Worker's memory is per isolate, so this is a ceiling per isolate, not for the whole relay: a page that loops at
// one Cloudflare location reaches the Directory a few times a minute instead of thousands. Only plain values are kept
// (text and parsed JSON, never a Response or a stream, which belong to the request that made them), and only a 200 is
// held: an error is passed on as it came and asked again next time. The Cache API wasn't used: Cloudflare documents
// it for Workers on custom domains, and the relay is on workers.dev. Nothing here limits the Worker's own requests (the
// Free plan's other 100,000 a day): a held answer is still a request to the Worker, only not to the Directory.
// HELD_SECONDS (a var) puts every hold at that many seconds instead; "0" holds nothing (the protocol tests, which read
// what they've just changed).
//
// The globe's one read (12/04/2026, after Cloudflare's 90% email; Jace: "fix cloudflare"). A held answer is still a
// request to the Worker, and an open globe asked five things on five timers (the events every 8 s, the aether every
// 20 s, the list every 30 s, the stars every 60 s, the almanac every 2 minutes): about 840 Worker requests an hour, and
// as many to Durable Objects, since one viewer's reads are each past the last one's hold. GET /globe?since= answers the
// list, the events after since and, when asked (&stars=1, &almanac=1, &aether=1), the rest, in one request: the
// Directory's part in one request to it (its GET /globe), the aether's in one to the aether. The globe reads it every
// 15 s while it's looked at, every minute once nobody's touched it for a while, and never while it's hidden.
// The old routes stay as they were, for pages still on the old globe and for everything else that reads them.

/** How long each route's answer is held (ms). */
export const HOLD_MS = { channels: 10_000, events: 5_000, fights: 30_000, stars: 30_000, almanac: 60_000, aether: 10_000, globe: 5_000 } as const;
export type Route = keyof typeof HOLD_MS;

/** The most kept at once (the fights' limit and boss make keys of their own; past this, the oldest go). */
export const HELD_MOST = 64;

/** A route's hold (ms): its own, or HELD_SECONDS's for every route ("0" or less: none; not a number: the route's own). */
export function holdMs(route: Route, heldSeconds?: string): number {
  if (heldSeconds !== undefined && heldSeconds.trim() !== "") {
    const s = Number(heldSeconds);
    if (Number.isFinite(s)) return Math.max(0, s * 1000);
  }
  return HOLD_MS[route];
}

/** An answer as it's kept: its status, its headers and its body, as text. */
export type HeldAnswer = { status: number; headers: [string, string][]; body: string };

/** What's held, by key, each until a time. */
export class Held<T = unknown> {
  private kept = new Map<string, { until: number; value: T }>();
  private most: number;
  constructor(most = HELD_MOST) {
    this.most = most;
  }

  /** The value held under key, while it's fresh (else undefined). */
  get(key: string, now = Date.now()): T | undefined {
    const k = this.kept.get(key);
    if (!k) return undefined;
    if (now < k.until) return k.value;
    this.kept.delete(key);
    return undefined;
  }

  /** Hold value under key for ms (0 or less: not held). Past `most`, the stale go first, then the oldest put. */
  put(key: string, value: T, ms: number, now = Date.now()): void {
    if (!(ms > 0)) return;
    this.kept.delete(key);
    if (this.kept.size >= this.most) {
      for (const [k, v] of this.kept) if (v.until <= now) this.kept.delete(k);
      while (this.kept.size >= this.most) this.kept.delete(this.kept.keys().next().value as string);
    }
    this.kept.set(key, { until: now + ms, value });
  }

  get size(): number {
    return this.kept.size;
  }

  /** Everything let go (the tests). */
  clear(): void {
    this.kept.clear();
  }

  /** The value under key: the held one while it's fresh, else `ask`'s, held for ms if `keep` says so (by default,
   *  anything it gives). */
  async through(key: string, ms: number, ask: () => Promise<T>, keep: (v: T) => boolean = () => true, now = Date.now): Promise<T> {
    const got = ms > 0 ? this.get(key, now()) : undefined;
    if (got !== undefined) return got;
    const v = await ask();
    if (keep(v)) this.put(key, v, ms, now());
    return v;
  }
}

/** A Response's status, headers and body, read whole (the Response used up). */
export async function keptOf(r: Response): Promise<HeldAnswer> {
  return { status: r.status, headers: [...r.headers], body: await r.text() };
}

/** A new Response from what was kept (one for each request: a Response's body can be read only once). */
export function answerOf(k: HeldAnswer): Response {
  return new Response(k.body, { status: k.status, headers: k.headers });
}

/** A Response that's a 200 (the only answers held). */
export const isOk = (k: HeldAnswer): boolean => k.status === 200;
