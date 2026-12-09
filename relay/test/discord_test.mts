// A page's fights to its owner's Discord (src/discord.ts, 12/04/2026): the webhook and the ticks asked for, which fight
// goes and why, the message, the ids kept.
//
//   node test/discord_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { DISCORD_NONE, HOOKS_MOST, POSTED_MOST, WEBHOOK, cardWords, hookId, hookShort, hooksOf, discordAsked, discordMessage, discordReason, discordShown, fightLength, postedPut, raidShort } from "../src/discord.ts";
import { type Fight, cardType, fightName, isCard } from "../src/fights.ts";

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

test("an activity's name over the foes inside it (12/09/2026: the Colosseum); a lone foe keeps its own", () => {
  strictEqual(fightName({ foe: "Serpent shaman, Jaguar warrior and 2 more", label: "Fortis Colosseum" }), "Fortis Colosseum");
  strictEqual(fightName({ foe: "Dawn, Dusk", label: "Grotesque Guardians" }), "Grotesque Guardians");
  strictEqual(fightName({ foe: "Archive Guardian, Ezekiel and 5 more", label: "Archive Guardian" }), "The Fractured Archive");
  strictEqual(fightName({ foe: "Phosani's Nightmare, Totem", label: "Sisterhood Sanctuary" }), "Phosani's Nightmare");
  strictEqual(fightName({ foe: "Zulrah", label: "Zul-Andra" }), "Zulrah");
  strictEqual(fightName({ foe: "Verzik Vitur", label: "Theatre of Blood" }), "Verzik Vitur");
  strictEqual(fightName({ foe: "Blue Moon, Blood Moon", label: "" }), "Blue Moon, Blood Moon");
  ok(discordMessage("x", "x", fight({ foe: "Serpent shaman, Javelin Colossus and 2 more", label: "Fortis Colosseum" }), "fight").content!.toString().includes("Fortis Colosseum"));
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

test("shown: never the webhook, but shortened, and whole only when revealed", () => {
  const s = discordShown(on, 3);
  deepStrictEqual(s, { set: true, all: false, best: true, slots: true, kept: true, glimpses: true, posted: 3,
    hooks: [{ short: "discord.com/…5678/abcd…", all: false, best: true, slots: true, kept: true, glimpses: true }] });
  ok(!JSON.stringify(s).includes("abcdefgh"));
  strictEqual((discordShown(on, 3, 0).hooks as { url?: string }[])[0].url, HOOK);
  strictEqual((discordShown(on, 3, 1).hooks as { url?: string }[])[0].url, undefined);
  deepStrictEqual(discordShown(DISCORD_NONE, 0).hooks, []);
});

const HOOK2 = "https://discord.com/api/webhooks/223456789012345678/ZYXWVUTSRQPONMLKJIHGFEDCBAzyxwvutsrqponmlk_-9876543210";
const HOOK3 = "https://canary.discord.com/api/webhooks/323456789012345678/QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ";

test("update 11: several webhooks, each its own ticks, in order", () => {
  const a = discordAsked(on, { hooks: [{ url: HOOK, best: false }, { url: HOOK2, all: true, glimpses: false }] });
  ok(!Array.isArray(a));
  deepStrictEqual(hooksOf(a).map((h) => [h.url, h.all, h.best, h.glimpses]), [[HOOK, false, false, true], [HOOK2, true, true, false]]);
  // (the first is update 10's one: its plugin and page see it as the webhook)
  strictEqual(a.url, HOOK);
  strictEqual(discordShown(a, 0).set, true);
  // (a webhook kept by its place, without its address; its ticks changed)
  const b = discordAsked(a, { hooks: [{ keep: 1, kept: false }, { keep: 0 }] });
  ok(!Array.isArray(b));
  deepStrictEqual(hooksOf(b).map((h) => [h.url, h.kept, h.all]), [[HOOK2, false, true], [HOOK, true, false]]);
  ok(Array.isArray(discordAsked(a, { hooks: [{ keep: 5 }] })));
  ok(Array.isArray(discordAsked(a, { hooks: [{ url: HOOK }, { url: HOOK }] })));
  ok(Array.isArray(discordAsked(a, { hooks: [{ url: "https://example.com/x" }] })));
  ok(Array.isArray(discordAsked(a, { hooks: "x" })));
  ok(Array.isArray(discordAsked(a, { hooks: Array.from({ length: HOOKS_MOST + 1 }, (_, i) => ({ url: HOOK.replace("12345678/", String(10000000 + i) + "/") })) })));
  // (an address already in the list keeps its broken until a new one)
  const broken = { ...a, more: [{ ...a.more![0], broken: "gone" }] };
  const c = discordAsked(broken, { hooks: [{ url: HOOK2 }, { url: HOOK3 }] });
  ok(!Array.isArray(c));
  strictEqual(hooksOf(c)[0].broken, "gone");
  strictEqual(hooksOf(c)[0].all, true);
  // (none left: no webhook, the ticks kept)
  const d = discordAsked(a, { hooks: [] });
  ok(!Array.isArray(d));
  deepStrictEqual(hooksOf(d), []);
  strictEqual(d.url, "");
  strictEqual(d.more, undefined);
});

test("update 11: update 10's plugin changes the first alone; its taking away moves the next up", () => {
  const a = discordAsked(on, { hooks: [{ url: HOOK }, { url: HOOK2, all: true }] });
  ok(!Array.isArray(a));
  const b = discordAsked(a, { slots: false });
  ok(!Array.isArray(b));
  deepStrictEqual(hooksOf(b).map((h) => [h.url, h.slots]), [[HOOK, false], [HOOK2, true]]);
  const c = discordAsked(a, { url: "" });
  ok(!Array.isArray(c));
  deepStrictEqual(hooksOf(c).map((h) => [h.url, h.all]), [[HOOK2, true]]);
  const d = discordAsked(a, { url: HOOK2 });
  ok(!Array.isArray(d));
  deepStrictEqual(hooksOf(d).map((h) => h.url), [HOOK2]);
});

test("update 11: a webhook's id and its shortened address", () => {
  strictEqual(hookId(HOOK), "123456789012345678");
  strictEqual(hookId("nope"), "");
  strictEqual(hookShort(HOOK3), "canary.discord.com/…5678/QQQQ…");
  strictEqual(hookShort("nope"), "");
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
  strictEqual(m.avatar_url, "https://outside.wiki/discord-avatar.png?v=4");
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

test("glimpses (update 10): their own tick, on to begin with, their own line; a time timed by Outside says so", () => {
  const set = { ...DISCORD_NONE, url: "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz0123456789" };
  const pet = fight({ glimpse: "pet", foe: "Heron", label: "a pet", slots: ["Heron"] });
  strictEqual(discordReason(set, pet, "put"), "glimpse");
  strictEqual(discordReason(set, pet, "shown"), "glimpse");
  // (its tick off: as any fight, here by its slot)
  strictEqual(discordReason({ ...set, glimpses: false }, pet, "put"), "slots");
  strictEqual(discordReason({ ...set, glimpses: false, slots: false }, pet, "put"), null);
  ok(String(discordMessage("Me", "me", pet, "glimpse").content).includes("a pet: Heron"));
  ok(String(discordMessage("Me", "me", fight({ glimpse: "level", foe: "Fishing level 99" }), "glimpse").content).includes("Fishing level 99"));
  deepStrictEqual(discordShown(DISCORD_NONE, 0).glimpses, true);
  deepStrictEqual((discordAsked(DISCORD_NONE, { glimpses: false }) as typeof DISCORD_NONE).glimpses, false);
  const mole = fight({ foe: "Giant Mole", times: [{ boss: "Giant Mole", time: "0:45.00", t: 9, by: "outside", best: true }] });
  ok(String(discordMessage("Me", "me", mole, "best").content).includes("(timed by Outside)"));
});

test("update 11: one post a moment, naming every reason; an encounter marked goes with the glimpses' tick", () => {
  const set = { ...DISCORD_NONE, url: "https://discord.com/api/webhooks/1/x", best: false, slots: false, kept: false };
  const clue = fight({ glimpse: "clue", foe: "elite clue 412", marks: [{ kind: "drop", what: "3rd age amulet worth 9.1M" }, { kind: "slot", what: "3rd age amulet" }] });
  strictEqual(discordReason(set, clue, "put"), "glimpse");
  strictEqual(String(discordMessage("Me", "me", clue, "glimpse").content).split("\n")[0],
    "✼ **Me** · elite clue 412 · a big drop: 3rd age amulet worth 9.1M · a new collection log slot: 3rd age amulet");
  deepStrictEqual(cardWords("Me", "me", clue, "glimpse"), { what: "elite clue", line: "Me ✼ number 412" });
  const raid = fight({ foe: "Chambers of Xeric", marks: [{ kind: "kc", what: "Chambers of Xeric kc 100" }, { kind: "purple", what: "Twisted bow" }] });
  strictEqual(discordReason(set, raid, "put"), "glimpse");
  strictEqual(discordReason({ ...set, glimpses: false }, raid, "put"), null);
  ok(String(discordMessage("Me", "me", raid, "glimpse").content).includes("Chambers of Xeric · Chambers of Xeric kc 100 · a purple: Twisted bow"));
  deepStrictEqual(cardWords("Me", "me", raid, "glimpse"), { what: "a purple", line: "Me ✼ Chambers of Xeric ✼ Twisted bow" });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "kc", foe: "Vorkath kc 1200" }), "glimpse"), { what: "kc 1200", line: "Me ✼ Vorkath" });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "xp", foe: "Fishing 50M xp" }), "glimpse"), { what: "50M xp", line: "Me ✼ Fishing" });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "drop", foe: "Abyssal whip worth 1.4M" }), "glimpse"), { what: "a big drop", line: "Me ✼ Abyssal whip worth 1.4M" });
});

test("the picture's words: what happened, and who, against what, the time or the item", () => {
  const best = fight({ foe: "Nex", times: [{ boss: "Nex", time: "0:46.20", t: 9, best: true }] });
  deepStrictEqual(cardWords("sburb", "sburb", best, "best"), { what: "new personal best", line: "sburb ✼ Nex ✼ 0:46.20" });
  deepStrictEqual(cardWords("", "sburb", fight({ foe: "Nex", slots: ["Nexling", "Torva full helm (damaged)"] }), "slots"),
    { what: "new collection log slots", line: "sburb ✼ Nex ✼ Nexling, Torva full helm (damaged)".slice(0, 60) });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "pet", foe: "Heron" }), "glimpse"), { what: "a pet", line: "Me ✼ Heron" });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "pet", foe: "a pet" }), "glimpse"), { what: "a pet", line: "Me" });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "level", foe: "Fishing level 99" }), "glimpse"), { what: "level 99", line: "Me ✼ Fishing" });
  deepStrictEqual(cardWords("Me", "me", fight({ glimpse: "slot", foe: "Heron" }), "glimpse"), { what: "new collection log slot", line: "Me ✼ Heron" });
  strictEqual(cardWords("Me", "me", fight({ died: true }), "fight").what, "the subject fell");
  ok(cardWords("M\u0000e", "me", fight(), "kept").line.startsWith("M e ✼ Vorkath"));
});

test("with its picture: the post's own embed, the link not unfurled again", () => {
  const f = fight({ foe: "Nex", card: { size: 9, at: 0, type: "gif" }, times: [{ boss: "Nex", time: "0:46.20", t: 9, best: true }] });
  const m = discordMessage("sburb", "sburb", f, "best") as { content: string; embeds: { title: string; url: string; image: { url: string } }[] };
  ok(m.content.endsWith("\n<https://outside.wiki/sburb/fight/AAAAAAAAAAAAAAAAAAAAAA>"));
  strictEqual(m.embeds[0].image.url, "https://relay.ghillie.workers.dev/fights/sburb/AAAAAAAAAAAAAAAAAAAAAA/card.gif");
  strictEqual(m.embeds[0].title, "Nex · new personal best · sburb's fight");
  // (each kind says what it is: an every-kill post its kill count, a kept one that it's kept; 12/05/2026, ghillie)
  const k = discordMessage("sburb", "sburb", fight({ foe: "Nex", kc: 1198, card: { size: 9, at: 0, type: "gif" }, times: [{ boss: "Nex", time: "1:51.00", t: 9 }] }), "fight") as { content: string; embeds: { title: string }[] };
  ok(k.content.startsWith("✼ **sburb** · Nex · kc 1,198 · 1:51.00\n"));
  strictEqual(k.embeds[0].title, "Nex · kc 1,198 · sburb's fight");
  ok(String(discordMessage("sburb", "sburb", fight({ foe: "Nex", times: [{ boss: "Nex", time: "1:51.00", t: 9 }] }), "fight").content).startsWith("✼ **sburb** · Nex · 1:51.00\n"));
  // (a trip's walk out isn't a kill: no every-fight post for it; 12/05/2026)
  const every = { ...DISCORD_NONE, url: "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz0123456789", all: true };
  strictEqual(discordReason(every, fight({ trip: { id: "p9DRGz-a-lKE", no: 3, end: "left" } }), "put"), null);
  strictEqual(discordReason(every, fight({ trip: { id: "p9DRGz-a-lKE", no: 2 } }), "put"), "fight");
  ok(String(discordMessage("sburb", "sburb", fight({ foe: "Nex", ticks: 100 }), "kept").content).startsWith("✼ **sburb** · Nex · kept for good · 1:00\n"));
  strictEqual(cardWords("sburb", "sburb", fight({ foe: "Nex", kc: 1198 }), "fight").what, "kc 1,198");
  strictEqual(m.embeds[0].url, "https://outside.wiki/sburb/fight/AAAAAAAAAAAAAAAAAAAAAA");
  const g = discordMessage("Me", "me", fight({ glimpse: "slot", foe: "Heron", card: { size: 9, at: 0 } }), "glimpse") as { embeds: { title: string; image: { url: string } }[] };
  strictEqual(g.embeds[0].title, "a new collection log slot: Heron · Me's glimpse");
  ok(g.embeds[0].image.url.endsWith("/card.png"));
  ok(!("embeds" in discordMessage("Me", "me", fight(), "fight")));
});

test("a picture is a 1200 by 630 PNG or a 400 by 210 GIF", () => {
  const png = (w: number, h: number) => {
    const b = new Uint8Array(40);
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    const v = new DataView(b.buffer);
    v.setUint32(16, w); v.setUint32(20, h);
    return b;
  };
  ok(isCard(png(1200, 630)));
  ok(!isCard(png(1200, 631)));
  ok(!isCard(new Uint8Array(40)));
  const gif = (w: number, h: number) => {
    const b = new Uint8Array(40);
    b.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    const v = new DataView(b.buffer);
    v.setUint16(6, w, true); v.setUint16(8, h, true);
    return b;
  };
  strictEqual(cardType(gif(400, 210)), "gif");
  strictEqual(cardType(gif(480, 252)), "gif");
  strictEqual(cardType(gif(600, 315)), "gif");
  strictEqual(cardType(gif(480, 253)), null);
  strictEqual(cardType(gif(1200, 630)), null);
  strictEqual(cardType(png(1200, 630)), "png");
});

test("a raid's words say it by its short name (12/06/2026, Jace)", () => {
  strictEqual(raidShort("Chambers of Xeric"), "CoX");
  strictEqual(raidShort("Theatre of Blood"), "ToB");
  strictEqual(raidShort("Tombs of Amascut"), "ToA");
  strictEqual(raidShort("The Fractured Archive"), "TFA");
  strictEqual(raidShort("Vorkath"), "");
  const f = { id: "x", foe: "Tekton, Great Olm", label: "Chambers of Xeric", public: true, marks: [{ kind: "purple", what: "Twisted bow" }] } as unknown as Fight;
  strictEqual(cardWords("sburb", "sburb", f, "glimpse").line, "sburb ✼ CoX ✼ Twisted bow");
});

for (const [name, f] of tests) {
  f();
  passed++;
  console.log("ok", name);
}
console.log(passed + " passed");
