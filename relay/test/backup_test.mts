// The relay's backups and rate limits (src/backup.ts, src/limits.ts, 12/05/2026): the file round trip (structured
// values kept, sealed so only the admin token opens it), the day's tick and the days let go, and which requests go in
// which lane (never a fight's upload).
//
//   node test/backup_test.mts   (or npm test)
import { deepStrictEqual, ok, rejects, strictEqual } from "node:assert";
import { backupDue, daysToDrop, dump, fromJson, restore, seal, toJson, unseal } from "../src/backup.ts";
import { laneOf, withinLimits } from "../src/limits.ts";

let passed = 0;
const tests: [string, () => void | Promise<void>][] = [];
const test = (name: string, f: () => void | Promise<void>) => tests.push([name, f]);
const TOKEN = "a-long-admin-token-for-tests-0123456789";

test("structured values come back as they were", () => {
  const v = { a: 1, s: "x", n: null, bytes: new Uint8Array([1, 2, 255]), m: new Map([["k", { d: new Date(5) }]]), set: new Set([1, 2]), list: [new Uint8Array([7])] };
  const back = fromJson(JSON.parse(JSON.stringify(toJson(v)))) as typeof v;
  deepStrictEqual(back, v);
  ok(back.bytes instanceof Uint8Array && back.m instanceof Map && back.set instanceof Set && back.m.get("k")!.d instanceof Date);
});

test("sealed: opens with the token, not without it; nothing readable inside", async () => {
  const hook = "https://discord.com/api/webhooks/123456789012345678/secretsecretsecretsecretsecretsecret";
  const file = await seal(TOKEN, { discord: { url: hook }, big: "x".repeat(10_000) });
  deepStrictEqual(String.fromCharCode(...file.subarray(0, 4)), "OBK1");
  ok(!new TextDecoder("latin1").decode(file).includes("discord.com"));
  ok(file.length < 2_000, "gzipped before sealing (" + file.length + ")");
  deepStrictEqual(((await unseal(TOKEN, file)) as { discord: { url: string } }).discord.url, hook);
  await rejects(unseal(TOKEN + "x", file));
  await rejects(unseal(TOKEN, new Uint8Array(40)));
});

test("dump pages through everything and restore puts it back over what's there", async () => {
  const m = new Map<string, unknown>();
  for (let i = 0; i < 1300; i++) m.set("k" + String(i).padStart(4, "0"), { i });
  const storage = {
    async list(o: { startAfter?: string; limit: number }) {
      const keys = [...m.keys()].sort().filter((k) => o.startAfter === undefined || k > o.startAfter).slice(0, o.limit);
      return new Map(keys.map((k) => [k, m.get(k)]));
    },
    async deleteAll() { m.clear(); },
    async put(o: Record<string, unknown>) { ok(Object.keys(o).length <= 128); for (const [k, v] of Object.entries(o)) m.set(k, v); },
  } as unknown as DurableObjectStorage;
  const all = await dump(storage);
  strictEqual(Object.keys(all).length, 1300);
  m.set("extra", 1);
  strictEqual(await restore(storage, { a: 1, b: { c: 2 } }), 2);
  deepStrictEqual([...m.keys()], ["a", "b"]);
});

test("the day's tick: the first after 09:00 UTC only", () => {
  ok(backupDue(Date.parse("2026-12-05T09:00:00Z")));
  ok(backupDue(Date.parse("2026-12-05T09:04:59Z")));
  ok(!backupDue(Date.parse("2026-12-05T09:05:00Z")));
  ok(!backupDue(Date.parse("2026-12-05T08:55:00Z")));
});

test("days let go: older than 14 days", () => {
  deepStrictEqual(daysToDrop(["2026-11-20", "2026-11-21", "2026-11-22", "2026-12-05", "junk"], "2026-12-05"), ["2026-11-20", "2026-11-21"]);
});

test("lanes: fight uploads never limited; writes and reads that wake an object are", () => {
  const q = (s = "") => new URLSearchParams(s);
  strictEqual(laneOf("POST", ["fights", "bob"], q("key=k"), false), null);
  strictEqual(laneOf("POST", ["fights", "bob", "AAAAAAAAAAAAAAAAAAAAAA", "moment"], q(), false), null);
  strictEqual(laneOf("POST", ["fights", "bob", "AAAAAAAAAAAAAAAAAAAAAA"], q("kept=1"), false), null);
  strictEqual(laneOf("POST", ["fights", "bob"], q("discord=1&test=1"), false), "writes");
  strictEqual(laneOf("GET", ["fights", "bob"], q(), false), "reads");
  strictEqual(laneOf("POST", ["game", "bob"], q(), false), "writes");
  strictEqual(laneOf("POST", ["claim"], q(), false), "writes");
  strictEqual(laneOf("DELETE", ["channels", "bob"], q(), false), "writes");
  strictEqual(laneOf("GET", ["proof", "bob"], q(), false), "reads");
  strictEqual(laneOf("GET", ["lookup", "wom", "bob"], q(), false), "reads");
  for (const held of ["globe", "channels", "stars", "almanac", "aether"]) strictEqual(laneOf("GET", [held], q(), false), null);
  strictEqual(laneOf("GET", ["array", "events"], q(), false), null);
  strictEqual(laneOf("GET", ["clips", "bob", "abcdefghijklmnop.mp4"], q(), false), null);
  strictEqual(laneOf("GET", ["transmit", "bob"], q(), true), null);
  strictEqual(laneOf("OPTIONS", ["keep", "bob", "bank"], q(), false), null);
  strictEqual(laneOf("POST", ["admin", "notice"], q(), false), null);
});

test("limits: the binding decides; off, missing or failing lets it through", async () => {
  const say = (success: boolean) => ({ limit: async () => ({ success }) }) as unknown as RateLimit;
  strictEqual(await withinLimits("writes", "1.2.3.4", { LIMIT_WRITES: say(false) }), false);
  strictEqual(await withinLimits("reads", "1.2.3.4", { LIMIT_WRITES: say(false), LIMIT_READS: say(true) }), true);
  strictEqual(await withinLimits("writes", "1.2.3.4", { LIMIT_WRITES: say(false), LIMITS: "off" }), true);
  strictEqual(await withinLimits(null, "1.2.3.4", { LIMIT_WRITES: say(false) }), true);
  strictEqual(await withinLimits("writes", "1.2.3.4", {}), true);
  strictEqual(await withinLimits("writes", "1.2.3.4", { LIMIT_WRITES: { limit: async () => { throw new Error("x"); } } as unknown as RateLimit }), true);
});

for (const [name, f] of tests) {
  await f();
  passed++;
  console.log("ok  " + name);
}
console.log(passed + " backup and limits tests passed");
