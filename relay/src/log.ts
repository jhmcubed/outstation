// The chat's !outside (12/03/2026, Jace: RuneProfile's "!log nex" shows a player's kill count and what they've had from a
// boss, from the log they synced; "how do we do that for Outside?"): one page of a player's collection log as the Outside
// plugin read it (keep.ts's "clog"), with the kill counts the game's chat last said for it (game.ts's "counts"). A player
// types "!outside nex" in the game; every player who sees the line and has the Outside plugin asks the relay for that
// page of the typer's log and writes the answer over the line in their own chat, as RuneProfile's plugin does for !log.
// Not "!log" itself: RuneLite keeps one command a name (ChatCommandManager's map), so a second plugin's !log would take
// RuneProfile's away from everyone who has both, and switching either off would take it from both.
//
//   GET /log/<channel>?page=<words>   {"page", "tab", "items": [[id, how many], ...] (every slot of the page in the log's
//                                      order, 0 for one not had), "kc": [[label, n], ...], "at"}
//   GET /log/<channel>                {"count", "max", "at"}: the whole log's count, for "!outside" alone
//   404 / 403 {"error"}: a line the plugin shows as it is in place of the typed one (no page, no log, no such page,
//   friends only, not proven theirs)
//
// The page is found by its name in the player's own log (its tabs and pages are the game's, as the plugin read them from
// the cache), the words as typed: the whole name, one of the short names players use (ALIASES), then the start of a
// name, then a whole word in one; letter case, "the", apostrophes and the like never matter. Its kill counts are the
// counts kept whose names are the page's (or the page's with more after it: a raid's challenge, hard and expert modes),
// and those the game names otherwise (KC_MORE: the Dagannoth Kings' three, TzTok-Jad for the Fight Caves...); a clue
// tier's page has that tier's clue count. Wilderness bosses' counts are never kept (Counts, game.ts), so their pages
// have none. Imports nothing, so node runs its tests (test/log_test.mts).

/** A name as the matching reads it: lower case, accents and punctuation gone, "the " at the start gone, single spaces. */
export function logNorm(s: string): string {
  return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/æ/g, "ae")
    .replace(/['’.:,()!]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/^the /, "");
}

// short names players type for a page (each side as logNorm leaves it): tried after a page's whole name, and only when
// that page is in the player's log
export const ALIASES: Record<string, string> = {
  cox: "chambers of xeric", "cox cm": "chambers of xeric", cm: "chambers of xeric", xeric: "chambers of xeric", raids: "chambers of xeric",
  tob: "theatre of blood", "tob hm": "theatre of blood", hmt: "theatre of blood", theater: "theatre of blood", "theater of blood": "theatre of blood",
  toa: "tombs of amascut", "toa expert": "tombs of amascut",
  dks: "dagannoth kings", dk: "dagannoth kings", kings: "dagannoth kings", rex: "dagannoth kings", prime: "dagannoth kings", supreme: "dagannoth kings",
  kq: "kalphite queen", kbd: "king black dragon",
  gg: "grotesque guardians", gargs: "grotesque guardians", grotesques: "grotesque guardians", dusk: "grotesque guardians",
  bandos: "general graardor", graardor: "general graardor", sara: "commander zilyana", saradomin: "commander zilyana", zily: "commander zilyana", zilyana: "commander zilyana",
  arma: "kreearra", armadyl: "kreearra", kree: "kreearra", zammy: "kril tsutsaroth", zamorak: "kril tsutsaroth", kril: "kril tsutsaroth",
  corp: "corporeal beast", sire: "abyssal sire", hydra: "alchemical hydra", cerb: "cerberus", kraken: "kraken",
  thermy: "thermonuclear smoke devil", thermo: "thermonuclear smoke devil", "smoke devil": "thermonuclear smoke devil",
  mole: "giant mole", vork: "vorkath", zul: "zulrah", muspah: "phantom muspah",
  jad: "fight caves", caves: "fight caves", "fight cave": "fight caves", "fire cape": "fight caves",
  zuk: "inferno", "infernal cape": "inferno",
  gaunt: "gauntlet", cg: "corrupted gauntlet", cgaunt: "corrupted gauntlet", hunllef: "corrupted gauntlet",
  nm: "nightmare", pnm: "nightmare", phosani: "nightmare", "phosanis nightmare": "nightmare",
  wt: "wintertodt", todt: "wintertodt", tempo: "tempoross", gotr: "guardians of the rift", rifts: "guardians of the rift",
  colo: "fortis colosseum", colosseum: "fortis colosseum", sol: "fortis colosseum", "sol heredit": "fortis colosseum",
  moons: "moons of peril", lunar: "moons of peril", "lunar chest": "moons of peril",
  doom: "doom of mokhaiotl", delve: "doom of mokhaiotl", delves: "doom of mokhaiotl", mokhaiotl: "doom of mokhaiotl",
  huey: "hueycoatl", titans: "royal titans", duke: "duke sucellus", levi: "leviathan", whisp: "whisperer", vard: "vardorvis",
  pets: "all pets", pet: "all pets", barrows: "barrows chests",
  beginner: "beginner treasure trails", easy: "easy treasure trails", medium: "medium treasure trails", hard: "hard treasure trails",
  elite: "elite treasure trails", master: "master treasure trails",
};

// a page's kill counts the game names otherwise (logNorm's): beyond the counts with its own name, or its name and more
export const KC_MORE: Record<string, string[]> = {
  "dagannoth kings": ["dagannoth rex", "dagannoth prime", "dagannoth supreme"],
  "fight caves": ["tztok jad"],
  inferno: ["tzkal zuk"],
  "moons of peril": ["lunar chest"],
  nightmare: ["phosanis nightmare"],
  wintertodt: ["subdued wintertodt"],
  "fortis colosseum": ["sol heredit"],
  "barrows chests": ["barrows"],
  "royal titans": ["royal titan"],
};

/** at most this many kill counts on a line */
export const LOG_KC_MOST = 4;

const CLUE_PAGE = /^(beginner|easy|medium|hard|elite|master) treasure trails$/;

export interface LogPage { name: string; items: number[] }
export interface LogTab { name: string; pages: LogPage[] }

/** The page the words name in these tabs, and its tab's name; null when none does. */
export function findLogPage(tabs: LogTab[], words: string): { tab: string; page: LogPage } | null {
  const w = logNorm(words);
  if (!w) return null;
  const all: { tab: string; page: LogPage; n: string; i: number }[] = [];
  for (const t of tabs || []) for (const p of t.pages || []) all.push({ tab: t.name, page: p, n: logNorm(p.name), i: all.length });
  // (several: the shortest name, the log's first of those)
  const best = (xs: typeof all) => xs.length ? xs.reduce((a, b) => (b.n.length < a.n.length ? b : a)) : null;
  const alias = ALIASES[w];
  const found = all.find((x) => x.n === w) || (alias ? all.find((x) => x.n === alias) : undefined)
    || best(all.filter((x) => x.n.startsWith(w)))
    || best(all.filter((x) => (" " + x.n + " ").includes(" " + w + " ")));
  return found ? { tab: found.tab, page: found.page } : null;
}

/** The kill counts (and a clue tier's count) for a page, each [label, n]: its own name's first, at most LOG_KC_MOST. */
export function logCounts(pageName: string, kills: Record<string, number> | null | undefined, clues: Record<string, number> | null | undefined): [string, number][] {
  const p = logNorm(pageName), more = KC_MORE[p] || [];
  const out: { label: string; n: number; rank: number }[] = [];
  for (const [name, n] of Object.entries(kills || {})) {
    if (!Number.isInteger(n) || n < 1) continue;
    const k = logNorm(name);
    const rank = k === p || k + "s" === p ? 0 : k.startsWith(p + " ") ? 1 : more.includes(k) ? 2 + more.indexOf(k) : -1;
    if (rank >= 0) out.push({ label: name.charAt(0).toUpperCase() + name.slice(1) + " KC", n, rank });
  }
  const c = CLUE_PAGE.exec(p), cn = c && clues ? clues[c[1]] : undefined;
  if (c && Number.isInteger(cn) && (cn as number) > 0) out.push({ label: c[1].charAt(0).toUpperCase() + c[1].slice(1) + " clues", n: cn as number, rank: 0 });
  return out.sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label)).slice(0, LOG_KC_MOST).map((x) => [x.label, x.n]);
}

/** One page's answer from what's kept: {"page", "tab", "items", "kc"}, or {"error"} when the log has no pages to look in
 *  (only the chat's slots, before a read of the whole log) or no page by that name. */
export function logAnswer(clog: unknown, counts: unknown, words: string): Record<string, unknown> {
  const k = clog as { tabs?: LogTab[]; had?: number[][] } | null;
  if (!k || !Array.isArray(k.tabs) || !k.tabs.length) return { error: LOG_NONE };
  const f = findLogPage(k.tabs, words);
  if (!f) return { error: `No collection log page called "${String(words).trim().slice(0, 40)}".` };
  const had = new Map<number, number>();
  for (const p of Array.isArray(k.had) ? k.had : []) if (Array.isArray(p)) had.set(p[0], p[1]);
  const c = (counts || {}) as { kills?: Record<string, number>; clues?: Record<string, number> };
  return {
    page: f.page.name, tab: f.tab,
    items: (f.page.items || []).map((id) => [id, had.get(id) || 0]),
    kc: logCounts(f.page.name, c.kills, c.clues),
  };
}

// the lines shown in place of the typed one when there's nothing to show (said to everyone who sees it, the typer first)
export const LOG_NO_PAGE = "No Outside page for this name. Make one in the Outside plugin's side tab.";
export const LOG_NONE = "No collection log on Outside yet. Open it in the game and press Outside at its top.";
export const LOG_FRIENDS = "This Outside page is friends only.";
export const LOG_UNPROVEN = "This Outside page isn't proven theirs yet.";
