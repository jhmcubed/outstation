// Recorded fights on a player's page (src/fights.ts, 11/20/2026): what counts as a recording, the switches, the list
// trimmed. Node runs it as it is (it strips the types):
//
//   node test/fights_test.mts   (or npm test)
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { gzipSync } from "node:zlib";
import { CARD_ATTACHED_FROM, cardsToDrop, everyBoss, upBoss, upGone, upPagesWith, upPut, upSumFrom, upSummary } from "../src/fights.ts";
import { BEST_SHOW_GONE, FEED_DAYS, FEED_KEPT, FEED_LATEST, FightFeed, feedBoss, feedOf, bestIds, bossKey, firstLine, fightNumbers, fightsOn, historyCap, historyGone, historyOf, historyPublic, historyPut, historyShown, isHeader, isMoment, keptAsked, linkedBy, listed, markBest, openedBy, outsideBests, setShown, shownAsked, momentKey, momentTick, newFightId, readFight, readMoment, readTimes, readTimesBody, timeSeconds, timesRefused, trimFights, fightGroups, tripsTold, FIGHT_ID, FIGHT_SLOTS_MOST, MAX_MOMENT, MAX_TIMES, type Fight, type FightTime, type TimeEntry } from "../src/fights.ts";

let passed = 0;
const tests: [string, () => Promise<void> | void][] = [];
const test = (name: string, f: () => Promise<void> | void) => tests.push([name, f]);

const HEADER = '{"t":0,"c":18199,"e":"header","format":6,"label":"Vardorvis","startedMs":1795180328946}';
const rec = (lines: string[]) => new Uint8Array(gzipSync(lines.join("\n") + "\n"));

test("a recording's first line, unpacked; anything not gzip is none", async () => {
  strictEqual(await firstLine(rec([HEADER, '{"t":1,"e":"tick"}'])), HEADER);
  strictEqual(await firstLine(new TextEncoder().encode(HEADER + "\n")), null);
  strictEqual(await firstLine(new Uint8Array([0x1f, 0x8b, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])), null);
});

test("Encounter Recorder's header, and nothing else", () => {
  strictEqual(isHeader(HEADER), true);
  strictEqual(isHeader('{"t":0,"e":"tick","format":6}'), false);
  strictEqual(isHeader('{"t":0,"e":"header","format":"6"}'), false);
  strictEqual(isHeader('{"t":0,"e":"header","format":0}'), false);
  strictEqual(isHeader("not json"), false);
  strictEqual(isHeader(null), false);
});

test("the switches: off unless FIGHTS is on; the defaults", () => {
  strictEqual(fightsOn({}), false);
  strictEqual(fightsOn({ FIGHTS: "off" }), false);
  strictEqual(fightsOn({ FIGHTS: " On " }), true);
  deepStrictEqual(fightNumbers({}), { public_default: false, most: 20, days: 30, kept: 12 });
  deepStrictEqual(fightNumbers({ FIGHTS_PUBLIC: "1", FIGHTS_MOST: "5", FIGHTS_DAYS: "0" }), { public_default: true, most: 5, days: 0, kept: 12 });
  deepStrictEqual(fightNumbers({ FIGHTS_MOST: "-1", FIGHTS_DAYS: "x" }), { public_default: false, most: 20, days: 30, kept: 12 });
});

test("an id: 22 base64url characters", () => {
  for (let i = 0; i < 50; i++) strictEqual(FIGHT_ID.test(newFightId()), true);
  strictEqual(FIGHT_ID.test("../../etc"), false);
});

const fight = (id: string, up: number): Fight => ({ id, foe: "x", label: "x", at: up, ticks: 200, died: false, taken: 0, dealt: 0, size: 1, public: true, up });

test("the list: newest first, past the most and too old go", () => {
  const now = 100 * 86_400_000;
  const list = [fight("a", now - 40 * 86_400_000), fight("b", now - 1000), fight("c", now - 2000), fight("d", now - 3000)];
  const { stay: kept, gone } = trimFights(list, 2, 30, now);
  deepStrictEqual(kept.map((f) => f.id), ["b", "c"]);
  deepStrictEqual(gone.map((f) => f.id).sort(), ["a", "d"]);
  deepStrictEqual(trimFights(list, 20, 0, now).stay.map((f) => f.id), ["b", "c", "d", "a"]); // (days 0: never too old)
});

const upload = (meta: unknown, file: Uint8Array) => {
  const form = new FormData();
  form.set("meta", JSON.stringify(meta));
  form.set("fight", new File([file], "fight.jsonl.gz"));
  return new Request("https://relay/fights/x", { method: "POST", body: form });
};

test("an upload: its facts cleaned and bounded, public only if said", async () => {
  const got = await readFight(upload({ foe: "Vardorvis\n", label: "Vardorvis", at: 1795180328946, ticks: 210, died: "yes", taken: 51, dealt: 700, public: true, extra: 1 }, rec([HEADER])));
  if (Array.isArray(got)) throw new Error(got[1]);
  deepStrictEqual(got.meta, { foe: "Vardorvis", label: "Vardorvis", at: 1795180328946, ticks: 210, died: false, taken: 51, dealt: 700, size: got.file.length });
  strictEqual(got.public, true);
  const none = await readFight(upload({}, rec([HEADER])));
  if (Array.isArray(none)) throw new Error(none[1]);
  strictEqual(none.public, null);
  strictEqual(none.meta.foe, "a fight");
});

test("a trip's fight: its trip kept as said, a bad one refused (update 8)", async () => {
  const base = { foe: "Vorkath", label: "Vorkath", at: 1795180328946, ticks: 90, died: false, taken: 0, dealt: 750 };
  const got = await readFight(upload({ ...base, trip: { id: "abcDEF123_-x", no: 3 } }, rec([HEADER])));
  if (Array.isArray(got)) throw new Error(got[1]);
  deepStrictEqual(got.meta.trip, { id: "abcDEF123_-x", no: 3 });
  const ended = await readFight(upload({ ...base, trip: { id: "abcDEF123_-x", no: 4, end: "left\n", x: 1 } }, rec([HEADER])));
  if (Array.isArray(ended)) throw new Error(ended[1]);
  deepStrictEqual(ended.meta.trip, { id: "abcDEF123_-x", no: 4, end: "left" });
  const none = await readFight(upload(base, rec([HEADER])));
  if (Array.isArray(none)) throw new Error(none[1]);
  strictEqual("trip" in none.meta, false);
  deepStrictEqual(await readFight(upload({ ...base, trip: { id: "no/slash!", no: 1 } }, rec([HEADER]))), [400, "a trip's id is 8 to 22 letters, digits, _ or -"]);
  deepStrictEqual(await readFight(upload({ ...base, trip: { id: "abcDEF123_-x", no: 0 } }, rec([HEADER]))), [400, "a trip's no is 1 to 999"]);
  deepStrictEqual(await readFight(upload({ ...base, trip: "abc" }, rec([HEADER]))), [400, "a trip is {id, no, end?}"]);
});

test("a fight's collection log slots and kill count (12/03/2026, the chat's !outside): kept as said, bounded, odd ones left out", async () => {
  const base = { foe: "Nex", label: "Nex", at: 1795180328946, ticks: 400, died: false, taken: 0, dealt: 3400 };
  const got = await readFight(upload({ ...base, slots: ["Nihil horn", " Torva full helm (damaged)\n", "Nihil horn", 3, "", null], kc: 1198 }, rec([HEADER])));
  if (Array.isArray(got)) throw new Error(got[1]);
  deepStrictEqual(got.meta.slots, ["Nihil horn", "Torva full helm (damaged)"]);
  strictEqual(got.meta.kc, 1198);
  const many = await readFight(upload({ ...base, slots: Array.from({ length: 50 }, (_, i) => "item " + i) }, rec([HEADER])));
  if (Array.isArray(many)) throw new Error(many[1]);
  strictEqual(many.meta.slots!.length, FIGHT_SLOTS_MOST);
  for (const bad of [{ slots: "Nihil horn", kc: "1198" }, { slots: [], kc: 0 }, { slots: [1, 2], kc: 1.5 }, { kc: -3 }]) {
    const none = await readFight(upload({ ...base, ...bad }, rec([HEADER])));
    if (Array.isArray(none)) throw new Error(none[1]);
    strictEqual("slots" in none.meta, false);
    strictEqual("kc" in none.meta, false);
  }
});

test("a fight that filled a collection log slot stays, uncounted, as a kept one does (12/03/2026)", () => {
  const now = 100 * 86_400_000, day = 86_400_000;
  const list = [fight("b", now - 1000), { ...fight("slot", now - 1500), slots: ["Nihil horn"] }, fight("c", now - 2000),
                { ...fight("old", now - 90 * day), slots: ["Pet zilyana"] }, fight("d", now - 3000)];
  const { stay, gone } = trimFights(list, 2, 30, now);
  deepStrictEqual(stay.map((f) => f.id), ["b", "slot", "c", "old"]);
  deepStrictEqual(gone.map((f) => f.id), ["d"]);
  deepStrictEqual(trimFights([{ ...fight("e", now), slots: [] }], 0, 30, now).gone.map((f) => f.id), ["e"]);
});

test("an upload that isn't a recording is refused", async () => {
  deepStrictEqual(await readFight(upload({}, new TextEncoder().encode(HEADER + "\n"))), [415, "that isn't an Encounter Recorder recording (gzipped)"]);
  deepStrictEqual(await readFight(upload({}, rec(['{"e":"tick"}']))), [415, "that isn't an Encounter Recorder recording (gzipped)"]);
  const bad = new FormData();
  bad.set("meta", "{}");
  deepStrictEqual(await readFight(new Request("https://relay/fights/x", { method: "POST", body: bad })), [400, "an upload is multipart: meta and fight"]);
});

// The scene moment (11/21/2026): ghillie's replay/3d/moment.js's file, "OMNT" and a version byte, gzipped
const MOMENT = new Uint8Array(gzipSync(Buffer.concat([Buffer.from("OMNT"), Buffer.from([1, 0, 2, 0, 1, 0, 0, 0]), Buffer.from("{}"), Buffer.alloc(10)])));
const momentPost = (body: Uint8Array, q = "tick=60", headers: Record<string, string> = {}) =>
  [new Request("https://relay/fights/x/" + "a".repeat(22) + "/moment?" + q, { method: "POST", body, headers }), new URLSearchParams(q)] as const;

test("a scene moment: gzip of OMNT and a version; nothing else", async () => {
  strictEqual(await isMoment(MOMENT), true);
  strictEqual(await isMoment(new Uint8Array(Buffer.concat([Buffer.from("OMNT"), Buffer.alloc(20)]))), false); // (not gzipped)
  strictEqual(await isMoment(new Uint8Array(gzipSync(Buffer.from("OMNT\u0000" + "x".repeat(20))))), false); // (version 0)
  strictEqual(await isMoment(rec([HEADER])), false);
  strictEqual(await isMoment(new Uint8Array(gzipSync(Buffer.from("OMN")))), false);
  strictEqual(momentKey("sburb", "a".repeat(22)), "fights/sburb/" + "a".repeat(22) + ".moment.bin");
});

test("a moment's upload: its tick from the query or the header; too big, no tick, past the end or not a moment refused", async () => {
  const ok = await readMoment(...momentPost(MOMENT), 688);
  if (Array.isArray(ok)) throw new Error(ok[1]);
  deepStrictEqual([ok.tick, ok.file.length], [60, MOMENT.length]);
  const [r, q] = momentPost(MOMENT, "", { "x-moment-tick": "380" });
  const byHeader = await readMoment(r, q, 688);
  if (Array.isArray(byHeader)) throw new Error(byHeader[1]);
  strictEqual(byHeader.tick, 380);
  deepStrictEqual(await readMoment(...momentPost(MOMENT, "tick=-1"), 688), [400, "which tick? (?tick=)"]);
  deepStrictEqual(await readMoment(...momentPost(MOMENT, ""), 688), [400, "which tick? (?tick=)"]);
  deepStrictEqual(await readMoment(...momentPost(MOMENT, "tick=900"), 688), [400, "that tick is past the fight's end"]);
  strictEqual(Array.isArray(await readMoment(...momentPost(MOMENT, "tick=900"), 0)), false); // (a fight of unknown length)
  deepStrictEqual(await readMoment(...momentPost(rec([HEADER])), 688), [415, "that isn't a scene moment (gzipped)"]);
  const big = new Uint8Array(MAX_MOMENT + 1);
  big.set(MOMENT);
  deepStrictEqual(await readMoment(...momentPost(big), 688), [413, "a moment is 3 MB at most"]);
});

test("the list: the featured fight marked, and named only to whoever can see it", () => {
  const a = { ...fight("a", 3), public: true }, b = { ...fight("b", 2), public: false }, c = { ...fight("c", 1), public: true };
  const mine = listed([a, b, c], true, "b");
  deepStrictEqual([mine.featured, mine.fights.map((f) => f.id), mine.fights.map((f) => !!f.featured)], ["b", ["a", "b", "c"], [false, true, false]]);
  const theirs = listed([a, b, c], false, "b");
  deepStrictEqual([theirs.featured, theirs.fights.map((f) => f.id)], [null, ["a", "c"]]); // (kept to themselves: not named)
  deepStrictEqual(listed([a, b, c], false, "c").featured, "c");
  deepStrictEqual(listed([a, c], false, "gone").featured, null); // (taken down since)
  deepStrictEqual(listed([a, c], false, null).fights.some((f) => f.featured), false);
});

// Kept for good, and one upload carrying the fight and its moment (11/21/2026; fights.ts's header)
test("kept for good: never trimmed by days or the most, nor counted against it; the featured one spared alike", () => {
  const now = 100 * 86_400_000, day = 86_400_000;
  const list = [{ ...fight("old", now - 90 * day), kept: true as const }, fight("b", now - 1000), fight("c", now - 2000),
                { ...fight("k", now - 2500), kept: true as const }, fight("d", now - 3000), fight("feat", now - 50 * day), fight("e", now - 60 * day)];
  const { stay, gone } = trimFights(list, 2, 30, now, "feat");
  deepStrictEqual(stay.map((f) => f.id), ["b", "c", "k", "feat", "old"]); // (newest first; two counted: b and c)
  deepStrictEqual(gone.map((f) => f.id), ["d", "e"]);
  deepStrictEqual(trimFights(list, 2, 30, now).gone.map((f) => f.id), ["d", "feat", "e"]); // (nothing featured)
  deepStrictEqual(trimFights(list, 0, 0, now).stay.map((f) => f.id), ["k", "old"]);
});

test("FIGHTS_KEPT: 12 unless said; and what kept= and featured= ask together", () => {
  strictEqual(fightNumbers({ FIGHTS_KEPT: "3" }).kept, 3);
  strictEqual(fightNumbers({ FIGHTS_KEPT: "0" }).kept, 0);
  strictEqual(fightNumbers({ FIGHTS_KEPT: "x" }).kept, 12);
  strictEqual(fightNumbers({ FIGHTS_KEPT: "-2" }).kept, 12);
  strictEqual(keptAsked("1", null), true);
  strictEqual(keptAsked(null, "1"), true); // (featuring keeps it)
  strictEqual(keptAsked("0", null), false);
  strictEqual(keptAsked("0", "0"), false);
  strictEqual(keptAsked(null, "0"), null);
  strictEqual(keptAsked(null, null), null);
  strictEqual(Array.isArray(keptAsked("0", "1")), true);
});

// a moment whose own meta says its tick, as moment.js writes it; version 2 (looping) as well
const momentFile = (tick: number, version = 1) => {
  const meta = Buffer.from(JSON.stringify({ kind: "outside-moment", v: version, tick }));
  const head = Buffer.alloc(12);
  head.write("OMNT", 0, "latin1"); head[4] = version; head.writeUInt16LE(meta.length, 6); head.writeUInt32LE(0, 8);
  return new Uint8Array(gzipSync(Buffer.concat([head, meta, Buffer.alloc(30)])));
};
const uploadWith = (meta: unknown, moment: Uint8Array | null, tick?: string) => {
  const form = new FormData();
  form.set("meta", JSON.stringify(meta));
  form.set("fight", new File([rec([HEADER])], "fight.jsonl.gz"));
  if (moment) form.set("moment", new File([moment], "moment.bin"));
  if (tick !== undefined) form.set("moment_tick", tick);
  return new Request("https://relay/fights/x", { method: "POST", body: form });
};

test("a moment's tick read from its own meta", async () => {
  strictEqual(await momentTick(momentFile(412)), 412);
  strictEqual(await momentTick(momentFile(7, 2)), 7);
  strictEqual(await momentTick(MOMENT), null); // (its meta is "{}")
  strictEqual(await momentTick(rec([HEADER])), null);
});

test("an upload carrying its moment: the tick from moment_tick, meta, or the file; a bad one refuses the whole", async () => {
  const none = await readFight(uploadWith({ ticks: 500 }, null));
  if (Array.isArray(none)) throw new Error(none[1]);
  strictEqual(none.moment, null);
  const part = await readFight(uploadWith({ ticks: 500 }, momentFile(400, 2), "450"));
  if (Array.isArray(part)) throw new Error(part[1]);
  deepStrictEqual([part.moment?.tick, part.moment?.file.length], [450, momentFile(400, 2).length]);
  const byMeta = await readFight(uploadWith({ ticks: 500, moment_tick: 300 }, momentFile(400)));
  if (Array.isArray(byMeta)) throw new Error(byMeta[1]);
  strictEqual(byMeta.moment?.tick, 300);
  const byFile = await readFight(uploadWith({ ticks: 500 }, momentFile(400)));
  if (Array.isArray(byFile)) throw new Error(byFile[1]);
  strictEqual(byFile.moment?.tick, 400);
  deepStrictEqual(await readFight(uploadWith({ ticks: 500 }, MOMENT)), [400, "which tick is the moment? (moment_tick)"]);
  deepStrictEqual(await readFight(uploadWith({ ticks: 500 }, momentFile(400), "soon")), [400, "which tick is the moment? (moment_tick)"]);
  deepStrictEqual(await readFight(uploadWith({ ticks: 500 }, momentFile(900))), [400, "that tick is past the fight's end"]);
  deepStrictEqual(await readFight(uploadWith({ ticks: 500 }, rec([HEADER]), "5")), [415, "that isn't a scene moment (gzipped)"]);
  const big = new Uint8Array(MAX_MOMENT + 1);
  big.set(MOMENT);
  deepStrictEqual(await readFight(uploadWith({ ticks: 500 }, big, "5")), [413, "a moment is 3 MB at most"]);
});

test("kill times: the game's, bounded; [] is read and none; anything else refused", async () => {
  deepStrictEqual(readTimes([]), []);
  deepStrictEqual(readTimes([{ boss: "Fractured Archive\n", time: "28:28.80", pb: "24:45.00", t: 7678, team: "3 players", extra: 1 }]),
    [{ boss: "Fractured Archive", time: "28:28.80", t: 7678, pb: "24:45.00", team: "3 players" }]);
  // (a new personal best: pb the same as the time isn't kept twice; best only if true)
  deepStrictEqual(readTimes([{ boss: "", time: "1:12", pb: "1:12", best: true, t: -3 }]), [{ boss: null, time: "1:12", t: 0, best: true }]);
  deepStrictEqual(readTimes([{ time: "1:02:03.4", best: "yes" }]), [{ boss: null, time: "1:02:03.4", t: 0 }]);
  strictEqual(timesRefused(readTimes([{ time: "soon" }])), true);
  strictEqual(timesRefused(readTimes([{ time: "1:12", pb: "<b>" }])), true);
  strictEqual(timesRefused(readTimes({ time: "1:12" })), true);
  strictEqual(timesRefused(readTimes(Array.from({ length: MAX_TIMES + 1 }, () => ({ time: "1:12" })))), true);
  strictEqual(timesRefused(readTimes([])), false);
  const post = (body: string) => new Request("https://relay/fights/x/id?times=1", { method: "POST", body });
  deepStrictEqual(await readTimesBody(post('{"times":[{"time":"1:48","pb":"1:12","t":90}]}')), [{ boss: null, time: "1:48", t: 90, pb: "1:12" }]);
  deepStrictEqual(await readTimesBody(post("not json")), [400, 'times are JSON: {"times": [...]}']);
  deepStrictEqual(await readTimesBody(post(JSON.stringify({ times: [], pad: "x".repeat(5000) }))), [413, "times are 4 KB at most"]);
});

test("an upload's meta may carry its kill times; bad ones refuse it", async () => {
  const got = await readFight(upload({ foe: "Giant Mole", times: [{ boss: "Giant Mole", time: "1:12", best: true, t: 140 }] }, rec([HEADER])));
  if (Array.isArray(got)) throw new Error(got[1]);
  deepStrictEqual(got.meta.times, [{ boss: "Giant Mole", time: "1:12", t: 140, best: true }]);
  deepStrictEqual(await readFight(upload({ times: [{ time: "later" }] }, rec([HEADER]))), [400, "a time is the game's, like 1:48 or 28:28.80"]);
  const none = await readFight(upload({}, rec([HEADER])));
  if (Array.isArray(none)) throw new Error(none[1]);
  strictEqual("times" in none.meta, false);
});

// The times' history and each boss's best (11/22/2026; fights.ts's header). The channel's own steps, as channel.ts
// takes them: an upload or ?times=1 puts a fight's times in (historyPut), the trim's gone go without their ids
// (historyGone, false), a take-down's go whole (historyGone, true), ?public= carries over (historyPublic), and the list
// is served as historyShown.
const day = 86_400_000, NOW = 200 * day;
const timed = (id: string, ago: number, times: FightTime[], o: Partial<Fight> = {}): Fight =>
  ({ ...fight(id, NOW - ago * day), foe: "Vardorvis", label: "Vardorvis", times, ...o });
const kill = (time: string, o: Partial<FightTime> = {}): FightTime => ({ boss: "Vardorvis", time, t: 100, ...o });
// (the channel as a whole: its fights and its history, trimmed as fightList trims them)
function channel(fights: Fight[], most = 20, days = 30) {
  let history: TimeEntry[] = [];
  for (const f of fights) history = historyPut(history, f);
  const { stay, gone } = trimFights(fights, most, days, NOW);
  history = historyGone(history, gone.map((f) => f.id), false);
  return { stay, gone, history };
}

test("a boss's key, as the page's; the game's times in seconds", () => {
  strictEqual(bossKey("The Nightmare"), "nightmare");
  strictEqual(bossKey("subdued Wintertodt"), "wintertodt");
  strictEqual(bossKey("Tombs of Amascut: Expert Mode"), "tombs of amascut expert");
  strictEqual(timeSeconds("1:12"), 72);
  strictEqual(timeSeconds("28:28.80"), 1708.8);
  strictEqual(timeSeconds("1:02:03"), 3723);
});

test("a fight's times as history: the fight's name when the line named none, its id, hidden if kept to themselves", () => {
  const f = timed("a".repeat(22), 1, [kill("1:12", { best: true }), { boss: null, time: "1:30", t: 9 }], { public: false, label: "Duke Sucellus" });
  deepStrictEqual(historyOf(f), [
    { key: "vardorvis", boss: "Vardorvis", at: f.at, t: 100, time: "1:12", best: true, id: f.id, hidden: true },
    { key: "duke sucellus", boss: "Duke Sucellus", at: f.at, t: 9, time: "1:30", id: f.id, hidden: true }]);
});

test("the history outlives a trim: past the most and past the days, the times stay without their ids", () => {
  const fights = [timed("old", 45, [kill("2:59")]), ...Array.from({ length: 22 }, (_, i) => timed("f" + i, i * 0.1, [kill("2:" + (10 + i))]))];
  const { stay, gone, history } = channel(fights, 20, 30);
  deepStrictEqual(gone.map((f) => f.id), ["f21", "old"]); // (f0, the best, kept uncounted: so twenty more)
  strictEqual(history.length, 23); // (every time still there)
  const ups = new Set(stay.map((f) => f.id));
  for (const e of history) strictEqual(!!e.id, ups.has(e.id ?? ""), "an id only while its fight is up");
  strictEqual(history.find((e) => e.time === "2:59")?.id, undefined); // (the 45-day-old one: trimmed, but on record)
  strictEqual(history[0].time, "2:59"); // (oldest first)
});

test("a take-down takes its times with it; a trim doesn't", () => {
  let h = historyPut([], timed("a", 1, [kill("1:12"), kill("1:20", { t: 300 })]));
  h = historyPut(h, timed("b", 2, [kill("1:40")]));
  deepStrictEqual(historyGone(h, ["a"], true).map((e) => e.time), ["1:40"]);
  deepStrictEqual(historyGone(h, ["a"], false).map((e) => [e.time, e.id ?? null]), [["1:40", "b"], ["1:12", null], ["1:20", null]]);
  // (times set again: the fight's old ones replaced, not doubled)
  deepStrictEqual(historyPut(h, timed("a", 1, [kill("1:11")])).map((e) => e.time), ["1:40", "1:11"]);
  deepStrictEqual(historyPut(h, timed("a", 1, [])).map((e) => e.time), ["1:40"]);
});

test("the history never shows a visitor the times of a fight kept to themselves, up or gone", () => {
  const pub = timed("pub", 1, [kill("1:20")]), priv = timed("priv", 2, [kill("1:10")], { public: false });
  let h = historyPut(historyPut([], pub), priv);
  const list = [pub, priv];
  deepStrictEqual(historyShown(h, false, list.filter((f) => f.public)).map((e) => e.time), ["1:20"]);
  deepStrictEqual(historyShown(h, true, list).map((e) => [e.time, e.id, !!e.hidden]), [["1:10", "priv", true], ["1:20", "pub", false]]);
  strictEqual(historyShown(h, false, [pub]).some((e) => "hidden" in e), false);
  // (trimmed while kept to themselves: still the owner's only)
  const trimmed = historyGone(h, ["priv"], false);
  deepStrictEqual(historyShown(trimmed, false, [pub]).map((e) => e.time), ["1:20"]);
  // (shown later, kept to themselves again: the times follow)
  h = historyPublic(h, "priv", true);
  deepStrictEqual(historyShown(h, false, list).map((e) => e.time), ["1:10", "1:20"]);
  h = historyPublic(h, "pub", false);
  deepStrictEqual(historyShown(h, false, [priv]).map((e) => e.time), ["1:10"]);
  // (an id only for a fight this viewer is shown)
  deepStrictEqual(historyShown(h, false, []).map((e) => e.id ?? null), [null]);
});

test("the history's cap: the oldest go first, never a boss's best nor a fight still up", () => {
  let h: TimeEntry[] = [];
  h = historyPut(h, timed("best", 100, [kill("0:59")]));
  for (let i = 0; i < 30; i++) h = historyGone(historyPut(h, timed("g" + i, 90 - i, [kill("1:" + (10 + i))])), ["g" + i], false);
  h = historyPut(h, timed("up", 95, [kill("2:00")]));
  h = historyGone(h, ["best"], false);
  const capped = historyCap(h, 10);
  strictEqual(capped.length, 10);
  strictEqual(capped[0].time, "0:59"); // (the best, oldest of all, kept)
  strictEqual(capped.some((e) => e.id === "up"), true); // (its fight's still up)
  deepStrictEqual(capped.slice(2).map((e) => e.time), ["1:32", "1:33", "1:34", "1:35", "1:36", "1:37", "1:38", "1:39"]);
});

test("each boss's best is kept past the most and past the days, uncounted", () => {
  const best = timed("best", 50, [kill("1:02")]);
  const rest = Array.from({ length: 20 }, (_, i) => timed("f" + i, i * 0.1, [kill("1:" + (30 + i))]));
  const { stay, gone } = trimFights([best, ...rest], 20, 30, NOW);
  deepStrictEqual(gone, []);
  strictEqual(stay.length, 21); // (twenty counted, and the best)
  strictEqual(stay.some((f) => f.id === "best"), true);
  // (the best of another boss too, and a raid's per team size)
  const raid = (id: string, ago: number, time: string, team: string) => timed(id, ago, [{ boss: "Chambers of Xeric", time, t: 1, team }]);
  const raids = [raid("solo", 60, "40:00", "Solo"), raid("trio", 61, "30:00", "3 players"), raid("trio2", 62, "31:00", "3 players")];
  deepStrictEqual([...bestIds([best, ...rest, ...raids])].sort(), ["best", "solo", "trio"]);
  deepStrictEqual(trimFights([best, ...rest, ...raids], 20, 30, NOW).gone.map((f) => f.id), ["trio2"]);
  // (nothing timed: none kept for it)
  strictEqual(bestIds([fight("x", 1)]).size, 0);
});

test("a best beaten is let go (and its time stays on record); taken down, the next quickest holds it", () => {
  const old = timed("old", 40, [kill("1:05")]), mid = timed("mid", 35, [kill("1:08")]), now = timed("new", 0, [kill("1:01")]);
  deepStrictEqual(trimFights([old, mid], 20, 30, NOW).stay.map((f) => f.id), ["old"]); // (old holds it; mid's days are up)
  const after = channel([old, mid, now], 20, 30);
  deepStrictEqual(after.stay.map((f) => f.id), ["new"]); // (beaten: old rejoins the trim and goes)
  deepStrictEqual(after.history.map((e) => [e.time, e.id ?? null]), [["1:05", null], ["1:08", null], ["1:01", "new"]]);
  // (the best taken down: the next quickest still up holds it)
  deepStrictEqual([...bestIds([old, mid])], ["old"]);
  deepStrictEqual([...bestIds([mid])], ["mid"]);
  // (a tie: the earlier keeps it)
  deepStrictEqual([...bestIds([timed("later", 1, [kill("1:05")]), old])], ["old"]);
});

test("the best marked in the list, worked out here: a stored best never counts", () => {
  const a = timed("a", 1, [kill("1:05")]), b = { ...timed("b", 2, [kill("1:30")]), best: true as const }, c = fight("c", 3);
  deepStrictEqual(markBest([a, b, c]).map((f) => !!f.best), [true, false, false]);
  strictEqual("best" in markBest([b])[0], true); // (alone, b is the best)
  strictEqual("best" in markBest([c])[0], false);
});

test("the 12 kept for good don't count a best: the count is of kept alone", () => {
  // (channel.ts's ?kept=1 counts the list's `kept`; a best isn't kept unless its owner kept it)
  const list = markBest([timed("best", 1, [kill("1:00")]), { ...timed("k", 2, []), kept: true as const }]);
  strictEqual(list.filter((x) => x.kept).length, 1);
  strictEqual(list.filter((x) => x.best).length, 1);
});

// A boss's best with the kept ones (11/22/2026): the switch, gone (12/03/2026)
test("the switch for a boss's best with the kept ones is gone: every best still marked and kept, none with_kept", () => {
  const vard = timed("vard", 50, [kill("1:02")]), duke = timed("duke", 55, [{ boss: "Duke Sucellus", time: "1:50", t: 1 }]);
  const rest = Array.from({ length: 3 }, (_, i) => timed("f" + i, i, [kill("1:" + (30 + i))]));
  const list = [vard, duke, ...rest];
  deepStrictEqual(trimFights(list, 20, 30, NOW).gone, []);
  const marked = markBest(list);
  deepStrictEqual(marked.map((f) => [f.id, !!f.best]), [["vard", true], ["duke", true], ["f0", false], ["f1", false], ["f2", false]]);
  strictEqual(marked.filter((f) => f.kept).length, 0); // (a best isn't kept for good: the 12 untouched)
  // (one stored from before never shows)
  strictEqual("with_kept" in markBest([{ ...fight("x", 1), with_kept: true } as Fight])[0], false);
  ok(BEST_SHOW_GONE.includes("switch is gone"));
});

// ---- the Array's fights (11/26/2026): only the shown ones, the open pages', newest first by when they went up ----
const H = 3_600_000, D = 86_400_000;
const shownF = (id: string, up: number, more: Partial<Fight> = {}): Fight => ({ ...fight(id, up), foe: "Vorkath", label: "Vorkath", at: up - 60_000, ticks: 150, ...more });

test("the Array's fights: a fight's tile in the feed's shape, its last kill time, its moment's tick, its trip", () => {
  const f = shownF("a", 1000, { moment: { tick: 140, size: 9, at: 5 }, times: [{ boss: null, time: "1:30", t: 100 }, { boss: null, time: "1:28", t: 140, best: true }], trip: { id: "tripabcd", no: 2 } });
  deepStrictEqual(feedOf("sburb", f), { channel: "sburb", id: "a", foe: "Vorkath", label: "Vorkath", at: 1000 - 60_000, up: 1000, ticks: 150, died: false,
    moment: { tick: 140 }, time: "1:28", pb: true, trip: { id: "tripabcd", no: 2 } });
  // (nothing it doesn't have: no size, damage, kept, featured or the moment's own size)
  deepStrictEqual(Object.keys(feedOf("x", shownF("b", 1))).sort(), ["at", "channel", "died", "foe", "id", "label", "ticks", "up"]);
  strictEqual(feedBoss({ label: "Theatre of Blood", foe: "The Maiden of Sugadinti, Sotetseg and 2 more" }), "Theatre of Blood");
  strictEqual(feedBoss({ label: "", foe: "Vorkath" }), "Vorkath");
});

test("the Array's fights: only shown ones, newest first; kept to themselves goes; a change put in its place", () => {
  const now = 100 * D, feed = new FightFeed();
  strictEqual(feed.put("sburb", shownF("a", now - 3 * H), now), true);
  strictEqual(feed.put("sburb", shownF("b", now - H), now), true);
  strictEqual(feed.put("oran", shownF("c", now - 2 * H, { public: false }), now), false); // (kept to themselves: never in)
  deepStrictEqual(feed.list.map((e) => e.id), ["b", "a"]);
  strictEqual(feed.put("sburb", shownF("b", now - H), now), false); // (the same again: nothing to write)
  strictEqual(feed.put("sburb", shownF("b", now - H, { moment: { tick: 9, size: 1, at: 1 } }), now), true);
  deepStrictEqual(feed.list[0].moment, { tick: 9 });
  strictEqual(feed.put("sburb", shownF("b", now - H, { public: false }), now), true); // (hidden again: out)
  deepStrictEqual(feed.list.map((e) => e.id), ["a"]);
  // (the same id on another page is another fight)
  feed.put("oran", shownF("a", now - 30 * 60_000), now);
  deepStrictEqual(feed.list.map((e) => e.channel + "/" + e.id), ["oran/a", "sburb/a"]);
});

test("the Array's fights: trimmed stays counted without its link; taken down goes; a page taken back goes", () => {
  const now = 100 * D, feed = new FightFeed();
  ["a", "b", "c"].forEach((id, i) => feed.put("sburb", shownF(id, now - (i + 1) * H), now));
  feed.put("oran", shownF("d", now - 30 * 60_000, { label: "Zulrah", foe: "Zulrah" }), now);
  strictEqual(feed.gone("sburb", ["c"], false), true);
  strictEqual(feed.gone("sburb", ["b"], true), true);
  strictEqual(feed.gone("sburb", ["nope"], true), false);
  const open = new Map<string, string | null>([["sburb", "Sburb"], ["oran", null]]);
  const r = feed.read(open, now);
  deepStrictEqual(r.fights.map((e) => e.id), ["d", "a"]);
  deepStrictEqual(r.fights.map((e) => e.name), ["oran", "Sburb"]); // (the channel where the game's name isn't known)
  deepStrictEqual(r.bosses, [{ boss: "Vorkath", key: "vorkath", day: 2, week: 2 }, { boss: "Zulrah", key: "zulrah", day: 1, week: 1 }]);
  strictEqual(feed.drop("sburb"), true);
  deepStrictEqual(feed.read(open, now).bosses.map((b) => b.key), ["zulrah"]);
});

test("the Array's fights: only the open pages' (a friends-only page or one taken back, left out at the read)", () => {
  const now = 100 * D, feed = new FightFeed();
  feed.put("sburb", shownF("a", now - H), now);
  feed.put("coded", shownF("b", now - 2 * H), now);
  const r = feed.read(new Map([["sburb", "Sburb"]]), now);
  deepStrictEqual(r.fights.map((e) => e.channel), ["sburb"]);
  deepStrictEqual(r.bosses, [{ boss: "Vorkath", key: "vorkath", day: 1, week: 1 }]);
  strictEqual(feed.list.length, 2); // (kept: the page may be opened again)
});

test("the Array's fights: the day's and the week's counts, the busiest first, named as the newest says", () => {
  const now = 100 * D, feed = new FightFeed();
  feed.put("a", shownF("1", now - 2 * D, { label: "The Leviathan" }), now);
  feed.put("a", shownF("2", now - 3 * D, { label: "The Leviathan" }), now);
  feed.put("a", shownF("3", now - 4 * D, { label: "Leviathan" }), now);
  feed.put("b", shownF("4", now - H, { label: "Theatre of Blood", foe: "The Maiden of Sugadinti and 3 more" }), now);
  feed.put("b", shownF("5", now - 2 * H, { label: "", foe: "Nex" }), now);
  feed.put("b", shownF("6", now - 3 * H, { label: "", foe: "Nex" }), now);
  feed.put("c", shownF("7", now - 8 * D), now); // (past the week: never in)
  const r = feed.read(new Map([["a", null], ["b", null], ["c", null]]), now);
  deepStrictEqual(r.bosses, [{ boss: "The Leviathan", key: "leviathan", day: 0, week: 3 }, { boss: "Nex", key: "nex", day: 2, week: 2 },
    { boss: "Theatre of Blood", key: "theatre of blood", day: 1, week: 1 }]);
  strictEqual(r.days, FEED_DAYS);
  deepStrictEqual([r.day, r.week], [3, 6]); // (every boss's, in all)
  strictEqual(r.since, now - FEED_DAYS * D);
  deepStrictEqual(r.fights.map((e) => e.id), ["4", "5", "6", "1", "2", "3"]);
  deepStrictEqual(feed.read(new Map([["b", null]]), now, 2).fights.map((e) => e.id), ["4", "5"]); // (the limit)
  strictEqual(feed.read(new Map([["b", null]]), now, 500).fights.length, 3);
  // (?boss=: one boss's alone, "Leviathan" and "The Leviathan" both; the counts all the same)
  const lev = feed.read(new Map([["a", null], ["b", null], ["c", null]]), now, 60, "leviathan");
  deepStrictEqual(lev.fights.map((e) => e.id), ["1", "2", "3"]);
  deepStrictEqual(lev.bosses, r.bosses);
  deepStrictEqual(feed.read(new Map([["a", null], ["b", null]]), now, 60, "nobody").fights, []);
  strictEqual(feed.read(new Map([["a", null]]), now, 500, "leviathan").fights.length, 3); // (past a page for one boss)
});

test("the Array's fights: the oldest go past the most, and the counts say from when they're whole; kept and read back", () => {
  const now = 100 * D, feed = new FightFeed();
  for (let i = 0; i < FEED_KEPT + 5; i++) feed.put("a", shownF("f" + i, now - D + i * 1000), now);
  strictEqual(feed.list.length, FEED_KEPT);
  strictEqual(feed.list[feed.list.length - 1].id, "f5");
  strictEqual(feed.cut, now - D + 4 * 1000);
  const r = feed.read(new Map([["a", null]]), now);
  strictEqual(r.since, now - D + 4000);
  strictEqual(r.fights.length, FEED_LATEST);
  strictEqual(r.fights[0].id, "f" + (FEED_KEPT + 4));
  // (its storage's row, read back as it was)
  const back = FightFeed.from(JSON.parse(JSON.stringify(feed.saved())));
  deepStrictEqual(back.saved(), feed.saved());
  strictEqual(FightFeed.from(undefined).seeded, false);
  deepStrictEqual(FightFeed.from({ list: [null, { channel: "a", up: 1 }, { up: 2 }], seeded: true }).list, [{ channel: "a", up: 1 }]);
  // (a week on, all of it gone)
  strictEqual(feed.expire(now + FEED_DAYS * D), true);
  strictEqual(feed.list.length, 0);
});


test("visits: a run of short survived visits to one boss is one group, counted once against the most (11/28/2026)", () => {
  const m = 60_000, t0 = 50 * 86_400_000;
  const v = (id: string, at: number, ticks: number, foe = "Corporeal Beast", died = false): Fight =>
    ({ id, foe, label: foe, at, ticks, died, taken: 0, dealt: 0, size: 1, public: true, up: at + ticks * 600 + 1000 });
  // (phas3r_im's: dips of 15-30 ticks a minute apart, then the kill; then, an hour on, one more dip alone)
  const list = [v("d1", t0, 17), v("d2", t0 + m, 15), v("d3", t0 + 2 * m, 20), v("kill", t0 + 3 * m, 514),
    v("other", t0 + 10 * m, 300, "Zulrah"), v("late", t0 + 70 * m, 16), v("z1", t0 + 80 * m, 300, "Zulrah")];
  const g = fightGroups(list);
  deepStrictEqual(["d1", "d2", "d3", "kill"].map((id) => g.get(id)), ["v:d1", "v:d1", "v:d1", "v:d1"]);
  strictEqual(g.has("late"), false); // (one dip alone is no run)
  strictEqual(g.has("other"), false);
  // (a death ends a run as the kill does: the fall is in it, as a trip's)
  const fell = fightGroups([v("a", t0, 17), v("b", t0 + m, 15, "Corporeal Beast", true)]);
  deepStrictEqual([fell.get("a"), fell.get("b")], ["v:a", "v:a"]);
  // (a gap past ten minutes starts afresh)
  strictEqual(fightGroups([v("a", t0, 17), v("b", t0 + 12 * m, 15)]).size, 0);
  // (counted once: four groups, newest first z1, the late dip, Zulrah, then the run's four recordings as one)
  const now = t0 + 90 * m;
  deepStrictEqual(trimFights(list, 4, 30, now).gone.map((f) => f.id), []);
  deepStrictEqual(trimFights(list, 3, 30, now).gone.map((f) => f.id).sort(), ["d1", "d2", "d3", "kill"]);
  // (a trip's recordings are one group by their trip)
  const tr = [v("k1", t0, 300), v("k2", t0 + 5 * m, 300)].map((f, i) => ({ ...f, trip: { id: "tripAAAAAAAA", no: i + 1 } }));
  deepStrictEqual(trimFights(tr.concat([v("z", t0 + 20 * m, 300, "Zulrah")]), 1, 30, now).stay.map((f) => f.id), ["z"]);
});

// Unlisted (12/02/2026; fights.ts's header, "Unlisted"): opened by anyone with its link, listed for no one but its owner
const unl = (id: string, up: number, more: Partial<Fight> = {}): Fight => ({ ...fight(id, up), public: false, unlisted: true, ...more });

test("unlisted: opened by its id by anyone; kept to themselves only by its owner", () => {
  const pub = fight("pub", 3), u = unl("u", 2), priv = { ...fight("priv", 1), public: false };
  deepStrictEqual([pub, u, priv].map((f) => openedBy(f, false)), [true, true, false]);
  deepStrictEqual([pub, u, priv].map((f) => openedBy(f, true)), [true, true, true]);
  // (a stray unlisted on a shown one changes nothing: shown is shown)
  strictEqual(openedBy({ ...fight("x", 1), unlisted: true }, false), true);
});

test("unlisted: in no visitor's list, in the owner's marked, and in the list of whoever names it (?with=)", () => {
  const pub = fight("pub", 3), u = unl("u", 2), priv = { ...fight("priv", 1), public: false }, list = [pub, u, priv];
  deepStrictEqual(listed(list, false, null).fights.map((f) => f.id), ["pub"]);
  const mine = listed(list, true, null).fights;
  deepStrictEqual(mine.map((f) => [f.id, !!f.unlisted, f.public]), [["pub", false, true], ["u", true, false], ["priv", false, false]]);
  // (named: that one with the shown ones; one kept to themselves or shown, or none, names nothing more)
  deepStrictEqual(listed(list, false, null, "u").fights.map((f) => f.id), ["pub", "u"]);
  deepStrictEqual(listed(list, false, null, "priv").fights.map((f) => f.id), ["pub"]);
  deepStrictEqual(listed(list, false, null, "pub").fights.map((f) => f.id), ["pub"]);
  deepStrictEqual(listed(list, false, null, "nothing-here").fights.map((f) => f.id), ["pub"]);
  deepStrictEqual(listed(list, true, null, "u").fights.map((f) => f.id), ["pub", "u", "priv"]); // (the owner's is whole anyway)
  // (featured and unlisted: named to the owner only, never by ?with=)
  deepStrictEqual(listed(list, false, "u").featured, null);
  const named = listed(list, false, "u", "u");
  deepStrictEqual([named.featured, named.fights.some((f) => f.featured)], [null, false]);
  deepStrictEqual(listed(list, true, "u").featured, "u");
});

test("unlisted: a link to one of a trip's opens its trip's other unlisted ones, never one kept to themselves", () => {
  const trip = (no: number) => ({ trip: { id: "tripNexNexNex", no } });
  const t1 = unl("t1", 5, trip(1)), t2 = unl("t2", 4, trip(2)), t3 = { ...fight("t3", 3), public: false, ...trip(3) }, t4 = { ...fight("t4", 2), ...trip(4) };
  const other = unl("other", 1);
  const list = [t1, t2, t3, t4, other];
  deepStrictEqual([...linkedBy(list, "t2")].sort(), ["t1", "t2"]);
  deepStrictEqual(listed(list, false, null, "t1").fights.map((f) => f.id), ["t1", "t2", "t4"]);
  deepStrictEqual([...linkedBy(list, "other")], ["other"]); // (not of the trip: alone)
  deepStrictEqual([...linkedBy(list, "t4")], []); // (a shown one's link: the list as it is)
  deepStrictEqual([...linkedBy(list, "t3")], []);
});

test("?public=: 1, 0 or unlisted, nothing else; 1 or 0 ends unlisted", () => {
  deepStrictEqual(["1", "0", "unlisted"].map(shownAsked), [{ public: true, unlisted: false }, { public: false, unlisted: false }, { public: false, unlisted: true }]);
  deepStrictEqual(["2", "", "true", "Unlisted", null].map(shownAsked), [null, null, null, null, null]);
  const f = fight("a", 1);
  deepStrictEqual(setShown(f, { public: false, unlisted: true }), { ...fight("a", 1), public: false, unlisted: true });
  strictEqual("unlisted" in setShown(f, { public: true, unlisted: false }), false);
  strictEqual(f.public, true);
  setShown(f, { public: false, unlisted: true });
  deepStrictEqual([f.public, "unlisted" in setShown(f, { public: false, unlisted: false })], [false, false]);
});

test("unlisted: an upload's meta may ask it (\"unlisted\"); anything else not true or false is the relay's default", async () => {
  const got = await readFight(upload({ foe: "Nex", public: "unlisted" }, rec([HEADER])));
  if (Array.isArray(got)) throw new Error(got[1]);
  strictEqual(got.public, "unlisted");
  const odd = await readFight(upload({ foe: "Nex", public: "Unlisted" }, rec([HEADER])));
  if (Array.isArray(odd)) throw new Error(odd[1]);
  strictEqual(odd.public, null);
});

test("unlisted: its times hidden from a visitor's history, as one kept to themselves; shown again, they follow", () => {
  const pub = timed("pub", 1, [kill("1:20")]), u = timed("u", 2, [kill("1:10")], { public: false, unlisted: true });
  deepStrictEqual(historyOf(u).map((e) => !!e.hidden), [true]);
  let h = historyPut(historyPut([], pub), u);
  deepStrictEqual(historyShown(h, false, listed([pub, u], false, null).fights).map((e) => e.time), ["1:20"]);
  // (named by ?with=: still no time of it in a visitor's history; the page's kill board is the page's list)
  deepStrictEqual(historyShown(h, false, listed([pub, u], false, null, "u").fights).map((e) => e.time), ["1:20"]);
  deepStrictEqual(historyShown(h, true, [pub, u]).map((e) => [e.time, !!e.hidden]), [["1:10", true], ["1:20", false]]);
  h = historyPublic(h, "u", true);
  deepStrictEqual(historyShown(h, false, [pub, u]).map((e) => e.time), ["1:10", "1:20"]);
});

test("unlisted: never on the front page (the Array's fights); one made unlisted goes from it", () => {
  const now = 100 * D, feed = new FightFeed();
  strictEqual(feed.put("sburb", shownF("u", now - H, { public: false, unlisted: true }), now), false);
  strictEqual(feed.put("sburb", shownF("a", now - 2 * H), now), true);
  strictEqual(feed.put("sburb", shownF("a", now - 2 * H, { public: false, unlisted: true }), now), true);
  deepStrictEqual(feed.list, []);
});

test("unlisted: trimmed as any other (30 days, the most); kept for good, featured or a boss's best, spared alike", () => {
  const now = 100 * D;
  const old = unl("old", now - 40 * D), fresh = unl("fresh", now - D), keptOld = unl("keptOld", now - 40 * D, { kept: true });
  const featOld = unl("featOld", now - 40 * D);
  const bestOld = { ...unl("bestOld", now - 40 * D), times: [kill("1:00")] }, slower = { ...fight("slower", now - 2 * D), times: [kill("1:30")] };
  const { stay, gone } = trimFights([old, fresh, keptOld, featOld, bestOld, slower], 20, 30, now, "featOld");
  deepStrictEqual(gone.map((f) => f.id), ["old"]);
  deepStrictEqual(stay.map((f) => f.id).sort(), ["bestOld", "featOld", "fresh", "keptOld", "slower"]);
  // (and past the most, newest first, unlisted or not)
  deepStrictEqual(trimFights([unl("u1", now - 1), fight("p2", now - 2), unl("u3", now - 3)], 2, 30, now).gone.map((f) => f.id), ["u3"]);
});

test("trips put together by the keeper: each group a trip by time; refused with why", () => {
  const list = [fight("a", 3000), fight("b", 1000), fight("c", 2000), { ...fight("d", 4000), foe: "y" }, { ...fight("e", 5000), trip: { id: "tripalready1", no: 1 } }];
  let n = 0;
  const got = tripsTold(list, { trips: [["a", "b", "c"]] }, () => "trip000" + ++n) as Fight[];
  deepStrictEqual(got.map((f) => [f.id, f.trip]), [["b", { id: "trip0001", no: 1 }], ["c", { id: "trip0001", no: 2 }], ["a", { id: "trip0001", no: 3 }]]);
  strictEqual(list[0].trip, undefined); // (the list itself untouched: what's answered is put back)
  const no = (body: unknown) => (tripsTold(list, body, () => "trip0001") as [number, string])[0];
  strictEqual(no(null), 400); strictEqual(no({ trips: [] }), 400); strictEqual(no({ trips: [["a"]] }), 400);
  strictEqual(no({ trips: [["a", "zz"]] }), 404); strictEqual(no({ trips: [["a", "b"], ["b", "c"]] }), 400);
  strictEqual(no({ trips: [["a", "d"]] }), 400); strictEqual(no({ trips: [["a", "e"]] }), 409);
});

test("a glimpse (update 10): its kind kept, anything else left out", async () => {
  const up = async (meta: Record<string, unknown>) => {
    const form = new FormData();
    form.set("meta", JSON.stringify({ foe: "Heron", label: "a pet", at: 1_800_000_000_000, ticks: 7, ...meta }));
    const head = new TextEncoder().encode('{"t":0,"c":1,"e":"header","format":6,"label":"a pet"}\n');
    const { gzipSync } = await import("node:zlib");
    form.set("fight", new File([gzipSync(head)], "fight.jsonl.gz"));
    return readFight(new Request("https://x/", { method: "POST", body: form }));
  };
  const got = await up({ glimpse: "pet" });
  ok(!Array.isArray(got));
  strictEqual((got as { meta: Fight }).meta.glimpse, "pet");
  strictEqual(((await up({ glimpse: "dance" })) as { meta: Fight }).meta.glimpse, undefined);
});

test("update 11's glimpses: the new kinds kept, and marks each of a kind with its words, the rest left out", async () => {
  const up = async (meta: Record<string, unknown>) => {
    const form = new FormData();
    form.set("meta", JSON.stringify({ foe: "elite clue 412", label: "elite clue 412", at: 1_800_000_000_000, ticks: 7, ...meta }));
    const head = new TextEncoder().encode('{"t":0,"c":1,"e":"header","format":6,"label":"elite clue 412"}\n');
    const { gzipSync } = await import("node:zlib");
    form.set("fight", new File([gzipSync(head)], "fight.jsonl.gz"));
    return (await readFight(new Request("https://x/", { method: "POST", body: form }))) as { meta: Fight };
  };
  const got = await up({ glimpse: "clue", marks: [{ kind: "drop", what: "3rd age amulet worth 9.1M" }, { kind: "slot", what: "3rd age amulet" },
    { kind: "dance", what: "x" }, { kind: "kc", what: "" }, "nope"] });
  strictEqual(got.meta.glimpse, "clue");
  deepStrictEqual(got.meta.marks, [{ kind: "drop", what: "3rd age amulet worth 9.1M" }, { kind: "slot", what: "3rd age amulet" }]);
  strictEqual((await up({})).meta.marks, undefined);
  for (const k of ["drop", "purple", "kc", "quest", "diary", "xp", "death"]) strictEqual((await up({ glimpse: k })).meta.glimpse, k);
});

test("timed by Outside (update 10): kept as Outside's, its own bests against its own, never the game's", () => {
  // (the sender's best is never taken for one timed by Outside)
  deepStrictEqual(readTimes([{ boss: "Giant Mole", time: "0:49.80", t: 93, by: "outside", best: true }]), [{ boss: "Giant Mole", time: "0:49.80", t: 93, by: "outside" }]);
  deepStrictEqual(readTimes([{ time: "1:12", by: "someone" }]), [{ boss: null, time: "1:12", t: 0 }]);
  const mole = (id: string, time: string, by?: "outside") => ({ ...fight(id, 1000), foe: "Giant Mole", times: [{ boss: "Giant Mole", time, t: 9, ...(by ? { by } : {}) }] }) as Fight;
  // (the first timed: no record to beat, so no best)
  deepStrictEqual(outsideBests([], mole("a", "0:50.40", "outside")), [{ boss: "Giant Mole", time: "0:50.40", t: 9, by: "outside" }]);
  const history = historyOf(mole("a", "0:50.40", "outside")).concat(historyOf(mole("g", "0:30.00")));
  strictEqual(history[0].by, "outside");
  // (quicker than the Outside time before: a best; the game's quicker time never counts against it)
  deepStrictEqual(outsideBests(history, mole("b", "0:45.00", "outside"))![0].best, true);
  strictEqual(outsideBests(history, mole("c", "0:55.00", "outside"))![0].best, undefined);
  // (each boss's best kept apart: the game's 0:30 holds the game's, Outside's 0:45 its own)
  const best = bestIds([mole("g", "0:30.00"), mole("b", "0:45.00", "outside"), mole("c", "0:55.00", "outside")]);
  deepStrictEqual([...best].sort(), ["b", "g"]);
});

test("every boss's encounters still up: a page's row, what it has of each boss, every boss by name, one boss's all", () => {
  const now = 100 * D;
  let row = upPut([], "sburb", shownF("a", now - 40 * D))!;                    // (however old: still up on its page)
  row = upPut(row, "sburb", shownF("b", now - H, { label: "The Nex", foe: "Nex" }))!;
  strictEqual(upPut(row, "sburb", shownF("c", now, { public: false })), null);  // (kept to themselves: never in)
  strictEqual(upPut(row, "sburb", shownF("g", now, { glimpse: "pet" } as Partial<Fight>)), null); // (a glimpse: no)
  strictEqual(upPut(row, "sburb", shownF("a", now - 40 * D)), null);            // (the same again: nothing to write)
  deepStrictEqual(row.map((e) => e.id), ["b", "a"]);
  deepStrictEqual(upSummary(row), { nex: ["The Nex", 1, now - H], vorkath: ["Vorkath", 1, now - 40 * D] });
  const oran = upPut([], "oran", shownF("d", now - 2 * H))!;
  const sum = upSumFrom({ seeded: true, ch: { sburb: upSummary(row), oran: upSummary(oran), hidden: upSummary(oran) } });
  const open = new Map<string, string | null>([["sburb", "Sburb"], ["oran", null]]);
  deepStrictEqual(everyBoss(sum, open), [{ boss: "The Nex", key: "nex", n: 1, last: now - H }, { boss: "Vorkath", key: "vorkath", n: 2, last: now - 2 * H }]);
  deepStrictEqual(upPagesWith(sum, open, "vorkath").sort(), ["oran", "sburb"]);
  const rows = new Map([["sburb", row], ["oran", oran], ["hidden", oran]]);
  deepStrictEqual(upBoss(rows, open, "vorkath").map((e) => e.name + "/" + e.id), ["oran/d", "Sburb/a"]);
  // (shown no more, trimmed or taken down: out)
  deepStrictEqual(upPut(row, "sburb", shownF("a", now - 40 * D, { public: false }))!.map((e) => e.id), ["b"]);
  deepStrictEqual(upGone(row, ["b"])!.map((e) => e.id), ["a"]);
  strictEqual(upGone(row, ["zz"]), null);
  deepStrictEqual(upSumFrom(undefined), { seeded: false, v: 1, ch: {} });
  // (a place or a part counted under its boss or raid; the Nightmare's two apart, by the foe)
  strictEqual(feedBoss({ label: "Archive Guardian", foe: "Archive Guardian, Ezekiel and 5 more" }), "The Fractured Archive");
  strictEqual(feedBoss({ label: "Zul-Andra", foe: "Zulrah" }), "Zulrah");
  strictEqual(feedBoss({ label: "Nightmare of Ashihama", foe: "The Nightmare, Totem" }), "The Nightmare");
  strictEqual(feedBoss({ label: "Nightmare of Ashihama", foe: "Phosani's Nightmare, Totem" }), "Phosani's Nightmare");
  strictEqual(feedBoss({ label: "Sisterhood Sanctuary", foe: "Phosani's Nightmare, Totem" }), "Phosani's Nightmare");
  strictEqual(bossKey(feedBoss({ label: "Sisterhood Sanctuary", foe: "The Nightmare" })), "nightmare");
  strictEqual(feedBoss({ label: "Poison Waste", foe: "Zulrah" }), "Zulrah");
});

test("a fight's picture goes after its days, unless something still needs it; one from before attaching goes now (12/06/2026)", () => {
  const D = 86_400_000, now = CARD_ATTACHED_FROM + 30 * D;
  const fight = (id: string, extra: object) => ({ id, foe: "Nex", label: "Nex", at: now - 20 * D, ticks: 100, died: false, taken: 0, dealt: 0, size: 1, public: true, up: now - 20 * D, ...extra });
  const old = fight("a".repeat(22), { card: { size: 1, at: now - 8 * D, type: "gif" } });
  const fresh = fight("b".repeat(22), { card: { size: 1, at: now - 2 * D, type: "gif" } });
  const linked = fight("c".repeat(22), { card: { size: 1, at: now - 8 * D, type: "gif", linked: true } });
  const before = fight("d".repeat(22), { card: { size: 1, at: CARD_ATTACHED_FROM - D, type: "gif" } });
  const kept = fight("e".repeat(22), { card: { size: 1, at: now - 8 * D }, kept: true });
  const featured = fight("f".repeat(22), { card: { size: 1, at: now - 8 * D } });
  deepStrictEqual(cardsToDrop([old, fresh, linked, before, kept, featured] as never, now, featured.id).map((f) => f.id), [old.id, before.id]);
});

for (const [name, f] of tests) {
  try { await f(); passed++; console.log("ok  ", name); } catch (e) { console.log("FAIL", name); console.log(e); }
}
console.log(`${passed} of ${tests.length} passed`);
if (passed !== tests.length) process.exit(1);
