// A page's fights to its owner's Discord (src/discord.ts, 12/04/2026): the webhook and the ticks asked for, which fight
// goes and why, the message, the ids kept.
//
//   node test/discord_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { DISCORD_NONE, POSTED_MOST, WEBHOOK, discordAsked, discordMessage, discordReason, discordShown, fightLength, postedPut } from "../src/discord.ts";
import type { Fight } from "../src/fights.ts";

let passed = 0;
const tests: [string, () => void][] = [];
const test = (name: string, f: () => void) => tests.push([name, f]);
const HOOK = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGHIJ_-0123456789";
const fight = (o: Partial<Fight> = {}): Fight => ({ id: "AAAAAAAAAAAAAAAAAAAAAA", foe: "Vorkath", label: "Vorkath", at: 0, ticks: 150, died: false,
  taken: 0, dealt: 0, size: 1, public: true, up: 0, ...o });
const on = { ...DISCORD_NONE, url: HOOK };

test("only Discord's webhooks", () => {
  ok(WEBHOOK.test(HOOK));
  ok(WEBHOOK.test(HOOK.replace("discord.com", "ptb.discord.com")));
  ok(WEBHOOK.test(HOOK.replace("discord.com", "discordapp.com")));
  ok(!WEBHOOK.test(HOOK.replace("https", "http")));
  ok(!WEBHOOK.test("https://evil.example/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEF"));
  ok(!WEBHOOK.test(HOOK + "/../x"));
  ok(!WEBHOOK.test("https://discord.com.evil.example/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEF"));
});

test("asked: a webhook and ticks; what's left out stays; a bad one refused; a new one clears broken", () => {
  const a = discordAsked(DISCORD_NONE, { url: " " + HOOK + " ", all: true });
  ok(!Array.isArray(a));
  strictEqual(a.url, HOOK);
  strictEqual(a.all, true);
  strictEqual(a.best, true);
  ok(Array.isArray(discordAsked(DISCORD_NONE, { url: "https://example.com/x" })));
  ok(Array.isArray(discordAsked(DISCORD_NONE, { best: "yes" })));
  ok(Array.isArray(discordAsked(DISCORD_NONE, null)));
  const b = discordAsked({ ...on, broken: "gone" }, { url: HOOK.replace("1234", "4321") });
  ok(!Array.isArray(b) && !b.broken);
  const c = discordAsked({ ...on, broken: "gone" }, { all: true });
  ok(!Array.isArray(c) && c.broken === "gone");
  const d = discordAsked(on, { url: "" });
  ok(!Array.isArray(d) && d.url === "");
});

test("shown: never the webhook", () => {
  const s = discordShown(on, 3);
  deepStrictEqual(s, { set: true, all: false, best: true, slots: true, kept: true, posted: 3 });
  ok(!JSON.stringify(s).includes("discord.com"));
});

test("reason: by what's ticked and what happened", () => {
  const pb = fight({ times: [{ boss: "Vorkath", time: "1:12", t: 120, best: true }] });
  const slot = fight({ slots: ["Vorkath's head"] });
  const plain = fight();
  strictEqual(discordReason(on, pb, "put"), "best");
  strictEqual(discordReason(on, slot, "put"), "slots");
  strictEqual(discordReason(on, plain, "put"), null);
  strictEqual(discordReason({ ...on, all: true }, plain, "put"), "fight");
  strictEqual(discordReason({ ...on, best: false }, pb, "put"), null);
  strictEqual(discordReason(on, pb, "times"), "best");
  strictEqual(discordReason(on, slot, "times"), null);
  strictEqual(discordReason(on, fight({ kept: true }), "kept"), "kept");
  strictEqual(discordReason({ ...on, kept: false }, fight({ kept: true }), "kept"), null);
  strictEqual(discordReason(on, fight({ kept: true }), "shown"), "kept");
});

test("reason: never a fight kept to themselves or unlisted, nor with no webhook or a broken one", () => {
  const pb = { times: [{ boss: null, time: "1:12", t: 1, best: true as const }] };
  strictEqual(discordReason(on, fight({ ...pb, public: false }), "put"), null);
  strictEqual(discordReason(on, fight({ ...pb, public: false, unlisted: true }), "times"), null);
  strictEqual(discordReason(DISCORD_NONE, fight(pb), "put"), null);
  strictEqual(discordReason({ ...on, broken: "gone" }, fight(pb), "put"), null);
});

test("the message: its line, the fight's link, no mentions, names cleaned", () => {
  const m = discordMessage("Oran Berries", "oranberries", fight({ times: [{ boss: "Vorkath", time: "1:12", t: 1, best: true }] }), "best");
  strictEqual(m.content, "✼ **Oran Berries** · Vorkath · new personal best, 1:12\nhttps://outside.wiki/oranberries/fight/AAAAAAAAAAAAAAAAAAAAAA");
  deepStrictEqual(m.allowed_mentions, { parse: [] });
  const s = discordMessage("", "sburb", fight({ foe: "@everyone <@1>", slots: ["Draconic visage", "Vorkath's head"] }), "slots");
  ok(String(s.content).startsWith("✼ **sburb** · everyone 1 · new collection log slots: Draconic visage, Vorkath's head"));
  const d = discordMessage("x", "x", fight({ died: true, ticks: 100 }), "fight");
  ok(String(d.content).includes("fell after 1:00"));
});

test("length: the game's time, else the ticks", () => {
  strictEqual(fightLength(fight({ ticks: 150 })), "1:30");
  strictEqual(fightLength(fight({ times: [{ boss: null, time: "28:28.80", t: 1 }] })), "28:28.80");
});

test("posted: once each, the newest kept", () => {
  let p: string[] = [];
  for (let i = 0; i < POSTED_MOST + 5; i++) p = postedPut(p, "f" + i);
  strictEqual(p.length, POSTED_MOST);
  strictEqual(p[0], "f5");
  p = postedPut(p, "f5");
  strictEqual(p[p.length - 1], "f5");
  strictEqual(p.length, POSTED_MOST);
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok", name);
}
console.log(passed + " passed");
