// The held answers (src/held.ts, 12/02/2026): a public read of the Directory held a few seconds in the Worker's memory,
// and the Array's events answered from the held whole feed exactly as the Directory reads them (feedRead).
//
//   node --import ./test/resolve.mjs test/held_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { ARRAY_KEPT, ARRAY_LATEST, ARRAY_PAGE, ArrayFeed, feedRead, feedReadOf } from "../src/array.ts";
import { HELD_MOST, HOLD_MS, Held, type HeldAnswer, answerOf, holdMs, isOk, keptOf } from "../src/held.ts";

let passed = 0;
const tests: [string, () => void | Promise<void>][] = [];
const test = (name: string, f: () => void | Promise<void>) => tests.push([name, f]);

test("each route's own hold, HELD_SECONDS's for all when it's a number, and 0 holds nothing", () => {
  strictEqual(holdMs("channels"), 10_000);
  strictEqual(holdMs("events"), 5_000);
  strictEqual(holdMs("almanac", ""), HOLD_MS.almanac);
  strictEqual(holdMs("almanac", "nonsense"), HOLD_MS.almanac);
  strictEqual(holdMs("channels", "0"), 0);
  strictEqual(holdMs("channels", "-3"), 0);
  strictEqual(holdMs("stars", "2.5"), 2_500);
});

test("a value is held until its time, and asked again after", async () => {
  const h = new Held<string>();
  let asks = 0, t = 1_000;
  const now = () => t;
  const ask = async () => "answer " + ++asks;
  strictEqual(await h.through("k", 5_000, ask, undefined, now), "answer 1");
  t += 4_999;
  strictEqual(await h.through("k", 5_000, ask, undefined, now), "answer 1");
  t += 1;
  strictEqual(await h.through("k", 5_000, ask, undefined, now), "answer 2");
  strictEqual(asks, 2);
});

test("a thousand reads in a hold ask once", async () => {
  const h = new Held<string>();
  let asks = 0;
  for (let i = 0; i < 1000; i++) await h.through("channels", 10_000, async () => String(++asks), undefined, () => 50_000 + i);
  strictEqual(asks, 1);
});

test("a hold of 0 asks every time and keeps nothing", async () => {
  const h = new Held<string>();
  let asks = 0;
  for (let i = 0; i < 5; i++) await h.through("k", 0, async () => String(++asks));
  strictEqual(asks, 5);
  strictEqual(h.size, 0);
});

test("only a 200 is held: an error is passed on and asked again", async () => {
  const h = new Held<HeldAnswer>();
  let status = 503, asks = 0;
  const ask = async () => keptOf(new Response("x" + ++asks, { status, headers: { "access-control-allow-origin": "*" } }));
  const a = await h.through("k", 10_000, ask, isOk, () => 0);
  strictEqual(answerOf(a).status, 503);
  status = 200;
  await h.through("k", 10_000, ask, isOk, () => 1);
  await h.through("k", 10_000, ask, isOk, () => 2);
  strictEqual(asks, 2);
});

test("a held answer is a new Response each time, with the status, headers and body it came with", async () => {
  const k = await keptOf(new Response('{"channels":[]}', { status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } }));
  const a = answerOf(k), b = answerOf(k);
  strictEqual(await a.text(), '{"channels":[]}');
  strictEqual(await b.text(), '{"channels":[]}');
  strictEqual(b.headers.get("access-control-allow-origin"), "*");
  strictEqual(b.headers.get("content-type"), "application/json");
});

test("past HELD_MOST keys, the stale go first, then the oldest", () => {
  const h = new Held<number>(3);
  h.put("a", 1, 10, 0); // stale at 10
  h.put("b", 2, 1_000, 0);
  h.put("c", 3, 1_000, 0);
  h.put("d", 4, 1_000, 20); // a goes: stale
  strictEqual(h.get("a", 20), undefined);
  strictEqual(h.get("b", 20), 2);
  h.put("e", 5, 1_000, 30); // none stale: the oldest put (b) goes
  strictEqual(h.size, 3);
  strictEqual(h.get("b", 30), undefined);
  deepStrictEqual([h.get("c", 30), h.get("d", 30), h.get("e", 30)], [3, 4, 5]);
  ok(HELD_MOST >= 16);
});

test("the Array's events from the held whole feed: the Directory's own read, for every since", () => {
  const feed = new ArrayFeed(1_000_000);
  // three channels' events at their minute's most, over a few minutes, past the feed's ARRAY_KEPT
  for (let m = 0; m < 30; m++) for (const c of ["alpha", "bravo", "charlie"]) {
    feed.add(c, Array.from({ length: 10 }, (_, i) => ({ kind: "kill", boss: "Vorkath", kc: m * 10 + i })), 1_000_000 + m * 61_000);
  }
  // the whole as the Directory sends it (JSON there and back, as the Worker gets it)
  const whole = JSON.parse(JSON.stringify(feed.whole()));
  ok(whole.events.length > ARRAY_PAGE + ARRAY_LATEST);
  const ids: number[] = whole.events.map((e: { id: number }) => e.id);
  const sinces: (number | undefined)[] = [undefined, 0, 1, ids[0] - 1, ids[0], ids[5], ids[ids.length - 1], whole.last,
    whole.last + 1, 999_999_999_999, Date.now() - 14 * 86_400_000];
  for (const s of sinces) deepStrictEqual(feedRead(whole.events, whole.last, s), feed.read(s), "since " + s);
  // a page's reads one after another (since: the last read's next) end where the Directory's do
  let s: number | undefined = undefined, n = 0;
  for (;;) {
    const a = feedRead(whole.events, whole.last, s), b = feed.read(s);
    deepStrictEqual(a, b);
    if (!a.events.length || ++n > 20) break;
    s = a.next;
  }
});

test("the aether and the globe's one read have holds of their own (12/04/2026)", () => {
  strictEqual(holdMs("aether"), 10_000);
  strictEqual(holdMs("globe"), 5_000);
  strictEqual(holdMs("globe", "0"), 0);
});

test("one channel's events (&channel=): every one still kept after since, in one read, whatever the case", () => {
  const feed = new ArrayFeed(1_000_000);
  for (let m = 0; m < 30; m++) for (const c of ["alpha", "Bravo", "charlie"]) {
    feed.add(c, Array.from({ length: 10 }, (_, i) => ({ kind: "kill", boss: "Vorkath", kc: m * 10 + i })), 1_000_000 + m * 61_000);
  }
  const whole = JSON.parse(JSON.stringify(feed.whole()));
  strictEqual(whole.events.length, ARRAY_KEPT);
  const bravo = whole.events.filter((e: { channel: string }) => e.channel === "Bravo");
  ok(bravo.length > ARRAY_PAGE, "more than one page of everyone's would hold");
  // (all of them, oldest first, in one read; the same whatever the case asked)
  deepStrictEqual(feedReadOf(whole.events, whole.last, undefined, "bravo"), { events: bravo, next: whole.last, channel: "bravo" });
  deepStrictEqual(feedReadOf(whole.events, whole.last, 0, "BRAVO"), { events: bravo, next: whole.last, channel: "bravo" });
  // (after since: only the newer)
  const mid = bravo[40].id;
  deepStrictEqual(feedReadOf(whole.events, whole.last, mid, "bravo").events, bravo.slice(41));
  // (read on from next: nothing new, nothing again)
  deepStrictEqual(feedReadOf(whole.events, whole.last, whole.last, "bravo"), { events: [], next: whole.last, channel: "bravo" });
  // (a channel with none: none)
  deepStrictEqual(feedReadOf(whole.events, whole.last, undefined, "delta").events, []);
  // (what the profile read before, six pages of everyone's after a week ago, found these: the same ones, or fewer)
  const weekAgo = Date.now() - 7 * 86_400_000, old: unknown[] = [];
  let s: number = weekAgo;
  for (let p = 0; p < 6; p++) {
    const a = feedRead(whole.events, whole.last, s);
    old.push(...a.events.filter((e) => String(e.channel).toLowerCase() === "bravo"));
    if (!a.events.length) break;
    s = a.next;
  }
  const now = feedReadOf(whole.events, whole.last, weekAgo, "bravo").events;
  ok(old.length <= now.length);
  deepStrictEqual(now.slice(0, old.length), old);
});

for (const [name, f] of tests) {
  await f();
  passed++;
  console.log("ok", name);
}
console.log(`held_test: ${passed} passed`);
