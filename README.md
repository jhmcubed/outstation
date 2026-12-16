# ⊂λ,ｍ⊙ trail camera

A trail camera on your PC, rolling your RuneLite to your outstation, your page on [Outside.wiki](https://outside.wiki) (`outside.wiki/<you>`): a few frames a second of your game, its sound if you want, and a chat with whoever's observing.

(It was called the outstation through v0.2.0. Since then **outstation** only means a player's place on the Array, their page and their light on the globe, and the trail camera is what feeds one. The repository, the download `outstation.exe`, its folders and the `outstation1:` keys keep the old name.)

**Released, and still being built.** The trail camera, its relay and the Outside plugin (on RuneLite's Plugin Hub) are in use; each release is on the Releases page.

**For developers:** this repository holds three parts of one system. `client/` is the trail camera, a Windows desktop app in Rust (about 14,000 lines, 40 unit tests). `relay/` is its backend and outside.wiki's, a Cloudflare Worker in TypeScript with Durable Objects, R2 and D1 (about 14,600 lines and 259 tests, plus a protocol test against `wrangler dev`). `plugin/` is the Outside RuneLite plugin's source in Java (291 JUnit tests); the Plugin Hub builds from a cut of it in [outside-plugin](https://github.com/jhmcubed/outside-plugin). GitHub Actions runs all three on every pull request.

> **The only official download is this repository's [Releases](https://github.com/jhmcubed/outstation/releases) page** (github.com/jhmcubed/outstation). ⊂λ,ｍ⊙ never sends the trail camera any other way: a copy passed round in Discord, a DM, a forum or another website isn't ours, whatever it's called and however it looks. Never run an .exe you don't trust. RuneScape players are a favourite target of programs that pretend to be game tools and steal accounts, so before you run any copy, check its SHA-256 against the release's ([SAFETY.md](SAFETY.md), "Checking it yourself"). If someone offers you a trail camera from anywhere else, don't open it, and tell the listening post (research@ghillie.wiki).

**Not Jagex's, and not RuneLite's.** Created using intellectual property belonging to Jagex Limited under the terms of Jagex's Fan Content Policy. This content is not endorsed by or affiliated with Jagex. It isn't a RuneLite plugin either, and isn't made by or affiliated with RuneLite.

**Is it safe for my account?** It does what streaming software does and nothing more: it never touches RuneLite or the game, and it can't press a key or click for you. [SAFETY.md](SAFETY.md) says it in plain words: what's in the picture, everything that leaves your PC and where it goes, everything that comes back and what none of it can do, what the relay keeps, and how to check every line yourself.

<p>
  <img src="docs/pictures/first.png" width="32%" alt="the first screen: paste a station key, request one, clips only, or report an anomaly">
  <img src="docs/pictures/ready.png" width="32%" alt="attached and dark, the station check ticking RuneLite and the relay, a poll running and the chat">
  <img src="docs/pictures/live.png" width="32%" alt="rolling to one observer, the monitor showing what goes out (RuneLite on its welcome screen)">
</p>
<p>
  <img src="docs/pictures/viewer.png" width="60%" alt="the feed on the player's Outside page: the live picture of the game in the page's main viewer, the one encounters play in, rolling to one observer, with the chat under it">
</p>

The first screen; attached and dark, ready to roll, with a poll going; rolling to one observer (pictured on Windows by `tests/client_screens.py`, 12/05/2026); and the feed as observers see it on the player's Outside page, in the same viewer their recorded encounters play in (a screenshot of sburb's RuneLite sent through a test relay, 12/05/2026).

**Its words.** The window speaks ⊂λ,ｍ⊙'s language. Your **station key** is the code that attaches it to your channel; **rolling** is live and **dark** is off air; **observers** are your viewers, and **on standby** the ones waiting for a seat; **the tape** is the replay buffer (the last seconds, always rolling); **redactions** are masks; **the monitor** is the small live view of what went out; **field reports** are Dink's posts; **the station check** is the ready check; **recovered footage** is the clips on your Outside page, and one **filed for good** stays there past the newest 20 and the 30 days. The keeper **issues** keys, **denies** a request, **re-keys** a channel (a new key; the old one stops working) and **stands one down** (takes it back).

## In plain words

- **The trail camera** runs on your PC beside RuneLite. It reads RuneLite's window the way streaming software does, and sends it to the relay. It never touches the game: nothing a viewer does becomes input to it.
- **The relay** passes your feed on to everyone observing, so your home connection sends one copy however many watch. It runs on Cloudflare.
- **Your channel** is named after your player. Its key is yours alone.
- **What goes out:** RuneLite's game area (nearly always: if the trail camera can't find it, the whole window, side panel too; and, in one rare fallback, the windows over it), your sound only if you turn it on, and the chat. No picture goes out while you're paused (the Pause key) or minimised, and the half second before either is taken back. Dink's posts never go through the trail camera: your level-ups, drops and the like reach your page from Dink directly, through the Outside plugin's Copy my address for Dink, and the relay keeps nothing that names another player.
- **What comes back:** viewers' chat lines, pings, ✼ and votes, shown as text and drawn in the trail camera's own windows. Nothing a viewer sends can press a key, click, open a page or reach RuneLite.
- **Whatever's drawn in the game area is in the picture:** your login screen (an older account's username is typed there in plain sight), the game's chat with other players' names, RuneLite's overlays. Log in before going live, and mask what you'd rather not show (SAFETY.md, "What's in the picture").

## Setting it up

1. **Download** `outstation.exe` from the latest release (Releases, on the right of this page). It's one file, with nothing to install. Put it anywhere, your Desktop or Documents.
2. **Open it.** The first time, Windows may say "Windows protected your PC", because the trail camera isn't signed yet: press **More info**, then **Run anyway**. To check it's the real file first, see [SAFETY.md](SAFETY.md), "Checking it yourself". It asks once whether to put itself in your Start menu.
3. **Attach it to your channel.**
   - Got a station key (from the listening post, a friend's invite, or a card: [ghillie.wiki/outstation](https://ghillie.wiki/outstation), "being issued one"; it starts `outstation1:`, or `portal1:` from before the name changed)? Paste it and press **attach**. If it's on your clipboard when the trail camera opens, it's pasted for you.
   - A friend with a trail camera can make you a key at once (their friends ▸, "invite a friend"): they send you the key with this page's link. Paste it the same way.
   - No key yet? Press **no key yet? request one**, type your player's name and a note so Jace knows who you are, and press **request**. Leave the trail camera open (or open it again later): once he issues your key, it attaches by itself.
   - Once it's attached, the **first-time setup** walks you through the rest a step at a time: the Outside plugin and your station key for it, the clips, pointing Dink at the trail camera, Discord for the clips, the Start menu. Each step can be skipped, and settings ▸ more runs it again.
4. **Check it's ready.** Above the title, the station check ticks what the trail camera needs: RuneLite open, logged in, the relay answering, and Dink heard (only if you use Dink). Hover over any of them to see how to fix it.
5. **Clips by themselves** (if you use [Dink](https://github.com/pajlads/DinkPlugin)): **dink ▸** has the trail camera's address for Dink's Primary Webhook URLs, on a line of its own beside your Discord's and the Outside plugin's; then a pet, a new log slot, a 99 or a big drop saves a clip by itself (the first-time setup does the same). Your field reports go to your page from Dink directly, through the Outside plugin's **Copy my address for Dink**.
6. **Log in, then roll.** Your outstation is at `outside.wiki/<your name>`. **go dark** stops it.

**What you wear and carry, on your page:** the **Outside** plugin for RuneLite, from RuneLite's Plugin Hub ([plugin/README.hub.md](plugin/README.hub.md)), puts your equipment, inventory, looting bag, rune pouch, skills, quests, bank and more on your Outside page each time you press **Update my page** and once an hour while you play. To put it on your outstation's page, paste your station key in the plugin's settings ▸ Advanced: settings ▸ more ▸ **copy my station key** gives it. (The whole plugin, run in RuneLite's developer mode ([plugin/README.md](plugin/README.md)), sends them live instead, and the station check shows "Outside plugin" ticked while it's connected.)

**Only here for the clips?** On the first screen, **clips only ▸** skips the channel and the key altogether. The trail camera keeps a tape of RuneLite (the last 20 seconds or so, in memory, sent nowhere), and when Dink tells of something big (a pet, a new collection log slot, a 99, a big drop) it saves the clip to `Videos\outstation` and sends it to your Discord, to the clips' own webhook. The setup that follows has only what clips need: the clips, Dink, Discord, the Start menu. **a channel too ▸** in the window adds a channel later, keeping all of it. With a channel, **dink ▸**, "and while dark too", keeps the tape rolling between feeds the same way.

## While you roll

- **Press Pause before typing a bank PIN.** Observers see static, and the half second before the press is taken back. The sound, if it's on, and the chat carry on. Every key can be changed in the settings.
- **Log in before you roll,** or switch on "nothing while logged out" (settings ▸ more; it needs RuneLite's "username in title"). An older account types its username on RuneLite's login screen, where viewers would see it.
- **Minimised, nothing goes out.**
- **Nobody watching, almost nothing goes out** (since v0.2.0): with no observer in a seat, the trail camera sends one frame every 10 seconds (so whoever opens your page first sees a recent picture at once) and no sound, and switches to the full stream the moment someone arrives. Your clips are unaffected: every frame is still kept on your PC. It keeps a long, unwatched session from using up the relay's daily allowance.
- **Redactions:** **redact** lets you black out any part of the game (the chat, the world number) on your own PC, before a frame leaves it.
- **The sound:** off (to begin with), the game, or game + desktop. "game + desktop" is everything your PC plays, a Discord call's voices included. Never a microphone.
- **The chat:** right-click a line to take it back, or to ban whoever wrote it (every line of theirs taken back). "observers may chat" switches the chat off. "chat over the game" shows the newest lines over RuneLite on your PC (**move it** places them; settings, "text and size", has their size, with a sample, and how long they stay before fading). "chat in the picture" draws those same lines into what observers see and your clips, where they sit and as big.
- **Clips:** the clip key (Insert) saves the last seconds as a video in `Videos\outstation` (give the tape some seconds in the settings first). With Dink, a pet, a new collection log slot, a 99 or a drop worth a million or more saves one by itself, named for it ("clips by themselves", in **clips ▸** and **dink ▸** alike). Switch on "and put them on my Outside page" there, and those go under "recovered footage" on your page too: a still each, moving under the hand, playing when pressed. The newest 20 stay for 30 days. **clips ▸** at the top of the window is where they all are: the recovered footage on your page, each with its still, to **watch it**, **file it** (up to 3 for good) or **take it down**, and the newest clips on this PC, to **play**, with **open the folder**. And with "and send them to Discord" (on to begin with) and a Discord webhook for the clips (below), each clip goes to your Discord a few seconds after the moment, playing in the channel.
- **Inviting a friend** (friends ▸, "invite a friend"): type their player's name and press **make a key**. The key's made at once, for that name only, and **copy the invite** puts on your clipboard a link to the trail camera's page (ghillie.wiki/outstation, with the key and that it's from you: their commission card there says "through" your channel, and has the download), the only official download named (this repository's Releases), and the key on its own, to send them however you talk. Every outstation has 3 invites to begin with and earns one more for every 10 hours on air. Theirs is "established through" yours, and the drawer lists the outstations established through it. Spell their name as it is in the game: the key is for that name's channel and Outside page.
- **Rolling by itself:** settings ▸ more ▸ **roll by itself whenever RuneLite opens**, and with it **go dark when RuneLite closes** (after 30 s, so an update's restart doesn't end it). If you press go dark while RuneLite's open, the trail camera stays dark until RuneLite next opens.
- **Dink** (dink ▸, 11/17/2026): Dink tells the trail camera when something big happens, so a clip saves itself: add the address dink ▸ shows to Dink's Primary Webhook URLs, beside your Discord's and the Outside plugin's. Your field reports go to your page from Dink directly (the Outside plugin's **Copy my address for Dink**), and Dink keeps posting to your Discord as you have it: the trail camera passes nothing of Dink's on. For the clips in Discord, give dink ▸ a Discord webhook address of your own ("and send them to Discord").
- **Your own emotes** (settings ▸ emotes, 11/14/2026): drop a PNG, JPG or GIF on the window, give it a name, and **send it up**. On your Outside page an observer types `:name:` in your feed's chat (or picks it from the emote menu on the chat bar) and everyone sees the picture; never in the aether. Up to 30, each 256 KB at most, 4 MB in all; **take it away** takes one down.
- **The aether:** the tab beside "feed chat": one room for every outstation and everyone on Outside, the Array's own chat. Your lines go under your channel's name, lit as an outstation's. A line can be several rows (Shift+Enter) and keeps its shape, so ASCII art works. Nothing there reaches your feed's chat, or comes from it.
- **Your year:** kept by the Outside plugin ("Record my year"), not the trail camera (since 11/17/2026). What the trail camera recorded before stays in `%APPDATA%\outstation\record` until you delete it.
- **Your friends list** (**friends ▸**), as the game's own: **add friend**, type their name, and see whether their outstation is rolling (lime), dark (pink) or not there (grey, or friends-only). Click a name for their Outside page; right-click to delete, or "message" to write to their outstation. Hover over a rolling one for a small live view of it. The chat says "Moss Fern's outstation is rolling." when one starts, and so does a Windows notification if the trail camera's in your Start menu.

## If something goes wrong

- **"RuneLite" isn't ticked:** RuneLite has to be open and not minimised, and its window's title has to start with "RuneLite" (settings ▸ more).
- **"logged in" isn't ticked:** log in, or turn on RuneLite's "username in title". It's only needed for "nothing while logged out" (settings ▸ more).
- **The picture is black:** in settings ▸ more, try another "taken by".
- **Something over RuneLite shows in the monitor:** the trail camera fell back to taking that part of the screen. Try another "taken by" in settings ▸ more.
- **A key does nothing in RuneLite:** the trail camera holds its four keys (Pause, Scroll Lock, Insert, End) while it's open. Give it others in the settings' hotkeys.
- **Dink isn't heard:** the address from **dink ▸** has to be on a line of its own in Dink's Primary Webhook URLs, in the RuneLite profile you're playing on.
- **"too old for the relay":** download the newest release and open that one.
- **It crashed:** it says so, and says so again the next time it opens. Report it as an anomaly (below).
- **The window stops answering for a moment** ("not responding"): the station log notes where it was held up and for how long ("the window's been held up…"). Report it as an anomaly: the log goes with it.

## Anomalies and requisitions

Something wrong with the trail camera is an **anomaly**; something you'd like it to do is a **requisition**. The pink **report an anomaly** and the **file a requisition** beside it, at the foot of the window (and in settings ▸ more; an anomaly on the first screen too) open the same drawer, with three ways to send it:
1. **To the listening post,** from the trail camera itself: your words, this version and, for an anomaly, the station log, with its keys, codes and webhook addresses taken out first. It reaches Jace's own outstation. Nothing is sent until you press **send to the listening post**.
2. **On GitHub:** **open the form** opens this repository's "Something went wrong" or "A requisition" form in your browser; for an anomaly, the station log is put on the clipboard to paste in. It needs a GitHub account.
3. **By email,** to the listening post: **research@ghillie.wiki**. For an anomaly, **copy the station log** and paste it in.

## Which Windows

Windows 10 or 11, 64-bit. It uses Windows Graphics Capture, as OBS does, and falls back to an older way on a PC without it. Windows only, for now.

## Uninstalling

Close it (from the ✼ by the clock, if it's in the tray), then delete:
- `outstation.exe`, wherever you put it
- `%APPDATA%\outstation`: its settings, its log, its icon, the crash notes, and from an older trail camera your year's record (`record\`) and Dink export (`dink-before.json`) (the settings hold your channel's key and your clips' Discord webhook address: don't send that folder to anyone)
- `Videos\outstation`, if you saved clips
- (a copy from before 11/06/2026, when it was called outside-portal: its settings folder moves to the new name the first time the new one opens, and its clips folder the first time it saves a clip)
- the Start menu's shortcut, if you added one (settings ▸ more takes it out)

Your page stays yours until you take it down: the Outside plugin's **Take my page down** (in its side tab) takes it and everything on the relay with it, your year's copy included; or ask Jace.

## For developers

### The parts

- `client/`: the trail camera, `outstation.exe` (Rust): the capture, the sound, the chat window with its drawers, Dink, the tray. `client/PARITY.md` lists everything ghillie's Python portal did and what the client does for each.
  - Building it on Windows: Rust, with cmake and ninja on the PATH for libopus. GitHub's machines build the releases with MSVC; Jace's PC uses the gnullvm toolchain (`rust-toolchain.toml`). Then `cargo build --release`.
  - `outstation.exe --once frame.png` writes one frame; `--bench 30` times a frame stage by stage.
  - The keeper's own build, the field station: `cargo build --release --features station` (ghillie's `tools/launcher/build_station.py`). The same trail camera, with the keeper's tools in its tray (what ghillie's `launcher.json` starts, modes, links) and friends' station keys issued from a drawer (`client/src/station.rs`, `keeper.rs`). A release is never built with it.

- `relay/`: the relay on Cloudflare: a Worker, with a Durable Object for each channel (TypeScript). Its README says how to run it and deploy it.
- The Python relay (`relay-py/`), the same relay for running on your own PC, was retired 11/17/2026 (Jace: "i would rather just use the client everybody else is using"): the Worker's the only relay. It's in git history before that day.
- `docs/protocol.md`: what the client, the relay and the page say to each other. `docs/record.md`: your year's design and format (the record, its encryption, sync, the public summary), kept by the Outside plugin since v0.2.0.
- `tests/fixtures/record/`: your year's known-key vectors (`vectors.json`, made with WebCrypto by `make_vectors.mjs`), which the relay's tests, the Outside plugin's and the page check against.
- `tests/protocol_test.py`: the protocol tested from outside, against the Worker under `wrangler dev`. `tests/lists_match.py`: the plugin's closed lists (bosses, raids, minigames, landing sites) against the relay's.
- `tests/fixtures/almanac/`: what the almanac's sources answer (made up, in their formats: an RSS feed, a world list built by `make_slr.py`, the Wiki's `/24h` and `/mapping`; and Jagex's real feed and world list of 11/09/2026, cut down by `trim_real.py`), and `expected.json`, what the relay makes of them.
- `tests/fanout_bench.py`, `tests/fanout_local.py`: how one channel holds up with many viewers and some stalled ones.
- `tests/client_live.py`: the client end to end against the Worker under `wrangler dev`, with RuneLite open. `tests/client_screens.py` takes pictures of its screens.
- `tests/safety_check.py`: what the built program can call in Windows, read from the file itself (SAFETY.md).

### Tests

The protocol, against the Worker under `wrangler dev` (after `npm install` in `relay/`):

```bash
py tests/protocol_test.py
```

The Worker's own tests: the almanac (`GET /almanac`, 11/09/2026: Jagex's news, the world list and the Wiki's prices for Outside.wiki's globe; the parsing and a day of its schedule, against `tests/fixtures/almanac`, nothing asked of the real hosts), the open list, the lookups, the keep, and what a snapshot adds to the Array:

```bash
cd relay && npm test
```

The plugin's lists against the relay's:

```bash
py tests/lists_match.py
```

(the plugin's closed lists against the relay's)

## Licence

MIT (`LICENSE`). The two RuneScape fonts in `client/assets/fonts` are WolfieMario's, under their own Creative Commons BY-NC-SA licence (`client/assets/fonts/README.md`).
