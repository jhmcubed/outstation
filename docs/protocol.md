# ⊂λ,ｍ⊙ outstation's protocol

(Names, since 12/04/2026: an **outstation** is a player's place on the Array, their channel, page and light on the globe; the program on their PC, called the outstation through v0.2.0, is **the trail camera**, and live is **rolling**. The protocol's own names keep the old words: `outstation1:` keys, the `transmit` socket, `from: "outstation"`. Below, where the program is meant, read the trail camera.)

The relay speaks it: the Cloudflare Worker (`relay/`). `tests/protocol_test.py` tests it from outside, as a client sees it.

The self-hosted Python relay (`relay-py/relay.py`) spoke it too until it was retired, 11/17/2026 (Jace: "i would rather
just use the client everybody else is using"; it's in git history before that day). Where this page still says "both
relays", "either relay" or names relay.py, relay-py or a Python name beside the Worker's, that's how it stood then: only
the Worker's half is true now.

## The sockets

| | address | who |
|---|---|---|
| transmit | `/transmit/<channel>?key=<key>` (`&code=<watch code>` from an outstation before 11/17/2026: a non-empty one sets the page's; an empty one is ignored, since the plugin owns it, `PUT /code`) | the capture |
| sound | `/sound/<channel>?key=<key>` | the sound |
| desk | `/desk/<channel>?key=<key>&name=<your name in the chat>` | the chat window (several may be open) |
| watch | `/watch/<channel>?code=<watch code>` | a viewer (Outside) |
| look | `/watch/<channel>?look=1&code=<watch code>` | a looker: the listening post's receiver, the outstations page's tiles, the client's monitor and a friend's peek (below, "Lookers") |
| game | `/game/<channel>?key=<key>&v=<the plugin's version>` | the Outside plugin: the player's game state (below, "The game") |
| aether | `/aether?name=<name>&device=<random id>`, or `/aether?channel=<channel>&key=<key>&v=<version>` | a visitor, or an outstation: the one room for everyone (below, "The aether") |

`ws://` on this PC, `wss://` on Cloudflare. A channel is 1 to 64 characters: letters, digits and `_ . ~ -`.

The client adds `&v=<its version>` to every address it opens (below, "The client's version").

Closing codes:
- 4000: replaced by a newer transmitter, sound or game.
- 4001: a key under 8 characters.
- 4003: the wrong key, the wrong watch code, the watch code changed, a channel nobody handed out (Cloudflare), or the channel given a new key or taken back.
- 4026: this client is older than the relay allows; the reason says which version is needed ("… 0.2.0 or newer is needed"). Trying again won't help: the client stops and says where to get a newer one.
- 4029: too many wrong keys from one address in a minute (Cloudflare).
- 4002: a name or device id the aether can't take (below, "The aether"). The same again won't help.
- 4009: a visitor's name in the aether that's an outstation's.
- 4033: banned from the aether.
- 1013: the relay couldn't check an aether socket's key or name just then (Cloudflare): try again.

## The client's version

The client says its version (`client/Cargo.toml`'s, which a release's tag must match) as `v=` on its transmit, desk and sound sockets, its aether socket, and on its monitor's and a friend's peek's watch sockets.
- A relay started with a minimum (`MIN_CLIENT` in the Worker's `wrangler.jsonc`; relay-py, retired 11/17/2026, had `--min-client`) turns a transmit, desk or sound socket, or an outstation's aether socket, from an older client away with 4026, before its key is looked at. That doesn't count as a wrong key.
- Versions are compared by number (`0.10.0` is newer than `0.9.0`), and a pre-release's suffix is left out (`0.5.0-rc.1` counts as `0.5.0`).
- A socket that says no version is let in: ghillie's Python portal predates it.
- Viewers never need one.
- The game socket's `v=` is the Outside plugin's own version (below, "The game"): the minimum never applies to it.
- No minimum (the default) lets every version in. Raise it only when the protocol changes in a way older clients can't follow, and after the keeper's list (`GET /admin/channels`, `client`) shows who'd be turned away.

## The transmitter

- **Binary:** a frame, a 4-byte big-endian number (the moment it was taken, in ms, wrapping), then a JPEG.
- **A small frame:** the same 4 bytes, then `TH`, then a small JPEG (192 px wide), about once a second. Lookers only: never sent to a viewer, never kept as the last frame. While small frames are coming (one in the last 3 s), lookers get them instead of the full ones.
- **Text:** the game data, passed to viewers untouched. The last line is kept for whoever joins next.
  - `{"state": "open" | "static" | "shut"}`: the picture's gate. `static` is the static key: viewers see static, and the sound still passes. Sound passes only while it's `open` or `static`.
  - `{"report": {"type", "text", "at"}}`: a field report (from Dink), as ghillie's Python portal sends them. The outstation client posts to the Dink route instead (below, "Dink"). The last 8 are kept for late joiners.
- **It hears:** the status line (below).

The page's watch code is the Outside plugin's (PUT /code, below, "A page's own key"); a transmitter's empty code leaves it as it is, and an older outstation's own code still sets it. As a transmitter connects, viewers whose code doesn't match the page's are let go (11/17/2026: against the page's code, not the transmitter's, which a v0.2.0 outstation never sends).

### Who's watching (11/10/2026)

Every message a transmitter sends counts against the relay's Durable Object requests (Cloudflare counts incoming socket
messages 20 to 1, outgoing ones not at all), watched or not: on 11/10/2026 a long unwatched test stream used up the free
plan's 100,000 for the day. So the status line it hears carries `viewers` (seated) and `lookers` (lookers asking for
frames; both relays, since 11/10/2026), and the client (transmit.rs, sound.rs) acts on them:
- no viewer seated: one full frame every 10 s (`IDLE_FRAME_EVERY`), so the relay's last frame stays recent for whoever
  comes first, and no sound; the full stream again the moment a status line says one's seated (the frames held back
  half a second go at once);
- no looker asking: no small frames; a relay that doesn't say `lookers` gets them as before;
- every frame and sound packet is still taken and kept for the client's clips, watched or not.
An unwatched stream at the default 8 frames a second with the game's sound goes from about 19 messages a second (8
frames, 1 small, 10 of sound) to about 0.3 (a frame every 10 s, the `state` line every 5 s): about 3,400 requests an hour
to about 55 (the Outside plugin's own socket, and HTTP reads like GET /channels, aside).


**They hear:**
- the status line: `{"relay": {"channel", "live", "viewers", "max", "waiting", "open", "static", "set", "pings", "chat", "title", "game", "talk", "lookers"}}` (`talk`, 11/16/2026: a desk that said `&talk=1` is open, the Outside plugin's "The page's chat in my game": the page shows its chat while the channel's dark; below, "The desk") (`lookers`: lookers asking for frames, for the transmitter: "Who's watching", above). `static`: the static key is down. `pings` and `chat`: whether viewers may ping and chat. `set` says whether the channel has been handed out (on the Python relay: claimed by a transmitter). `title` is the broadcast's title, from the desk (`""` for none). `game`: whether the Outside plugin is connected now (below, "The game"). In line for a seat it also has `"seat": false` and `"place": n`; with a seat, `"you": n`, their number in the chat.
- frames and data, as the transmitter sent them. On arriving they get the last data line, the last frame (only while live), the reports, the summary, the game state, the chat so far, the poll, the drop guess and the sound's line.
- `{"game": {...}}`: the player's game state, from the Outside plugin (below, "The game"), once seated.
- `{"report": {"type", "text", "at", "data"}}`: a field report (from Dink; below, "Dink").
- `{"summary": {...} | null, "sessions": [...]}`: this session's summary, and on arriving the sessions before it (below, "The session's summary").
- `{"chat": {"id", "name", "text", "host", "who", "queued", "at"}}`, `{"unsay": id}`
- `{"poll": {"id", "question", "options", "counts", "open", "left"}}`, `{"poll_gone": id}`
- `{"guess": {"id", "boss", "what", "open", "kc", "count", "result": {"kc", "item", "winners", "off"} | null}}`, `{"guess_gone": id}`: a drop guess (below, "Drop guesses").
- `{"ping": {"x", "y", "name", "who", "at"}}`
- `{"signal": {"name", "who"}}`: someone pressed the ✼.
- `{"clip": Clip}`, `{"clip_gone": id}`, `{"clip_kept": {"id", "kept"}}` (below, "Clips").
- `{"sound": {"mode", "buses"}}`, and the sound's binary messages (below)

**They may send** (anything else is thrown away; nothing over 2 KB is read):
- `{"hello": {"name", "device"}}`: their name in the chat, and a random id their device keeps (8–64 characters). Nobody may use the channel's or a desk's name.
- `{"say": text}`: at most 20 lines in 10 s, 300 characters each.
- `{"vote": {"poll": id, "pick": i}}`: one vote a device, which they can change while the poll is open.
- `{"ping": {"x", "y"}}`: a spot on the frame, 0–1 each. One every half second, and only with a seat.
- `{"signal": true}`: the ✼ button, as often as a hand can press (one every 80 ms at most).
- `{"guess": {"id", "kc"}}`: a kill count still to come, for the drop guess going on, while it's open. One a device, which they can change.
- `{"got": bytes}` (Cloudflare): every binary byte received so far: the first at once, then every 3 s or once 2 MB more has come, never more than once a second (about once a second until 11/07/2026; each is a request the relay counts). The desk's `acked` is the rate over about the last 5 s. Past 4 MB sent and not yet acknowledged, a viewer gets no more frames or sound until it catches up. A viewer that never says it gets the first 4 MB and then text only. The Python relay ignores it: it reads its own send buffer.

**The waiting line:** past the cap, a viewer waits in line, with status lines and the chat but no frames. The first in line takes the first seat that frees.

## The desk

**The Outside plugin's desk** (11/16/2026): `/desk/<channel>?key=<key>&name=<the player's name>&talk=1`, opened by the
plugin while its "The page's chat in my game" is on and its game socket is open. It's a desk like any other (it hears
the chat, says lines as the host, turns visitors' lines off and on with `chat_on`); the plugin shows visitors' lines in
the game's chat box and sends what the player types after `::o` or `/o`. While one is open, every status line says
`"talk": true`, and the page shows its chat with nothing transmitting; it going, `false`. A desk without `talk=1` (the
outstation's chat window) never sets it.

**It hears:** the status line, the chat so far and all of it after, the poll, the drop guess, pings, ✼ signals, the reports and the summary, the game state (below, "The game"), who's banned (`{"banned": [{"who", "name"}]}`), messages from other outstations (below, "Messages between outstations"), who's watching (`{"viewers": [{"who", "name", "waiting"}]}` whenever it changes: names as given, never a device), `{"upload": {"bps", "viewers", "acked"}}` (`acked`: what viewers say they've had, on Cloudflare) each second while live, and on Cloudflare the keeper's `{"notice"}` ("A notice from the keeper", below); and, since 11/10/2026, the player's own `{"mine"}` lines, which no other socket ever gets (below, "Your year"). The upload is what the relay sends viewers: on the Python relay it's the PC's own upload; on Cloudflare, Cloudflare's.

**It sends:**
- `{"say": text}`: as the host (`"host": true`), under its `name`.
- `{"hide": id}`: takes a line back off everyone's page, late joiners included.
- `{"block": who}` / `{"unblock": who}`: that viewer's number and device. Their lines and pings stop going anywhere.
- `{"ban": who}` / `{"unban": who}`: blocked, and every line of theirs taken back off everyone's page; the desk's list of bans (`{"banned"}`) says who.
- `{"poll": {"question", "options": [2–6], "seconds": 10–900}}` and `{"poll_close": true}`. A closed poll's result stays 90 s, then `{"poll_gone"}`.
- `{"chat_on": bool}`: off, viewers' lines go nowhere (the host's still go out); the status line's `chat` says so.
- `{"pings": bool}`: off, viewers' pings go nowhere; the status line's `pings` says so.
- `{"guess_open": {"boss", "what"}}`, `{"guess_close": true}`, `{"guess_drop": true, "item"}`, `{"guess_off": true}`, `{"guess_min_value": gp}`: a drop guess (below, "Drop guesses").
- `{"dm": {"to", "text"}}`: a message to another outstation (below, "Messages between outstations").
- `{"title": text}`: the broadcast's title, in every status line from then on (and in `GET /channels`): one line, at most 100 characters, `""` for none. The client sends it on connecting and whenever it changes; the Worker keeps it through a sleep.
- `{"cap": n}`: the channel's own cap on viewers (0 means none). On the Python relay it takes the place of `--max-viewers` for that channel. On Cloudflare the Worker's `MAX_VIEWERS` is a ceiling over it.

## Lookers

A looker (`/watch/<channel>?look=1`) has no seat and isn't counted as watching: the listening post's receiver, the outstations page's tiles, the client's monitor and a friend's peek in its friends list. It needs the watch code, as a viewer does.
- It hears the status lines, the summary, the clips' lines and the game state (below, "The game").
- It gets frames only while it asks, `{"look": {"frames": true}}` (`false` to stop), at most one every half second. While the transmitter is sending small frames (one in the last 3 s), a looker gets those instead of the full ones.
- It never says `{"got"}`, so the Worker takes it to read 128 KB a second (since 11/07/2026: before, a looker's frames stopped for good after its first 4 MB).
- Anything else it sends is thrown away.

## The open outstations

`GET /channels` (both relays; anyone may read it): `{"channels": [{"channel", "live", "open", "static", "viewers", "title", "doing", "by", "game", "where", "activity", "presence", "name"}], "pending": [{"by", "n"}]}`, live ones first. `name` (11/16/2026): the player's name as the game shows it ("Oran Berries" for `oranberries`), the last the Outside plugin said, a no-break space as a space, only when it comes down to the channel and is a name the game allows; else `null`, and pages show the channel. Only channels handed out and with no watch code are on it, less the invites not taken up yet (below). `doing` is `{"boss", "kc"}` while live with a kill count in this session's summary, else `null`. `by` is the channel whose invite it came from, or `null` (below, "Invites"). `game`: whether the Outside plugin is heard from: its socket connected, or a post from the Hub's plugin within the last 70 minutes (`PRESENCE_FRESH_SECONDS`) and not logged out since (below, "The game"). `where` (11/08/2026, following): the square of the map the Outside plugin last said the player was in, `{"x", "y"}`, only while the channel's live or the plugin's heard from (11/15/2026) and only if it came within the last 240 seconds, else `null` (below, "The game"); with the plugin's "and my world" on it's `{"x", "y", "world"}`. `activity` (11/08/2026): what the player was doing two minutes before, `{"kind": "skilling", "skill"}`, `{"kind": "boss", "boss"}`, `{"kind": "raid", "raid"}`, `{"kind": "minigame", "minigame"}`, `{"kind": "fighting"}` or `{"kind": "idle"}`, the same way as `where` (live or the plugin heard from, within 240 seconds), else `null` (below, "What they're doing"). This list is the only place either is ever shown (the player's own desk also gets their own, as `{"mine"}`, for their record: below, "Your year"); the shooting stars the plugins find have a list of their own (below, "Shooting stars"). The outstations page on ghillie.wiki (`portals.html`) and the client's friends list read it. What's happening across them, as it happens: below, "The Array's events". Its answer may be up to 10 seconds old (12/02/2026): the Worker holds the Directory's public reads a few seconds (`/channels` 10, `/array/events` 5, `/array/fights` and `/stars` 30, `/almanac` 60; `relay/src/held.ts`, `relay/README.md`).

How each relay keeps it (11/10/2026). The Python relay builds it from its channels, in its own memory, at each read. The Worker's Directory keeps each channel's row as the channel last told it (a channel tells it whenever its row changes: on air or off, the picture, viewers, title, what it's doing, the plugin, `where`, `activity`), in its storage (`relay/src/listed.ts`), so a read after the Directory's slept (about 10 seconds after its last request) is answered without asking every channel handed out. What's stored of a row is everything above but `where` and `activity` (and when each came), which are only ever held in memory beside it: after the Directory sleeps they're gone until the channel tells it again, or until the first read after the wake asks the channel, which it does once a wake for each row that says the plugin's connected, live or not (the only rows that can have either). Besides that, it asks a channel only when its row is missing (never told, or a new key), or older than 5 minutes for a row that says live or the plugin connected, 30 for any other (`LISTING_CHECK_SECONDS` shortens the 5, and the 30 with it, for tests): in case a telling was lost, or a channel's sockets closed without it telling (a deploy). So a channel that went dark without telling shows live for 5 minutes and one read at most (at once, the next read, when the plugin was connected), and one that came on air without telling shows dark for 30 minutes at most. A channel taken back, or given a new key, has its row taken out at once. The readers see the same answer from either relay.

Rows had a `home` from 11/08/2026 to 11/10/2026 (below, "Settling", gone). A row the Worker's Directory stored then may still hold one: it's left out as the list is read (`keptRow`), so no answer has it, and it's gone from storage at the list's next write.

`pending` (11/08/2026, for outside.wiki's globe: a key beside an inviter for each invite still waiting) counts the invites not taken up yet: one entry per inviter with any, `n` how many, sorted by `by`; `[]` for none. Readers from before it ignore it.
- An invite is taken up the first time its key is used rightly, for anything: a socket (transmitting, the desk, the sound, the game, the aether), Dink, clips or invites. A wrong key takes nothing up. Till then the channel isn't in `channels`, only counted under its inviter.
- Never the invited channel's name: the inviter typed it, and the friend hasn't agreed to anything.
- Only under an inviter that's in `channels` itself: an inviter with a watch code (or, on Cloudflare, one taken back) has its invites counted nowhere, so nothing's said of a hidden outstation.
- Only an invite's channel is ever pending. The keeper's own (`by` `null`) are listed from the moment they're handed out, as before, and a new key from the keeper leaves a channel as it was. On Cloudflare, channels invited before 11/08/2026 count as taken up.

## The session's summary

The relay keeps one summary a session, so every viewer's readings are the same and the page can show a recap once it's over: `{"summary": {"since", "ended", "boss", "kc": {boss: {"name", "first", "last", "pb"}}, "loot", "best": {"name", "value", "id"}, "levels": {skill: level}, "total", "log": {"item", "id", "done", "total"}, "pets": [...]}}`, each part there only once something's told of it; `pets` is the last 5. It's kept with the channel, so it outlives a sleep (`relay/src/summary.ts`).

- **A session** (12/04/2026) runs from the Outside plugin's login to its logout: its first game message (one without `"off"`) begins it, and `{"off": true}`, by post or over the game socket, or the last game socket closing, ends it (`ended`). A login less than 15 minutes after the logout (a world hop, a disconnect) carries it on. One still open that the plugin's said nothing in for 70 minutes ended when it was last heard (the game closed without a logout).
- **Its kills and levels** are the plugin's own: `counts.kills` and `skills` against those at the login (`first` a boss's count at the login, `last` its count now; a boss first counted in the session counts from one less), and `total` the real levels' sum. The field reports fold in too (loot, the collection log, pets, and kills and levels where the plugin's said nothing), never lowering `first`.
- **A channel the plugin's never been heard on** has its sessions from its streams instead: going live begins one, unless the last stream ended less than 15 minutes ago, and going off air ends it. Where the plugin's been heard, streams leave the session alone.
- **The sessions before** (12/04/2026, Jace: "maybe it shouldnt be cleared out permanently everytime they log out"): an ended session with something in it is kept when a new one begins, the newest first, the last 30, as summaries with the same parts. They come as `"sessions"` beside `"summary"` on arriving and whenever one's added; a `{"summary"}` line without it leaves them as they were. The channel's delete takes them with it.

## Drop guesses

The desk opens a round on a boss (`guess_open`); viewers guess the kill count the drop will come at; the relay decides it from Dink's reports.
- The relay keeps each boss's last kill count from Dink's `KILL_COUNT` reports. A guess must be a count still to come (above the boss's count now).
- `guess_close` stops new guesses; the round still waits for the drop.
- A `LOOT` report from that boss worth `guess_min_value` or more (1,000,000 to begin with) decides it, at the boss's count then. `guess_drop` decides it by hand, with the item's name.
- Decided, the result says who guessed closest and how far off, and the relay says so in the chat as `✼`. It stays two minutes. `guess_off` calls a round off.

## The sound

Binary messages:
- 4 bytes: when the sound was taken (ms, the frames' clock)
- `AU`
- the bus: 1 the game, 2 everything else
- how many Opus packets follow
- each packet: a 2-byte length, then the packet

Text: `{"sound": {"mode": "off" | "game" | "all", "buses": [...]}}`.

The relay holds sound half a second (as the capture holds frames back). It lets sound through only while the picture is live and open. When the sound's socket goes, viewers hear `{"sound": {"mode": "off", "buses": []}}`.

## Dink

`POST /dink/<channel>?key=<key>`, as Dink posts to a Discord webhook: multipart with `payload_json`, or plain JSON. Since 11/16/2026 the Outside plugin's "Copy my address for Dink" gives a Hub player this address (no `&from=`) to paste into Dink's Primary Webhook URLs; their reports reach the page and the Array while the plugin's heard from (its posts) or the channel's live. Whoever posts, nothing from the Wilderness or PvP passes (`dinkSafe`, relay-py's `dink_safe`): a post whose `regionId`, or a death's `location.regionId`, is the Wilderness's (x 2944-3391, y 3520-3967, and below it y 9920-10367), a Wilderness boss's kill or loot (Artio, Callisto, Calvar'ion, the Chaos Elemental and Fanatic, the Crazy archaeologist, Scorpia, Spindel, Venenatis, Vet'ion, the King Black Dragon, revenants), a player kill, a PvP death, or loot from a player. Dink's `world`, `regionId`, `discordUser`, clan names and screenshot are never kept.
- Only Dink's own kinds pass (`REPORTS` in `relay/src/text.ts` and `relay-py/relay.py`).
- Screenshots are dropped.
- A death in PvP, a player kill, loot from a player and anything from the Wilderness are dropped (since 11/16/2026; above).
- Nothing that names another player gets through: trades, chat, player kills.

Each report reaches viewers as `{"report": {"type", "text", "at", "data"}}`: `text` its line (at most 200 characters, Discord's markdown taken out), `data` the numbers the page's readings use (`relay/src/text.ts`'s `reportData`, relay-py's `report_data`: the boss and its count, the levels, the loot's items and value, the collection log's count).

Dink posts to this route itself: the player's Dink, given the page's address by the Outside plugin's Copy my address for Dink; the whole plugin's own reports come here too, with `&from=plugin` (kept while the outstation transmits, since 11/17/2026). The outstation takes Dink's posts on its own PC (`127.0.0.1`) only to save clips, and since v0.2.0 (the Dink trim) passes nothing on. An outstation from before it posted trimmed copies here (`client/src/dink.rs`'s `for_relay` then), with an `at` of its own and no `regionId`, so the Wilderness can't be told from them: the relay drops those (11/17/2026).

## Handing out channels (Cloudflare)

`Authorization: Bearer <ADMIN_TOKEN>`:
- `POST /admin/channels/<channel>`: a new key, `{"channel", "key", "code"}`. Any old key stops working, and whatever was connected with it is cut off. Its game state is forgotten (below, "The game").
- `DELETE /admin/channels/<channel>`: taken back. Its key is refused, and its transmitter, sound, desks and game socket are cut off, and its game state forgotten. Viewers stay, off air.
- `GET /admin/channels`: the list, each with `channel`, `since`, `by` (the channel whose invite it came from, `null` for the keeper's own; below, "Invites"), `live`, `viewers`, `title`, `client` (the version the last transmitter said, `""` for none), `live_s` (seconds on air since the 1st of this month, UTC, the stretch going on now included: what Cloudflare's bill follows).

The attach code (the station key, in the client's words) is `outstation1:` followed by base64url JSON `{"relay": "wss://…", "channel", "key"}`. A friend pastes it into the client, and that's all their set-up. Keys made before 11/06/2026 start `portal1:`, with the same inside; the client still reads them.

Only the key's SHA-256 is kept.

## Asking for a station key (Cloudflare)

So a friend needn't email the keeper for a code: their client asks, the keeper answers from his list, and the client collects the answer itself. Since 11/11/2026 a page may ask and collect the same way (outside.wiki's "Open your own", on the globe): the answers carry `Access-Control-Allow-Origin: *`, an `OPTIONS` is answered for `DELETE`'s preflight, and the body is read as JSON whatever its `Content-Type`, so a page sends it as plain text and needs no preflight. The same limits hold.

A friend's client:
- `POST /requests/<channel>` with `{"player", "note", "pickup"}` asks for a channel.
  - `channel` is the player's name as the page has it: 1 to 12 long, lower case letters and numbers, each run of the game's spaces, hyphens and underscores one `_` (never two together, nor at either end), since 11/16/2026: "Oran Berries" is `oran_berries`, and `oranberries` is another player. A channel made before then has the spaces taken out (`oranberries` for Oran Berries) and stays its player's (the relays' `nameFits`) till the plugin moves it (its `movePage`).
  - `player` is the name as they typed it, and `note` how the keeper knows them (one line, 200 characters at most).
  - `pickup` is a secret of the client's own, 32 to 128 characters. Only its SHA-256 is kept.
  - Answers: 201 `{"state": "waiting", "given"}`, where `given` says the channel is already handed out (a new code would cut off whoever has it).
  - Refused: 409 when someone else is already waiting for that name, 429 past 3 requests an hour from one address, 503 past 50 waiting in all.
  - Asking again with the same pickup only changes the note.
- `GET /requests/<channel>?pickup=<secret>` answers `{"state": "waiting"}`, `{"state": "given", "code"}` or `{"state": "turned down"}`, or 404 `{"state": "none"}` (no request, or the wrong pickup). An answer is given once: collected, the request is gone, and the attach code with it.
- `DELETE /requests/<channel>?pickup=<secret>`: the asker takes it back.

The keeper (`Authorization: Bearer <ADMIN_TOKEN>`):
- `GET /admin/requests`: those waiting, oldest first, each `{"channel", "player", "note", "at", "given"}`.
- `POST /admin/requests/<channel>`: handed out, as `POST /admin/channels/<channel>` (the same answer); the code then waits for the asker's client. 404 if nobody is waiting for it.
- `DELETE /admin/requests/<channel>`: turned down.

A request nobody answers goes after 14 days, and an answer nobody collects after 7.

## The app, told to the plugin (11/16/2026; unused since 11/17/2026)

The relay tells the plugin's game socket whether the outstation's app is attached: `{"app": true | false}`, once as the
socket opens and again whenever a desk that isn't the plugin's own chat (`&talk=1`) comes or goes. The plugin sent the
exact path (`{"here"}`, below) only while it was true; since 11/17/2026 (the plugin owns the year) it keeps the path on
the player's PC and never sends it, so nothing reads this any more. It's still sent, for now.

## A page's own key: friends only, and taking it down (11/16/2026)

The permissions review: a player with only the plugin has no outstation to set a watch code, and only the keeper could
take a page down. Both relays:

    PUT    /code/<channel>?key=<key>   {"code": "" | 4 to 64 of A-Z a-z 0-9 - _}
                  200 {"code": true | false}: the watch code ("" for anyone); viewers and lookers whose code no longer
                  matches are let go (4003), and the page leaves (or comes back to) GET /channels and the feed.
                  400 a bad code; 403 the wrong key; 404 nobody's channel; 405 neither PUT nor GET
    GET    /code/<channel>?key=<key>   (11/17/2026)
                  200 {"code": "<the watch code>"} ("" for anyone): the owner reads it; the outstation does, once a
                  minute while attached, for its monitor, clips and emotes. 403 the wrong key; 404 nobody's channel
    DELETE /channels/<channel>?key=<key>
                  204: everything the channel holds goes (its key, game, keep, clips, emotes, chat, reports, summary,
                  time on air, proof, its record and public year, its Directory row), every socket on it is closed
                  (4003), and the name is free to claim again. 403 the wrong key; 404 nobody's channel

- **The plugin owns the code** (11/17/2026, Jace: "the who-sees-it fix"). An outstation no longer keeps one: it reads the
  page's with GET and transmits with none, and a transmitter's empty code leaves the page's as it is (one from an older
  outstation that has a code of its own still sets it, never opening a page). The plugin still reads which is true now
  (GET /game/<channel> without a code: 403 means friends only) rather than trusting what it set.
- The plugin keeps its watch code with the character's account (`watchCode`), made the first time friends only is
  switched on; its side tab copies the friends' link, `outside.wiki/<channel>?code=<code>`.

## The register (11/17/2026)

Jace: "for people who haven't opened an outstation client/don't have a transmission on their page, should we re-brand
the 'chat' into a guestbox… build it and call it the register"; then, of the chat and the register sharing their lines,
"yes, separate them". A page's register is its guestbook: notes left by visitors for the owner to read later, kept apart
from the chat (the chat is for while the outstation transmits; the page shows its tab only then).

- **A note**, from a watching socket: `{"note": "<words>"}`, under the name its `hello` gave. Its rows are cleaned as the
  aether's are (up to 32 rows of 80, below, "The aether"; one line of 300 until 11/17/2026). Three a minute a socket
  (`NOTE_BURST`, `NOTE_WINDOW`); never from a blocked or banned visitor. Everyone's sockets (watchers, desks, tending) get
  `{"note": {"id", "name", "text", "who", "at"}}`.
- **A note signed as a page** (11/22/2026, Jace: "allow for inputting your key in the register just like you can in the
  aether to comment on someone's profile with a way of showing it's actually you rather than someone impersonating you,
  but still allow for anyone to type there"): `{"note": "<words>", "as": "<a page's name>", "key": "<that page's key>"}`.
  The Directory says whose page the name is (case and spaces aside, as the aether's `/taken`), and that page's own
  channel checks the key, as the aether has it checked (its wrong keys counted against the sender's address there, 10 a
  minute, then 4029). Right: it's kept and told as any note, under `as` as written (even on its own page, where a
  `hello` can't take the host's name), with `"proven": true, "page": "<the page's channel>"` added. Wrong, or no page's
  name: it goes nowhere, and only that socket hears `{"note_refused": {"code", "why"}}`: 4001 a key under 8 characters
  (or over 400), 4002 no name, 4003 the wrong key or no page by that name, 4029 too many wrong keys, 1013 the relay
  couldn't check just then (try again). It counts towards the three a minute either way, so a socket asks for at most
  three checks a minute; once a key's right, that socket's later notes as the same page with the same key aren't checked
  again. The key is never kept or sent on: only its hash, with the name, in the socket's own attachment, gone with it.
- **Its owner, from Edit my page** (11/22/2026): on the page's own register, `{"note", "as": "<the page's name>",
  "tend": "<the tending token>"}` (below, "Tending the page's chat from the page") stands for the key: proven as above,
  under that page. A token not handed in or run out, or another page's name, is 4003 "this link to tend the chat has run
  out: open it again from the plugin".
- **A page's name, unsigned** (11/22/2026, Jace: "make the register work like the aether"): a note without `as` under
  a `hello` name that's a page's, matched as the aether matches a visitor's name (case and spaces aside, an old flat
  channel's too: the Directory's `/taken`), is refused as the aether refuses it: only that socket hears
  `{"note_refused": {"code": 4009, "why": "that name belongs to an outstation"}}` (1013 when the name couldn't be
  checked), and nothing's kept. Signed with its key, it goes as above. Any other name is anyone's, unsigned, as before;
  so is `"visitor"`, the name a socket has with none given, or with the page's own (a `hello` can't take the host's
  name, so an owner who doesn't sign is "visitor" there, as before). The lookup counts towards the three a minute, and a
  name found no page's isn't looked up again for that socket for 5 minutes. Notes kept from before (a page's name,
  unsigned) stay as they were.
- **Kept:** the last 500 (`NOTES_KEPT`), with the device each came from (never sent: it's what a ban holds on to after the
  visitor's socket has gone). Someone just come gets the last 50 (`NOTES_SENT`), after the chat so far; a tending socket
  gets them all. The chat keeps its own last 50 lines, as before.
- **Older ones:** `GET <relay>/register/<channel>?before=<id>[&code=<watch code>]` → `{"notes": [...], "more": bool}`: up
  to 50 notes before that id, oldest first; `more` when there are older still. The watch code as watching (403 without
  it on a friends-only page); 404 for no page. (`GET /chat/<channel>?before=` reads the chat's the same way, as
  `{"lines"}`.)
- **Taken back:** a desk's or a tending socket's `{"hide_note": <id>}`; everyone gets `{"unnote": <id>}`, a proven note's
  the same. A ban (`{"ban"}`) takes back the banned visitor's notes as well as their lines, and holds on to the device
  each of their notes came from and (11/22/2026) the page any of them was signed as, so that page can't sign a proven
  note here again from another device (its unproven notes, under any name, are a new visitor's).
- **New notes, to the page's own key:** `GET /proof/<channel>?key=<key>&seen=<id>` adds
  `"notes": {"n": <notes after that id>, "last": <the newest note's id>}`, for the plugin's side tab ("3 new notes in
  your register"). It remembers `last` once the owner opens the register to tend it.
- Tests: `NOTES_PAGE` (the Worker) sends and pages that many notes. protocol_test's `Talk`.

## Tending the page's chat from the page (11/16/2026)

Jace: "There is currently no way for someone who doesn't have the outstation to remove comments from people off of their
profile." A player with only the plugin (the Plugin Hub's cut has no desk) tends their page's chat on the page itself.
Both relays:

    POST /tend/<channel>?key=<key>   {"token": <43 base64url characters>}
                  200 {"until": ms}: the token is good for 12 hours (only its SHA-256 kept, 4 at once, the oldest going).
                  400 a bad token; 403 the wrong key; 404 nobody's channel; 405 not POST
    ws(s)://<relay>/desk/<channel>?tend=<token>
                  a tending socket. Refused (4003) for a token not handed in, or run out; closed (4003) once it runs out
                  and it says anything, and when the page is taken down or the channel taken back.

- The plugin makes the token (32 random bytes), hands it in with its key, and opens the player's page with it in the
  address's fragment (`outside.wiki/<name>#tend=<token>`), which no server ever sees; the page takes it out of the
  address at once.
- **It hears** the status line, the chat so far, who's banned (`{"banned"}`), and after that every chat line, every
  `{"unsay"}` and every change to the bans: nothing else of the channel's (no game, no exact place, no messages, no
  viewer list).
- **It sends** only the desk's `{"hide": id}`, `{"block": who}`, `{"unblock": who}`, `{"ban": who}` and
  `{"unban": who}` (the first of them a message carries); anything else goes nowhere.

## Editing the page from the page: its arrangement and its theme song (11/21/2026, update 6)

Jace, of arranging his own page and adding a song: "Build it, they should be a part of update 6"; and earlier, when the
sketch went live by mistake: "I should not be able to edit other people's pages". The page's arrangement (its readings'
sections and the top of the file's panels, moved and kept from visitors) and its theme song are kept on the relay with
the page, read by every visitor, and written only by the page's owner:

    POST /edit/<channel>?key=<key>   {"token": <43 base64url characters>}
                  200 {"until": ms}: an editing token, good for 2 hours (only its SHA-256 kept, 4 at once, the oldest
                  going). 400 a bad token; 403 the wrong key; 404 nobody's channel; 405 not POST or GET
    GET  /edit/<channel>             Authorization: Bearer <token>
                  200 {"until", "may": "edit"} for an editing token, {"until", "may": "tend"} for a tending one (which may
                  edit too); 403 a token not handed in, or run out
    GET    /keep/<channel>/layout?code=<watch code>   {"layout": {...}, "at"}; 404 none kept; 403 friends only without the code
    POST   /keep/<channel>/layout     the parts it changes, each replaced on its own, null taking one away: 200 {"layout": all
                                      of it now, "at"}
    DELETE /keep/<channel>/layout     all of it taken away (the page as every page has it): 204

- **Who writes it:** an editing token or a tending token (`Authorization: Bearer <token>`), or the page's key (`?key=`).
  Nothing else: 403. The editing token writes the layout and nothing else (not the chat's desk, the fights, the other
  kept things or who sees it). It goes with the key (a new key, the page taken down, the name proven by another).
- **The plugin's "Edit my page"** makes the token (32 random bytes), hands it in with its key on the press, and opens
  `outside.wiki/<name>#edit=<token>`; no server sees the fragment, and the page takes it out of the address at once and
  keeps it for the tab (sessionStorage). The page asks `GET /edit/<channel>` once, and only then shows its arranging
  and its theme's link box.
- **The layout** (relay/src/keep.ts, `layoutShape`; 8 KB at most; `{"arrange"?, "hero"?, "theme"?, "badges"?}`, nothing else):
  - `"badges"` (12/03/2026): `{"show": [ids] | null, "hang"?: [[id, edge, along, length]]}`. `show`: the card's badges
    in the row under the name, in their order, 8 at most, each once, each one of `BADGE_LAYOUT_IDS` (record, best, fell,
    dry, log, pets, max, cup, year, notes, ca, caves, clues, quest, diary, champ, quiver, music); `[]` shows none, `null`
    leaves the row to the page (the ones furthest up their ladders first, capes first: "Badges", below). `hang`: badges
    hung on chains off the card's edges instead (`BADGES_HUNG`, 8 at most): `edge` one of `"t"`, `"r"`, `"b"`, `"l"`,
    `along` where on that edge (0 its start, 1 its end) and `length` the chain's (0 shortest, 1 longest), each 0 to 1,
    kept to three places. A badge is in one place: named in the row and hung both is refused. A badge named but not
    reached isn't shown till it is.
  - `"arrange"`: `{"boxes": {"reading.0": [ids], "reading.1": [ids], "wide.0": [ids]}, "off": [ids]}`, the readings'
    sections in each column's order and across the page's (the year, the activity, the case file), and those kept from
    visitors. Only the page's own sections (`ARRANGE_READING`, `ARRANGE_WIDE`), each once, each only where it can go.
  - `"hero"`: `{"p": {key: {"x": 0-11, "w": 1-12}}, "o": [keys], "off": [keys]}`, the top of the file's panels on twelve
    columns (each place within them), the order they're packed and those kept from visitors. Only its panels
    (`HERO_PANELS`: who, screen, stage, kit, form, goal, where, encounter, clips, bank), each once; the subject, the
    outstation and the encounters' stage never kept from visitors.
    `"panel"?: {key: {...}}` (11/22/2026): what's a panel's own beyond its place (`HERO_OWN`), written only where one
    has something: the encounters' stage's `{"fold": [parts]}`, the parts that start folded for visitors
    (`HERO_FOLDS`: `"featured"`, the featured stage; `"tiles"`, the thumbnails under its bar), each once, a visitor
    still opening or folding each for their visit; the globe's (`"where"`) `{"h": px}`, its size in whole px
    (`HERO_TALL`, 120 to 960; the page keeps it to 140 to 720 and never wider than its panel, a phone its default);
    and (11/22/2026) the goal's (`"goal"`) `{"h": px}`, its model's frame's height (the page keeps it to 120 to 560, at
    the frame's own shape, 180 by 140, never wider than its panel), and the field reports' (`"reports"`) `{"h": px}`,
    the panel's height, its reports scrolling inside it (the page keeps it to 160 to 960), both in `HERO_TALL` too and
    a phone's their default.
    The stage's place is its `p.stage` as any panel's is: on the page it stays in its row, `"x"` 4 or more (dragged
    right, never left of where it starts) and `"w"` 2 or more, to the grid's edge.
  - `"theme"`: `{"link", "title"?, "by"?, "start"?, "tracks"?, "more"?, "order"?, "repeat"?}`: the link a song's or a set's own address on SoundCloud
    (soundcloud.com/<who>/<song> or /sets/<set>; SoundCloud only since 11/21/2026, round nine: a YouTube or Spotify
    link is refused, and one kept before is no longer shown), read as the page's theme.js reads it and kept in its
    plain form as `{"kind", "id", "link"}`. The title (120 characters) and who made it (60), as SoundCloud's oEmbed told
    the page, plain text; where it starts, whole seconds (under a day). The page plays it with its own player over
    SoundCloud's, which comes onto the page only when a visitor presses play. A song taken down on request is the keeper's DELETE with the key.
    - **A list** (11/22/2026; Jace: "custom playlists straight from the media player by pasting individual song links
      ... it shuffles the songs and chooses randomly for each visitor"): up to ten songs or sets (`THEME_LIST`), the
      first in the theme's own fields as above and the rest in `"more": [{"link", "title"?, "by"?}]` (nine at most),
      each link read exactly as the first is (a SoundCloud song's or set's own address, kept in its plain form as
      `{"kind", "id", "link", "title"?, "by"?}`) and each song once; `"order": "shuffle"` (or `"in order"`, the
      default, not kept) has each visitor's page work out its own random order. A start (`"start"`) and a set's
      tracklist (`"tracks"`) are for a song alone: sent with a list, refused; a set in a list has its tracks read from
      SoundCloud's player as it plays. An empty `"more"` is a song alone, and an order without a list is let go. A
      theme kept before the list reads as it did, and a page from before it plays the list's first song.
    - **Shuffle and repeat** (11/22/2026; Jace: "The profile holder should only be setting the default behavior of the
      playlist ... and the page visitor should still have the freedom to toggle on/off shuffle and turn repeat"):
      `"order"` and `"repeat"` are only where each visit starts. `"repeat"` is `"one"` (the song that's on plays
      again; for a song alone, its loop from its start) or `"all"` (after the last, the list starts again from the
      first, shuffled afresh if shuffle's on; a set alone starts its tracks again); absent, off. Anything else is
      refused. Each visitor's page has its own shuffle (a list only) and repeat switches, starting where these say;
      what a visitor changes is for that visit alone and never sent. A theme kept before it, or with only `"order"`,
      reads as it did with repeat off (a page from before it reads `"repeat"` as nothing, its loop off). The page
      reads `"all"` on a song alone as `"one"`.
- A section or panel the page gains later goes in the lists at their end, the relay first; the page puts one the kept
  layout doesn't name at the end.
- 60 writes an hour a channel, its own count apart from the plugin's uploads (`LAYOUT_AN_HOUR`); 429 past it. A change
  goes out as `{"kept": {"what": "layout", "at"}}` (null "at": taken away). Forgotten with the game's state.

## Claiming a name (11/15/2026)

The Outside plugin's own channel, for a player who comes from the Plugin Hub with no outstation and no invite (Jace: the
plugin first; players find the Hub before they'd download an .exe). The plugin's side tab asks for it with the name of
the player logged in; the answer is a station key like any other, which the plugin keeps in its settings.

    POST /claim   {"player": <the name as a channel has it>, "account"?: <the account hash, as digits>}
                  200 {"channel", "key", "code", "proof": "unproven"}, or "challenging" for a name held unproven (below,
                      "Taking a name back")
                  400 a name that isn't a channel's form (above); 409 a name proven or vouched for already;
                  429 past the day's claims; 413 a body over 1 KB
    GET  /proof/<channel>[?key=]   anyone's (CORS *, a minute's cache)   200 {"proof": "unproven" | "proven" | "vouched"}
                  (a challenger's own key: "challenging") / 404

- **Only a name nobody has**, or one held unproven (a challenge, below). A name the keeper handed out, an invite's, or
  a proven one is refused (409). As an invite's, two claims at once can't both take a new name.
- **At most 3 a day from one address, 200 a day in all**, so names can't be taken in bulk. Only claims that take a
  name or give a challenge count. The address is kept as a hash, a day at most.
- **Unproven.** Nothing the plugin sends proves the player is who they say: the plugin is open source and anyone can
  send what it sends. So a claimed channel is marked unproven, and the page says so beside the name (GET /proof), till
  it's proven from the game itself (below, "Proving a name"): "proven". A key from the keeper or an invite (someone
  vouching) clears it too: "vouched".
- **account**: the account hash RuneLite gives the plugin (`client.getAccountHash()`), as digits. The relay keeps only
  a hash of it, for that proof; it's never shown or sent back.
- Like an invite's, the channel isn't on the open outstations' list till its key's first used.
- relay.py: the same, from its own side only (its public side refuses every POST); GET /proof from either.

## A page moved to a new name (12/08/2026)

A player's name changed in the game: their page follows it (relay/src/move.ts; the plugin asks once a session when the
character logged in isn't the page its key is for, update 11's hub part `rename`).

    POST /move/<old>?key=<the old page's key>   {"to": "<the new name, a channel's form>", "account": "<the account hash>"}
         200 {"channel", "key", "code", "from", "to", "files", "founder", "done": true}: the same key, now the new page's
         403 the wrong key, or not the account the old page was claimed or proven with; 404 no page; 409 the new name
         is a page already; 400 a bad name or no account
    POST /admin/move/<old>?to=<new>[&confirm=1]  (the keeper's token) without confirm, {"merge", "done": false}; with it,
         moved, onto a page that's there too (merged: its key, proof, kept page and game stay; the fights of both, each
         badge the higher, the old arrangement, register and sessions)

- **Only the same account.** RuneLite's account hash survives a name change; the old page keeps a hash of the one it
  was claimed or proven with, and the move needs it to match. A page with no account kept (the keeper's, an invite's)
  is moved by the keeper.
- **What moves**: the channel's whole storage, its files in R2 (fights/, clips/, emotes/, keep/), its year, its row
  (the earlier `since`), its founder number (a number the new name had is left empty), its supporter mark, and its
  alts' and main's links. The new name is unproven till its next logout's look.
- **The old name** is free to claim again. Till it is, its one read (`GET /page/<old>`) answers `{"moved": "<new>"}`,
  and outside.wiki/<old> goes to the new page.

## Proving a name (11/15/2026)

An unproven page (a claim's, above) proves itself while its player plays, with nothing for them to do but gain some
experience and log out (relay/src/witness.ts; relay-py/witness.py, the same). What can't be faked is the future: the
exact experience the plugin reports while they play, before the official hiscores have it.

1. While they're logged in, the hiscores can't have this session's experience (Jagex writes it as they log out). So
   45 seconds after a skill's experience last changed, the relay looks at the hiscores, and marks **hidden** every
   skill the plugin last said above what they show.
2. As they log out (`"off": true`, or the plugin's socket going), the hidden figures are claimed.
3. A while after (1, 3, 10 and 30 minutes: Jagex's pages can lag), it reads the hiscores again. A claimed skill found
   there exactly proves the page: `GET /proof` says "proven" from then on, and the account hash's hash it was claimed
   with is kept with the proof. Lower than claimed: asked again at the next wait. Higher everywhere: they've played
   since; no proof this time (the next session tries again).

(The first way, 11/15/2026, read the hiscores at the logout itself and kept only what wasn't there yet; on Jace's first
try his new experience was already public by then, as Jagex's update comes with the logout, so nothing was kept.)

- **Wait a minute before logging out**: experience gained in the last 45 seconds before a logout isn't looked at in
  time, so it can't be claimed (the side tab says so). That's the socket's (the whole plugin's) way.
- **A post is looked at at once** (11/17/2026): the Hub's plugin sends skills only in its updates (Update my page, the
  hourly one), so the look comes as one arrives, not 45 seconds after, and while it's logged in the hiscores can't have
  any of it either way. A post that asks (`&proof=1`) is answered `200 {"proof": "unproven" | "challenging", "why"}`
  while the page's proof is open, after the look (6 seconds at most): `why` starts "ready:" when logging out now would
  prove it. Otherwise, and once it's proven, `204` as before. Why: two players on the Hub's plugin played for hours
  and stayed unproven. Their claims were their last update's figures, out of date by the time they logged out (they'd
  trained on), and nothing told them. Sending the figures at logout instead was ruled out: Jagex's update comes with the
  logout, so a figure first sent then is already public (above), and copying it would prove anyone. The plugin's side
  tab now says what to do, and notices by itself, sending nothing, when experience is gained after a "ready".
- **What it last did**: `GET /proof/<channel>?key=<its own key>` adds `"why"`, the proof's last step in words (looked,
  claimed, waiting for the hiscores, or why nothing was claimed), which the plugin's side tab shows.
- **The name** read on the hiscores is the plugin's `name` (the one they're logged in as), and only when it's the page's
  own as a channel has it: another account's experience never proves a page.
- **A copy proves nothing.** Someone holding the key who waits for the real player to log out, reads the hiscores and
  sends what they say is too late: a look shows those figures on the hiscores already, so they're never hidden.
- **The sources**: Jagex's `index_lite.json` (`secure.runescape.com/m=hiscore_oldschool/`), each ranked skill's
  experience (unranked skills, -1, can't prove anything); if it doesn't answer, Wise Old Man's player (its update for
  every read but a look's). Each read carries the relay's User-Agent and nothing else, and asks Jagex for a page of its
  own (a cache in front of the hiscores can answer with an older one); an unproven page is read once a look (45 s after
  experience last changed, so at most about once a minute while they gain it; a post's at once, and posts come once a
  minute at most) and four times after a logout.
- What it can't stop: someone relaying another player's game live, with that player's exact experience showing, and
  typing it in as it happens. Contrived; the transmission would show someone else's game.
- Tests: `WITNESS_WAIT_S` and `WITNESS_LOOK_S` (the Worker), `--witness-wait` and `--witness-look` (relay.py) make every
  wait and look that many seconds; the hiscores
  and Wise Old Man come from the tests' stand-in (`LOOKUP_UPSTREAM`, `--lookup`). protocol_test's `Proving` and
  `ProvingByPosts`.

## Taking a name back (11/15/2026)

Jace: "a proven player's claim replaces an unproven holder, and that holder's key stops working". A player can't be
proven without a key, and the name's key is its holder's, so a claim on a name held unproven gives a **challenger's
key** of its own (`"proof": "challenging"`), and the challenger proves itself as a holder does ("Proving a name"):

- The challenger's plugin connects to the game's address with its key, as any plugin does, and the relay opens a
  **proving socket**: its `{"game"}` messages are kept only for its own proof (the name and skills it last said), never
  on the page, never to anyone watching, and the page's own plugin socket isn't touched. One at a time a challenger.
- **The challenger proven**: its key becomes the page's; every socket on the holder's key is closed (4003, "this name
  was proven by another") and its key never opens the page again; what the holder's plugin sent is gone; the page is
  proven, with the challenger's account hash's hash. The challenger's proving socket is closed with **4012** ("proven:
  connect again"), and the plugin connects again at once, now as the page's own.
- **The holder proven first** (it was theirs): every challenge ends; challengers' sockets are closed (4003).
- At most 5 challengers on a name at once (the oldest goes) and each kept 7 days; a proven or vouched-for name takes
  none. `GET /proof/<channel>?key=<a challenger's key>` says "challenging", for the plugin's side tab.
- A squatter gains nothing by challenging: the proof needs the account's own future experience either way.

## Invites (11/07/2026)

Each outstation hands out a few channels of its own, so a friend can bring a friend without the keeper (Jace: "each of my friends being able to pass out a few keys so that way the platform propagates easier", "people earning more invites through streaming"). Both relays.

    GET   /invites/<channel>?key=<key>             200 {"left", "earned", "used": ["moss", …], "hours", "next_in_s"}
    POST  /invites/<channel>  {"key", "player"}    200 {"channel", "key", "code", "left"}

The numbers:
- Three to begin with (`INVITES_START`), and one more for every 10 hours on air (`INVITE_EVERY_S`, 36000), counted over the channel's whole life.
- `earned` is 3 + (seconds on air ÷ 36000, rounded down). `left` is `earned` less the invites used, never below 0. `used` is the names invited, in order.
- `hours` is the time on air, one decimal, rounded down (so it never says 10.0 before the invite at 10). `next_in_s` is how many more seconds on air until the next one (1 to 36000).
- The stretch on air going on now counts.
- On the Worker, a channel from before 11/07/2026 starts from the months it still keeps (the last four). On the Python relay, the count starts when the channel's claimed, and a restart starts it again, as everything there is in memory.

`POST` hands out a channel for `player`, exactly as the keeper's `POST /admin/channels/<channel>` does: a new key, and `code` the attach code (above, "Handing out channels"), which a friend pastes into the client. `left` is what's left after it.
- `player` is the channel's name, in a channel's form (the same as `/requests`).
- An invite is counted only once the new channel has its key, so nothing that fails uses one up. Two posts at once can't both take the last one.
- The new channel says whose invite it came from (`by`, the inviter's channel name) in `GET /admin/channels` and in `GET /channels`: the register's "established through …'s outstation". A new key from the keeper keeps it.
- Till its key is first used (taken up), `GET /channels` leaves the new channel out and only counts it under its inviter (`pending`, above, "The open outstations").
- Taking a channel back (`DELETE /admin/channels/<channel>`) doesn't take back the channels it invited, and doesn't give its inviter the invite back.
- Invites don't touch `/requests`: a request waiting for a name that's then invited shows `given` in the keeper's list.

Refused, each with `{"error": "…"}`:
- 404 `no outstation called that here`: the channel isn't handed out (on the Python relay: nobody's claimed it).
- 403: the wrong key (`wrong key for this channel`), or a key under 8 characters. On Cloudflare a wrong key counts towards the wrong-key limit (10 a minute from one address), and past it the reason is `too many wrong keys: try again in a minute`, still 403.
- 429 `5 invites an hour at most: try again later`: past 5 posts an hour from one outstation (`INVITES_AN_HOUR`). Every post with the right key counts, whatever its answer.
- 400 `a player's name: 1 to 12 letters, numbers and _, lower case`, or `that's your own outstation` (and `which outstation?` for a channel in the address that can't be one).
- 409 `no invites left: one more every 10 hours on air`.
- 409 `that name has an outstation already`: the name is handed out (on the Python relay: claimed).
- 503 `the invite didn't go through: try again` (Cloudflare): the new channel couldn't be made. No invite is used.
- 413 past 4 KB; 405 any other method.

The Python relay refuses both routes on its public side (the Funnel's port), as it refuses transmitting.

## The game: the Outside plugin (11/07/2026)

The Outside plugin, a RuneLite plugin of our own, sends the player's live game state to their channel, and Outside (the
viewer page) draws it beside the transmission and the chat: live, and as last known while dark. Both relays
(`relay/src/game.ts` and channel.ts; relay-py's `game_fields`, `Game` and `Relay.game`).

    ws(s)://<relay>/game/<channel>?key=<key>&v=<the plugin's version>     the plugin
    GET <relay>/game/<channel>?code=<watch code>                         the state kept: {"game", "at", "connected", "snap"?, "seen"?, "presence"?}
    POST <relay>/game/<channel>?key=<key>&v=<its version>                the Hub's plugin (below, "The snapshot", 11/16/2026)

**The socket.** The same key as transmitting, with the same refusals: 4001 for a key under 8 characters, 4003 for the
wrong one (on Cloudflare also for a channel nobody handed out), and on Cloudflare 4029 past 10 wrong keys a minute from one
address. Its `v=` is the plugin's own version: `MIN_CLIENT` (`--min-client`) never looks at it. One at a time: a newer
one replaces the older (4000). It hears nothing, and nothing it sends is answered.

**It sends** text, `{"game": {...}}`, with any of these fields:
- `name`: the player's name (one line, 12 characters at most)
- `world`: the world they're on
- `type`: the account type (one line, 40 at most)
- `off`: `true` when the player logs out. Kept like the others: a later message without it leaves it as it was, and `"off": false` clears it.
- `paused`: why the plugin has stopped sending what the player wears and carries, for their safety (one line, 32 characters at most, e.g. `"wilderness"`: the Wilderness, a PvP area or world; never in Ferox Enclave or a PvP minigame since 11/10/2026), or `false` when it carries on. Kept like the others (`true` isn't its shape: left out). What was kept before it paused stays as it was, unless the plugin clears it (`"worn": []`, `"inv": []`).
- `vitals`: `{"hp": [now, most], "prayer": [now, most], "run": 0–100, "spec": 0–100}`
- `skills`: `{"<Skill name>": [real level, boosted level, xp]}`; a name is a letter, then letters, spaces, `_` or `-`, 24 at most
- `worn`: 14 slots, each `[item id, how many]` or `null` (the place in the list is RuneLite's `EquipmentInventorySlot` index)
- `inv`: 28 slots, the same
- `bag`: the looting bag, its slots (at most 28), or `null` while it isn't known
- `pouch`: the rune pouch's slots (at most 8)
- `bolts` (12/03/2026): the bolt pouch's 4 slots, each `[item id, how many]` or `null`, in their places: the first three its bolts, the fourth its extra ammo (as the pouch's window shows them). Always known, as the rune pouch's are (the game keeps them in varbits, `XBOWS_POUCH_SLOT1`–`4` and `NUM1`–`4`; a slot's number is the bolt's key in the game's enum 336, as the pouch's own window looks it up). With "worn and carried".
- `seeds` (11/14/2026): the seed box's 6 slots, each `[item id, how many]` or `null`, in their places; or `null` while it isn't known (the game tells RuneLite once it's opened)
- `barrel` (11/14/2026): the chugging barrel's 5 slots, each a potion's `[item id, doses]` or `null`; or `null` while it isn't known, the same
- `charges` (11/14/2026): each worn or carried item's charges as the game last told of them in its chat (the item checked, or named in the line), `{"<item id>": n}`, at most 64; the page writes them on the items
- `anim` (11/15/2026, the live view): `[the animation they're doing now (its id, -1 none), the worn gear's mark (hex)]`, with the model switch on; null while held. The page plays the live motion recorded for it.
- `delve` (11/14/2026): the board beside the Doom of Mokhaiotl as last read (the Delve Calculator plugin's way: its interface 920, each level's count in child 46 + 3 a level), the delves finished at each level 1 to 8 and then the waves past 8, nine whole numbers; or `null`
- `delve_lost` (11/19/2026; not sent since 11/22/2026, the plugin's count taken out before update 6 went to the Hub: each level is rolled for a unique as it's finished, so the page counts them all; the relay still takes it): of those, the levels a death lost, the same nine; or `null`
- `quests` (11/15/2026): `{"points": quest points, "total": how many quests RuneLite knows, "done": [names], "started": [names], "todo": [the names not started], "free"?: [the free quests' names], "mini"?: [the miniquests'], "qp"?: {"<name>": its quest points}}` (the last three since 11/16/2026: the plugin reads the game's own quest table, as its quest list shows it: grouped free, members and miniquests, each with its points; a quest neither free nor mini is a members' quest) (the game's quest list, green, yellow and red; at most 400 names a list, 80 characters each), or `null` (switched off: taken off the page). Read on logging in, when the quest points or a diary tier change, and every 5 minutes.
- `diaries` (11/15/2026): `{"<area>": [easy, medium, hard, elite, tasks done, tasks in all]}`, each tier 0 or 1, for the twelve areas by name (`Ardougne`, `Desert`, `Falador`, `Fremennik`, `Kandarin`, `Karamja`, `Kourend & Kebos`, `Lumbridge & Draynor`, `Morytania`, `Varrock`, `Western Provinces`, `Wilderness`; another name is left out), or `null`. Karamja's first three tiers count done at their varbit's 2, the rest at 1 (Dink's rule); the tasks from the game's own diary summary scripts (4072, 4073).
- `combat` (11/15/2026): `{"points": combat achievement points, "tiers": [[tasks done, points the tier needs] × 6]}`, easy to grandmaster, or `null`.
- `music` (12/03/2026, update 9, for the page's music badge): `[tracks unlocked, tracks the music cape needs]`, two whole numbers, unlocked no more than needed (the relay keeps it only then, needed at most 5000), or `null` (switched off: its own switch, "Music tracks", on by default). Counted as the game's music tab counts its "Unlocked: X / Y" (its proc 9290, from the music table `DBTableID.Music` and the unlock varps `MUSICMULTI_1`–`28`): Y the tracks the tab lists (not `hidden`), X those of them unlocked (`automatic_unlock`, or their `variable`'s bit set) that are out (`release_type` 1) and not restricted on this world (Sailing's, while `CONTENT_RESTRICT_SAILING_SERVERSIDE` is set), at most Y. Both without the holiday tracks (the table's `holiday` 1 to 3: Easter, Halloween and Christmas), which the cape doesn't need ("obtainable by players who have unlocked all non-holiday music tracks", the wiki's Music cape page, which lists the same 20; only its trim needs them). Museum Medley (`holiday` 4, the birthday's) counts: the Old School Museum unlocks it any time, and the wiki doesn't leave it out. Revision 242's table: 866 listed, 846 needed. Not sent when a listed track's unlock is in a varp past the 28 known (the game has added one: nothing rather than a wrong count). Read on logging in and again when an unlock varp changes.
- `slayer` (11/15/2026): `{"task": the creature's name or null, "left", "of": the amount given, "area": where the master named or null, "points", "streak"}` (names 80 characters at most), read as RuneLite's slayer plugin reads it, or `null`. No task: `task` and `area` null, `left` and `of` 0, the points and the streak still there.
- `clog` (11/16/2026): `{"count": slots filled, "max": slots in all, "new": [the names the game's chat said were added since the last update, 8 at most]}`, or `null`.
- `counts` (11/16/2026): `{"kills": {"<boss>": n}, "clues": {"<tier>": n}}`, the kill counts and clue counts as the game's chat last said each ("Your Vorkath kill count is: 418", "You have completed 152 hard Treasure Trails"; Dink's patterns), kept by the plugin per account; at most 250 bosses, names 60 characters, counts to 10,000,000, the tiers beginner to master; never a Wilderness boss's (the relay drops one). `null`, switched off. Since 12/04/2026 (the plugin's "Group boss contribution", on, in update 9; Jace, of mass Nex: "the actual drop rate is much different in mass", then of the Hueycoatl and the Nightmare: "do all three, keep the mvp at +10 like the calculator") also `"shares": {"<boss>": [kills measured, their shares added up, their pet's]}` for Nex, the Hueycoatl and the Nightmare (`BossShare`): each kill's share of the damage (the player's own hitsplats over everyone's, heals left out; Nex's on any NPC in her chamber, the Hueycoatl's on her head, tail and body, the Nightmare's on her and her adds while she's about), closed at the kill's count line. Nex: 10 points more when the game says they were its MVP, up to the whole (as the Nex Droprate Calculator plugin reads the wiki's "10% boost"); Jagex: her unique is "1/43 divided by contribution", the Nexling the same. The Hueycoatl: a twentieth under 25 of their own damage on her body (the wiki: "reduced by 95%", the pet's too). The Nightmare: the share times one and the second roll's chance, (team − 5)% from 0 to 75, the team the players about at the fight's first hit; the pet's one over the team, up to 5 (the wiki: "1/800 for 1 ... 1/4,000 for 5 and beyond"). The pet's is the share's for Nex and the Hueycoatl. The relay keeps it beside the counts (the sum no more than twice the kills, the pet's no more than the kills, to four places; a two-number form's pet is its share); the badge's driest and the page's dryness count each kill as its share, the kills not measured at the measured ones' average, each item by its kind (badges.ts `SHARED`: the pets by the pet's, the Little Nightmare's driest item marked `team` for its words; the Hueycoatl's splinters, soiled pages and huasca seeds and the Nightmare's Jar of dreams whole; every other item by the share; ghillie's outside.js the same); a driest kept from a boss's kills whole is worked out again once, when its shares first come (`retireUnshared`). Left out without the switch. Since 12/16/2026 (update 11; Jace: "Add them to update 11") also `"laps": {"<course> lap": n}`, always there from that plugin: an agility course's laps ("Your Prison of Ræun lap count is: 100.") and the Agility Arena's tickets (`"<arena> Total Ticket"`), kept apart from `kills` and only at a multiple of 100 (Counts.LAP_EVERY), so the snapshot changes once every 100 laps; a lap kept as a kill before is dropped from `kills`. The relay keeps names ending " lap" or " Total Ticket" (game.ts's `LAP_NAME`) and tells a lap gone up as a kill named `"<course> lap"`, which the page shows as a lap (array.ts); an older plugin's laps in `kills` are told only when they pass a multiple of 100, at that number. The plugin's own field reports (not in the Hub's version) say "<who>'s <course> lap count is N", only at those numbers too.
- `pbs` (update 7, 11/22/2026; Jace: "yes, add it to update 7"): `{"<key>": seconds}`, the personal bests RuneLite's Chat Commands plugin keeps on the player's RuneLite profile (group `personalbest`: its key the boss's name lower-cased, a raid's by team size, "chambers of xeric 3 players", "theatre of blood solo", "tombs of amascut expert mode 1 player"... as `ChatCommandsPlugin.setPb` writes them; Dink's `KillCountService.getPb` reads them the same way), with "Send my personal bests" on (on to begin with), only in a snapshot whose bests changed since the last one went, none while RuneLite's Chat Commands plugin is off. Kept till the next (`gameFields`, game.ts): at most 400, keys 80 characters, lower-cased, each a number of seconds over 0 and under a day, to the hundredth; never a Wilderness boss's. `null`, switched off. The page (ghillie's outside.js, `window.OutsideGamePbs`; the profile's fights.js) shows each in the kill rows' best column as the game's best, not on file, where nothing on file is quicker; a raid's quickest across team sizes, each size in its panel.
- `quiver`: `[item id, how many]` or `null`
- `prayers`: the prayers on, by name (at most 64, 40 characters each)
- `items`: `{"<item id>": [name, Grand Exchange price]}`, merged into the dictionary kept (below)
- `where` (11/08/2026, following): not one of the game's fields, and never kept or sent with them (below, "Following").
- `activity` (11/08/2026, what they're doing): the same (below, "What they're doing").
- `star` (11/08/2026, a shooting star they found): the same (below, "Shooting stars").

Each field given replaces the one kept, whole; `items` is merged instead (a name and a price for each id). Checked
loosely:
- The message must be a JSON object, and `game` one too. Unknown fields are left out, and never kept.
- Numbers are whole, 0 to 2,147,483,647 (a Java int: RuneLite's); words are made one line.
- A field that isn't its shape is left out (one slot that isn't `[id, how many]` or `null` leaves its whole list out). In `vitals` and `skills` only the parts that aren't are left out; in `items` only the entries (an id is digits, no leading zeros).

The limits:
- A message at most 64 KB (65,536 characters); a longer one is ignored.
- 5 messages a second from one socket; more are dropped, with no answer.
- The item dictionary at most 3,000 ids; past that, new ids are ignored (those it has can still change).
- The kept state at most 192 KB as JSON; a message that would take it past is ignored, all of it.

**What others get:**
- A message that changed something goes on to seated viewers, lookers and desks as `{"game": {...the fields given, less anything left out, "at": <ms>}}`. One that changed nothing goes nowhere.
- Someone just come (a viewer as it takes its seat, a looker, a desk) gets `{"game": {...the whole state kept, "at": <ms, when it last changed>}}`, if there's any. A viewer in line for a seat gets it once seated, as it does frames.
- The status line's `game` (above, "Viewers"), and each row of `GET /channels`: whether a game socket is connected now.

**Following** (11/08/2026, Jace approved it with these safeguards). With the plugin's following on, it sends where the
player was two minutes before, as `{"game": {"where": {"x", "y"}}}`: the middle of a 128-tile square of the main map
(or Zanaris, as one place: below), at most once a minute, and the same square again every 3 minutes while it stays put. `{"game": {"where": null}}` clears
it: sent at once on going into the Wilderness (whatever the plugin's "In the Wilderness too" says), a PvP area or world,
or Deadman, and when following's switched off. The PvP minigames (Last Man Standing, Castle Wars, Clan Wars, Soul Wars,
the Fight Pits, Emir's Arena) aren't dangerous (11/10/2026, Jace: "there is no danger to someone tracking them there"):
in their regions the game's PvP-area flag doesn't clear it. Nor is Ferox Enclave (11/10/2026, Jace: "a safe area/haven
in the wilderness"), the town inside its barriers (the plugin's `OutsidePlugin.FEROX`, five rectangles from the Shortest
Path plugin's `WildernessChecker`): it goes as its own square, `{"x": 3136, "y": 3648}`, and stepping out into the
Wilderness clears it at once. **Instances** (11/09/2026, Jace: "allow instances, everyone knows where those instances get opened") go as
the square where their template lies on the map (the plugin reads it with RuneLite's `WorldPoint.fromLocalInstance`, as
RuneLite's Discord plugin does): Vorkath's as Ungael's, Zulrah's, the Colosseum's in Varlamore, the Nightmare's under
Slepe. One off the main map goes as its entrance's square (the plugin's `Follow.ENTRANCES`, by the template's region):
the Inferno and the Fight Caves as the Karamja volcano's `{"x": 2880, "y": 3136}`, the Chambers of Xeric as Mount
Quidamortem's `{"x": 1216, "y": 3520}`, the Theatre of Blood as Ver Sinhaza's `{"x": 3648, "y": 3264}`, the Tombs of
Amascut as the Necropolis pyramid's `{"x": 3392, "y": 2752}`, the Grotesque Guardians as the Slayer Tower's `{"x": 3392,
"y": 3520}`, the God Wars Dungeon's rooms as its Trollheim way in, `{"x": 2880, "y": 3776}`, the Gauntlets' lobby and
both Gauntlets and Zalcano's mine as Prifddinas's middle where the world map draws it (11/10/2026), the Giant Mole's lair
as Falador Park's `{"x": 3008, "y": 3392}` (11/10/2026). The rest off the map (the Leviathan, the Whisperer, Duke
Sucellus, the Phantom Muspah, the Abyssal Sire, the Corporeal Beast, the Fractured Archive, the PvP minigames' arenas)
send nothing, as anywhere else off the map. An instance whose template lies in the Wilderness is
still dangerous. Nothing changes on the relays: an instance's square is a square like any other.
Both relays (`relay/src/game.ts`'s `gameWhere` and channel.ts's `takeWhere`; relay-py's `game_where` and
`Channel.take_where`).

**At sea** (11/10/2026, Jace: "do we support location tracking when people are out at sea?"): Sailing (11/19/2025) put
a band of sea and islands round the old map (x 1024–3967, y 2496–4159): x 960–1023 to the west, 3968–4031 to the east,
y 2048–2495 to the south (Sunbleak Island, Last Light, Charred Island, Wyrmscraig, the Great Conch) and 4160–4223 to the
north, measured from the game's own map squares (the OSRS cache on archive.openrs2.org: the last before Sailing, 2341,
against launch day's, 2363, and the newest, 2757 of 11/03/2026, which adds nothing past them; Shortest Path's collision
map covers the same). The main map's bounds take it in, on the plugin (`Follow.X0`, `Y0`) and both relays (`WHERE_X`,
`WHERE_Y`). Underground still goes as the square above it only under the old map (y 2496 up), and under the new sea
only for the islands' caves the wiki places there (`Follow.SEA_CAVES`: Sunbleak Cave, Wyrmscraig Cavern, the Charred
Dungeon, the Great Conch's), since older squares south of the old underground lie under no sea. A player on a boat
stands in the boat's own world view; the plugin reads where the boat is on the main world (`OutsidePlugin.onMainWorld`,
as RuneLite's `Perspective.localToMinimap` does it, with `WorldEntity.transformToMainWorld`), never the deck's own
tiles (read as they were before, they gave the boat's own scene, not the sea, so nothing went). No sea is
dangerous: the wiki's Sailing page names no PvP or Wilderness sea, and boat combat is against monsters; the game's own
Wilderness and PvP-area flags are read at sea as anywhere.

- **Which world** (11/08/2026): with the plugin's "and my world" on as well as following, `where` carries the world the
  player was on with the square, from the same moment two minutes before: `{"x", "y", "world"}`. Never on its own,
  never from a PvP, Deadman or other dangerous world (the plugin clears `where` there, as anywhere dangerous), and
  switching "and my world" off clears `where` at once. `world` is a whole number from 1 to 999 (`WORLD_RANGE`): RuneLite
  has reported 301 and up for years, and the range takes lower numbers too in case Jagex numbers worlds from 1. Anything
  else in it (0, 1000, `"302"`, `true`, another key) and the whole `where` is ignored.
- A `where` that isn't `null` must be an object with exactly `x` and `y` (and `world`, above), each a whole number `k*128 + 64`, `x` from
  960 up to (not including) 4096 and `y` from 2048 up to 4224 (so the middles `x` 960–4032 and `y` 2112–4160); or exactly `{"x": 2368, "y": 4416}`, Zanaris
  (`WHERE_ZANARIS`, 11/08/2026: the plugin sends any tile there, x 2368–2495 and y 4352–4479, as that one place, and
  the globe draws it on its moon). Anything else is ignored, Zanaris's neighbouring squares included, and the rest of
  the message is taken as ever.
- The relay takes one every 50 seconds at most; one sooner is ignored (a `where` that was ignored for its shape doesn't
  count). `null` is taken whenever it comes.
- It's dropped when the game socket closes (with no newer one connected), when the plugin sends `"off": true` (logged
  out) or a `paused` that's a string (held for the player's safety: the plugin's `Kit.held`), whatever `where` that
  message holds; and on Cloudflare when the keeper gives the channel a new key or takes it back. On the Python relay a
  `where` that `--delay` held back isn't taken once the plugin's gone.
- It's held in memory only, with when it came, never in storage (the Worker's Directory stores each channel's row on
  the open list, 11/10/2026, but never this: above, "The open outstations"): a channel's object that sleeps (Cloudflare), or a
  restart, forgets it, and the plugin says it again within 3 minutes (the same square again every 3 minutes, a new one
  a minute after the last at most, and at once on a new connection). On Cloudflare a channel doesn't sleep while it's
  live (the transmitter's frames, and the desk's upload line each second, keep it awake), which is the only time it's
  shown; one that slept while dark shows `where` `null` from going live till the plugin's next, 3 minutes at worst.
- It's shown only in the open outstations' rows (`GET /channels`, above), while the channel's live or its plugin's
  connected (11/15/2026, the plugin first: a player with only the plugin shows too) and on that list (no watch code,
  not an invite waiting to be taken up), for 240 seconds after it came (`WHERE_FRESH_SECONDS` on the
  Worker, `--where-fresh-seconds` on the Python relay, shorten it for tests). It never reaches viewers, lookers or
  desks, the whole state someone just come gets, `GET /game`, the Array's events, the aether or the keeper's list.

**What they're doing** (11/08/2026, Jace's choice for the globe: the light's mood). With the plugin's "What I'm doing,
on the globe" on (off to begin with; it doesn't need following), it sends what the player was doing two minutes
before, as `{"game": {"activity": {...}}}`, one of exactly these:

| `activity` | when |
|---|---|
| `{"kind": "skilling", "skill": "<skill>"}` | the skill of the player's own latest experience drop, within about a minute (one of `ACTIVITY_SKILLS`: RuneLite's skill names, `Agility` to `Woodcutting` and `Sailing`; not the total) |
| `{"kind": "boss", "boss": "<boss>"}` | a fight with a boss: the NPC they're attacking, or one attacking them, is on the plugin's list (one of `ACTIVITY_BOSSES`, below); or inside the Gauntlet or the Corrupted Gauntlet, the whole run (11/10/2026) |
| `{"kind": "raid", "raid": "<raid>"}` | in a raid (11/09/2026), by the region they're in, an instance's as its template lies: one of `ACTIVITY_RAIDS`, `Chambers of Xeric`, `Theatre of Blood`, `Tombs of Amascut`, `The Fractured Archive` |
| `{"kind": "minigame", "minigame": "<minigame>"}` | in a minigame (11/09/2026), the same: one of `ACTIVITY_MINIGAMES` (below) |
| `{"kind": "fighting"}` | a fight with anything else (a hit theirs or on them within 15 seconds) |
| `{"kind": "idle"}` | none of those |

The bosses (`ACTIVITY_BOSSES`; made whole 11/10/2026 from RuneLite's `HiscoreSkill`, the official hiscores' list, with
each NPC's name as RuneLite's `NpcID` has it): every boss the hiscores count, but the raids (above) and Tempoross,
Wintertodt and Zalcano (minigames, below). The plugin's `Activity.BOSSES` gives each NPC's name the label that goes:
- Each as itself: Abyssal Sire, Alchemical Hydra, Amoxliatl, Araxxor, Bryophyta, Cerberus, Commander Zilyana, Corporeal
  Beast, Dagannoth Prime, Dagannoth Rex, Dagannoth Supreme, Deranged archaeologist, Duke Sucellus, General Graardor,
  Giant Mole, Hespori, K'ril Tsutsaroth, Kalphite Queen, King Black Dragon, Kraken, Kree'arra, Mad Angel, Maggot King,
  Nex, Obor, Phantom Muspah, Phosani's Nightmare, Sarachnis, Scurrius, Shellbane gryphon, Skotizo, Sol Heredit, The
  Leviathan, The Mimic, The Nightmare, The Whisperer, Thermonuclear smoke devil, TzKal-Zuk, TzTok-Jad, Vardorvis,
  Vorkath, Yama, Zulrah.
- The Wilderness's (11/10/2026, Jace: "Wilderness bosses should be included since we have the option for 'In the
  Wilderness too'"): Artio, Callisto, Calvar'ion, Chaos Elemental, Chaos Fanatic, Crazy archaeologist, Scorpia,
  Spindel, Venenatis, Vet'ion. The plugin sends anything from the Wilderness only with "In the Wilderness too" on, and
  then only `activity` (below).
- Several NPCs, or one by several names, as one: the six brothers as `Barrows`; Dusk and Dawn as `Grotesque
  Guardians`; Branda and Eldric as `Royal Titans`; the Blue, Eclipse and Blood Moons as `Moons of Peril`; Brutus and
  Demonic Brutus as `Brutus`; the Doom of Mokhaiotl, shielded or burrowed, as `Doom of Mokhaiotl`; the Hueycoatl, its
  tail and its body as `The Hueycoatl`; the Crystalline Hunllef as `the Gauntlet`, the Corrupted Hunllef as `the
  Corrupted Gauntlet`. Inside either Gauntlet (11/10/2026, Jace: "The Gauntlet and the Corrupted Gauntlet are bosses"),
  the whole run is its label, the preparation too, by the instance's region (not the lobby in Prifddinas the two share).

Those fought in an instance keep their labels there (11/09/2026), and a boss fight comes first wherever it is (Jad in the
Fight Caves is `TzTok-Jad`, Zuk in the Inferno `TzKal-Zuk`, Sol Heredit in the Colosseum `Sol Heredit`, then the
minigame again a minute after the last hit; Olm in the Chambers is the raid: Olm isn't on the list).

The minigames (`ACTIVITY_MINIGAMES`, 11/09/2026): Barbarian Assault, Barracuda Trials (11/10/2026), Blast Furnace, Brimhaven Agility Arena, Castle
Wars, Clan Wars, Emir's Arena, Fishing Trawler, Giants' Foundry, Guardians of the Rift, Hallowed Sepulchre, Last Man
Standing, Mage Training Arena, Nightmare Zone, Pest Control, Pyramid Plunder, Rogues' Den, Sorceress's Garden, Soul
Wars, Temple Trekking, Tempoross, Tithe Farm, Trouble Brewing, Volcanic Mine, Wintertodt, Zalcano, the Colosseum, the
Fight Caves, the Fight Pits, the Inferno. The plugin tells a raid or a minigame by RuneLite's own Discord plugin's
region ids (`DiscordGameEventType`), less its rat pits and games room, and Barracuda Trials, Sailing's obstacle courses
at sea, which have no region there, by the game's own in-trial flag (`VarbitID.SAILING_BT_IN_TRIAL` not 0, as the
Sailing plugin reads it; the plugin's `Activity.TRIALS`). Sailing's bosses, the Shellbane gryphon and the Mad Angel, are
bosses like the rest; its other work (courier and bounty tasks, charting, salvaging, trawling) is skilling Sailing. Tempoross, Wintertodt and Zalcano, which it and the
hiscores count as bosses, are minigames here (11/10/2026); their kills still pop on the Array as any boss's do (below,
"The Array's events"). The PvP minigames (Last Man Standing, Castle Wars, Clan Wars, Soul Wars, the Fight Pits, Emir's
Arena) are minigames like the rest since 11/10/2026 (Jace: "they are just minigames"). relay-py's tests check the
plugin's, the Worker's and the Python relay's lists (skills, bosses, raids, minigames) match.

The plugin sends it as following sends `where` (two minutes behind, at most once a minute, the same again every 3
minutes; `{"activity": null}` at once on going anywhere dangerous, and when it's switched off; then
nothing till two minutes clear of it). In the Wilderness (11/10/2026), only with the plugin's "In the Wilderness too"
on, since the player's already chosen to transmit there: then `activity` goes from there as anywhere else, two minutes
behind, while `where` (and its world) and the stars stay off there whatever the setting. Never from a PvP, Deadman,
high-risk or Bounty Hunter world. Both relays take it the same way (`relay/src/game.ts`'s `gameActivity` and
channel.ts's `takeActivity`; relay-py's `game_activity` and `Channel.take_activity`):
- Anything not exactly one of those shapes (another key, a skill or boss not on the list, a different case) is ignored,
  and the rest of the message is taken as ever. `null` clears it whenever it comes.
- One every 50 seconds at most; one sooner is ignored (one ignored for its shape doesn't count).
- Dropped when the game socket closes, when the plugin sends `"off": true` or a `paused` that's a string, and on
  Cloudflare when the keeper gives the channel a new key or takes it back.
- Held in memory only, with when it came, never in storage (as `where`: the Directory's stored rows leave it out). Shown
  only on `GET /channels` (above), while the channel's live or its plugin's connected (11/15/2026) and on that list, for 240 seconds after it came (the same `WHERE_FRESH_SECONDS` / `--where-fresh-seconds`). Never to viewers or
  lookers, `GET /game`, the Array's events, the aether or the keeper's list; the channel's own desks get it, and `where`, only
  as `{"mine"}` (below, "Your year").

**The exact path** (no longer sent since 11/17/2026: the plugin keeps it in its own record, the outstation no longer keeps a year; what follows is how the relay still handles one from an older plugin) (11/10/2026, Jace: "your year" records the exact tile, privately; `docs/record.md`, "The exact
path"): with the plugin's "Record my exact path for my year" on (off to begin with, its own warning), the tile the
player's on goes as `{"game": {"here": {"x", "y", "plane", "world"}}}`, at once (not two minutes behind), when it
changes, at most one every 4 s while they move and once when they stop; placed as following places it (at sea, the
boat's tile; underground, the tile above; an instance where its template lies or at its entrance; Prifddinas where the
world map draws it; Zanaris as `{"x": 2368, "y": 4416}`); `{"here": null}` somewhere dangerous (following's rules), off
the map, and when it's switched off. Both relays (`gameHere`, channel.ts's `takeHere`; relay-py's `game_here`,
`Channel.take_here`):
- take it only on the game socket, exactly `{"x", "y", "plane", "world"}`: `x` a whole number from 960 up to (not
  including) 4096 and `y` from 2048 up to 4224 (a tile of the main map or its seas), or exactly Zanaris's; `plane` 0 to
  3 (`HERE_PLANES`); `world` 1 to 999 (`WORLD_RANGE`). Anything else is ignored, and the rest of the message taken as ever.
- take one every 2 s at most (`HERE_EVERY_MS` / `HERE_EVERY_S`; the rest ignored); `null` whenever it comes;
- pass each one taken at once to the channel's desks only, as `{"mine": {"here", "at"}}` (below, "Your year"), and
  `{"mine": {"here": null, "at"}}` when it's cleared, the plugin logs out (`"off": true`) or holds for the player's
  safety (`paused`), the game socket closes, or the keeper gives a new key or takes the channel back (only if a tile was
  passed on since);
- never keep it, in memory or in storage: never on GET /channels, GET /game, a viewer's, looker's, transmitter's or the
  game socket's lines, the Array or the aether; a desk that connects later gets none of it.

**Shooting stars** (11/08/2026): with the plugin's "Shooting stars I find" on, a crashed star the player saw goes as
`{"game": {"star": {...}}}`, for the relay's list of stars (below, "Shooting stars"). Never one of the game's fields: the
list of stars shows it, with the outstation that found it first.

**The read:** `GET /game/<channel>?code=<watch code>`, for a page while the outstation's dark:
- 200 `{"game": {...the whole state}, "at": <ms, when it last changed>, "connected": bool}`
- 404 `{"error": "no game state for that outstation"}` when there's none
- 403 `{"error": "wrong watch code"}` when the channel has a watch code and it isn't the one given, as watching would be
- 400 for a channel that can't be one, 405 for anything but `GET`

Anyone may read it (any origin). The Python relay's public side (the Funnel's port) allows the read, since it's what
viewers see anyway, and refuses the socket.

**What's kept, and for how long:** the state stays when the stream ends and when the plugin goes, so a page shows the
last of it while the player's away, until the plugin next changes it.
- On Cloudflare: in memory, and saved in the channel's storage at most once a minute while messages come (the first at once, then a minute after the last save), and when the game socket closes; a channel that's slept starts from what was saved, so a restart of the channel's object while the plugin's sending loses at most that minute. Forgotten when the keeper gives the channel a new key or takes it back.
- On the Python relay: in memory only, as everything there, while the relay runs. `--delay` holds the game's messages back too.

## The snapshot: the Plugin Hub's plugin (11/16/2026)

RuneLite's Plugin Hub took the live plugin as too much, too often (runelite/plugin-hub#20811: "An 'Update my page'
action and an hourly sync should be okay, as should matching Discord activity"). Its version keeps no socket: it posts.
Both relays (`relay/src/channel.ts`'s `postGame`, game.ts's `gamePresence`; relay-py's `Relay.game_post`,
`Channel.take_post`, `game_presence`).

    POST <relay>/game/<channel>?key=<key>&v=<the plugin's version>[&proof=1]      {"game": {...}}

- **When the plugin posts**: when the player presses **Update my page** in the ✼ side tab, hourly while they're logged
  in (60 minutes of being logged in since the last, as RuneProfile's sync), as `presence` changes (at most once a minute),
  and as they log out (`{"off": true}`). Never from the Wilderness, a PvP area or a PvP or Deadman world.
- **The body** is the socket's message (above, "The game"), its fields checked and kept the same way, the proof's
  figures read from it the same way ("Proving a name"); but a post's `where`, `activity`, `here` and `star` are never
  taken (only the whole plugin's socket sends those). A challenger's key ("Taking a name back") feeds only its own proof,
  as a proving socket's does.
- **A snapshot**: a post that carries `worn`, `inv` or `skills`. The relay keeps when the last one came (`snap`, ms):
  `GET /game` gives it as `"snap"`, the whole state someone just come gets has it beside `"at"`, and each snapshot goes
  on to seated viewers, lookers and desks as `{"game": {...what changed, "at", "snap"}}` even when nothing changed. The
  page says "updated 14 minutes ago" from it while no socket's connected.
- **What a snapshot clears** (`SNAP_CLEARS`, 11/16/2026): `world`, `vitals` and `prayers`, which only the whole plugin's
  socket sends, go to `null` with a snapshot when the relay still keeps them, so a page left with the socket's orbs or
  world drops them. The delve board's numbers (`delve`) stay as last sent.
- **Answers**: 204 taken; 400 not a `{"game"}` object; 403 a wrong or short key; 413 longer than 64 KB; 429 past 6 posts
  a minute for the channel (`GAME_POSTS_A_MINUTE`; wrong keys don't count), or (Cloudflare) too many wrong keys.
- **Heard from**: a post (but a logout) marks the plugin heard from for 70 minutes (`PRESENCE_FRESH_MS`; the Worker's
  `PRESENCE_FRESH_SECONDS`, relay.py's `--presence-fresh-seconds`, shorten it for tests); `{"off": true}`, by post or
  socket, ends it. `GET /channels`'s `game` is true while the socket's connected or the plugin's heard from (so a Hub
  player shows on the list and the globe), and `GET /game` adds `"seen"` (ms of the last post) while it's heard from.

**What they're doing, as Discord shows it** (`presence`). What RuneLite's own Discord plugin shows as rich presence,
never more (claude/outstation.md in the ghillie repository, "What RuneLite's Discord plugin shares"):

    {"presence": {"skill": "Woodcutting" | null, "area": "Woodcutting Guild" | null, "kind": "region" | null, "x": 1632, "y": 3488}}

- `skill`: the skill they've been gaining experience in (one of `ACTIVITY_SKILLS`), or null.
- `area`: the area by the Discord plugin's own name (one line, a letter or digit first, then letters, digits, spaces and
  `'.()&-`, 48 characters at most), or null; `kind` with it, one of `boss`, `city`, `dungeon`, `minigame`, `raid`,
  `region` (Discord's own groups), and null without it.
- `x`, `y`, only with an area, and both: where the globe stands the light, one fixed point of the area (the plugin's
  `Presence`: the region of it nearest its regions' middle, underground as the place above it; one off the map at its
  entrance, or none), each a whole number that's a multiple of 32 within the main map's bounds (`WHERE_X`, `WHERE_Y`),
  or Zanaris's `{"x": 2368, "y": 4416}`.
- Both null is "in game" (an area not on Discord's list, or anywhere dangerous: the plugin sends nothing more exact).
  `null` clears it, as do `{"off": true}`, a `paused` string and a new key.
- Kept with when it came (on Cloudflare in storage too, as a channel only posted to sleeps between posts), and shown as
  `presence` on `GET /channels` rows and `GET /game` while the plugin's heard from or the channel's live; otherwise null
  on the list and left out of the read. Taken from the socket too (the whole plugin posts it as the Hub's does).

## Kept for the page: the bank, the deathbank and the model (11/14/2026)

Too big for the game's fields, each sent over HTTP by the Outside plugin when the player's switched it on, kept in the channel's own storage, one of each (relay/src/keep.ts):

- `POST /keep/<channel>/bank?key=<key>`: `{"items": [[id, how many], ...], "tabs": [9 counts], "names": {"<id>": [name, price]}}`, the bank in its order, a placeholder as `[its item, 0]`, the tabs' counts as the game's BANK_TAB_1 to 9 (the main tab is what's left, at the end), at most 1,600 slots and 256 KB. Sent three ticks after the bank last changed, while "Bank" is on.
- `POST /keep/<channel>/model?key=<key>`: `{"v": [x, y, z, ...], "f": [a, b, c, ...], "c": [colour, ...]}`, the character's model as RuneProfile's exporter reads it: whole-number vertices in the game's units (y down), each face three vertices' places, each face's colour the game's packed HSL unlit (or -1, a textured face), the faces the game never draws left out; at most 20,000 vertices and 30,000 faces. Sent when "Character model" is switched on, and on `::outsidemodel`. Since 11/15/2026 (Jace: "draw ours as accurately to the game as possible"), each optional: `"g"`, each face's three corners as the game lit them (its packed HSL each; a flat face's one colour three times; a textured face's 7-bit lightnesses); `"a"`, each face's opacity (0-255); `"p"`, each face's draw priority; `"t"` and `"uv"`, each face's texture id (-1 none) and its corners' texture coordinates times 4096, as the client finds them from the face's texture triangle; `"tex"`, each texture the model uses as a PNG in base64 (the client's 128 x 128, 16 at most); `"b"`, the brightness the player has the game at. Since 11/15/2026 too, each optional: `"pet"`, the pet following them (a model of its own, the same fields but its own pet, `tex` and `b`; its textures go in the top's `tex`), and on either `"frames"`, a motion: `{"fps", "v": [each frame's vertices, x, y, z as little-endian 16-bit numbers in base64]}`, 60 frames at most, recorded on `::outsidemotion` (the next animation they do, start to end, or 3 s of them standing). At most 4 MB; the relay keeps a model in the CLIPS bucket (`keep/<channel>/model.json`), its storage only when it was kept.
- The still before (12/06/2026, after Jace's still was replaced by a Capture a still and nothing had kept the old one): each new model, or its removal, first copies the one it replaces to `keep/<channel>/model-before.json` (one, the last), and `GET /keep/<channel>/model` adds `"before": ms`, when that one was captured. `POST /keep/<channel>/stillback` (`Authorization: Bearer <token>`, an editing or tending token as the layout's, or `?key=`) swaps the two: 200 `{"at", "before"}` (the still now and the one kept before it, null after a removal), 404 when none is kept; it goes out as `{"kept": {"what": "model", "at"}}`, so pressing it again undoes it. The page's owner has it under the subject's form while arranging the file. Forgotten with the game's state.
- The motion library (11/15/2026, Jace: "build the motion library"): a motion is a model with its frames (and its pet's), kept under a name (1 to 24 lower-case letters, numbers, spaces, `-` or `_`), 8 a channel, one of the same name replaced: `POST /keep/<channel>/motion?key=&name=`, `GET /keep/<channel>/motion?name=&code=` (`{"motion", "name", "at"}`), `DELETE /keep/<channel>/motion?key=&name=`, and `GET /keep/<channel>/motions?code=` (`{"motions": [{"name", "at", "frames"}]}`, oldest first). Each in the CLIPS bucket (`keep/<channel>/motion/<name>.json`). A change goes out as `{"kept": {"what": "motion", "name", "at"}}`. The plugin's `::outsidemotion <name>` records one (no name: `idle` if they stood, `motion` if they did something); `::outsideforget <name>` takes one away. The one the page shows first (11/15/2026, Jace: "a static set of gear/animation of their choosing"): `POST /keep/<channel>/motions?key=&first=<name>` (`""`, the still model), given back as `"first"` with the list (null, never chosen: the page plays "idle" if there is one); the plugin's side tab sets it.
- `POST /keep/<channel>/deathbank?key=<key>` (11/16/2026, Jace: "show an open Deathbank like the Hespori deathbank on someone's profile"): `{"where": "Hespori", "locked": true, "items": [[id, how many], ...], "names": {"<id>": [name, price]}}`, the Item Retrieval Service's deathbank as the game showed it when they last looked in it: which one (the plugin's list, `Kept.DEATHBANKS`; "Unknown" for one not on it), whether its fee's unpaid, 1 to 200 items, none of them empty; at most 64 KB. Sent two ticks after its window last changed, while "Deathbank" is on; emptied, the plugin takes it away (DELETE). Also sent as a death makes one (11/16/2026, Jace: "make it fill in the moment they die too"), with `"from": "death"`: what they carried and wore as they fell less what they still have once they're back on their feet (the items kept on death), after the game's line "You have items stored in an item retrieval service" (which one by the place that line names, else the region they fell in); looking in it later replaces it with what the window shows.
- `GET /keep/<channel>/<what>?code=<watch code>`: `{"<what>": ..., "at"}`, 404 none. `DELETE /keep/<channel>/<what>?key=<key>`: taken away (the plugin does, when its switch goes off).
- A change goes to the channel's seated viewers, lookers and desks as `{"kept": {"what", "at"}}` (`"at": null`, taken away), and the page fetches it again. 24 uploads an hour in all, every kind together (`KEEP_AN_HOUR` × 2: the live view's motions and models share it). Forgotten with the game's state (a new key, the channel taken back). The Python relay doesn't keep them.

- The goal (11/17/2026, update 3): the item they're after, `{"id", "name", "model"?, "nomodel"?: true, "got"?: {"at": ms, "counts"?: {"kills": {name: n}, "clues": {tier: n}}}}`, `POST /keep/<channel>/goal` (DELETE takes it off), sent when it's set from the plugin's item search (the side tab's Set my goal item, or `::outsidegoal`) and again when the game's collection log line names it ("got", with the plugin's counts then), only with "Goal item" on. Its model is the item's own as the game draws it (its recolours and retextures); kept in the CLIPS bucket, as the model; 2 MB at most. The page works out how dry they are from the wiki's drop rates (ghillie's media/outside/drop-rates.json). Since 11/19/2026 (Cranky: "I'd like to have more than 1 goal item") the rest of their goals with it, `"more": [{"id", "name", "got"?}, ...]` (19 at most, each item once, none with a model), in the order the plugin keeps them: the goal at the top is the one they chose to show as its 3D model (the side tab's ◉ beside it), the page lists the rest under it, each with its dryness. An older plugin sends no `"more"`, and an older page reads only the goal at the top. Since 11/21/2026 (round nine) the page builds the goal's model itself from the game's own files (the fight replay's readers, through outside.wiki's `/_cache`) when the goal at the top comes without one (an older plugin kept most goals without it), so `"nomodel": true` on the goal at the top says the player chose none turning (the side tab's No 3D model, update 6): the page then shows its picture and builds nothing. Only `true`, and never beside a `"model"` (refused). A key of its own rather than `"model": false`, which the relay refuses, goal and all (a relay from before keeps the goal and drops the key). A goal kept by an older plugin with No 3D model chosen carries no flag, so its page builds one until that player's plugin sends the goal again.
- The collection log (update 7, 11/22/2026; Jace: "plan it for update 7", for players who don't use RuneProfile; round two the same day: sent as it's read): `POST /keep/<channel>/clog`, sent by the plugin with "Send my collection log" on (on to begin with since 11/23/2026; off to begin with before) as soon as it's read: a whole read when the player presses Outside in the log's header (the log's search pressed for them, as WikiSync's button does, so the game hands over every slot had), a minute apart at most; the chat's new slots three minutes apart at most, merged meanwhile (well under `KEEP_AN_HOUR` × 2, which every kind shares); never from the Wilderness, a PvP area or a PvP or Deadman world (held, and sent on leaving). Two forms (relay/src/keep.ts, `clogShape` and `clogMerge`):
  - a whole read: `{"read": ms, "count", "max" (the game's counts then), "tabs": [{"name", "pages": [{"name", "items": [ids]}]}], "names": {"<id>": name}, "had": [[id, how many], ...]}`, the tabs and pages as the game's cache lays the log out (Bosses, Raids, Clues, Minigames, Other; each page's name as the game has it, "All Pets" among them), each item as the log has it (its replacements applied). It replaces what's kept. At most 4,000 slots, 8 tabs, 400 pages, 600 items a page, 256 KB (about 63 KB for today's log).
  - slots to add, `{"add": [[id, how many], ...]}`: each slot the game's "New item added to your collection log" line names (its name matched to the log's own items, a name two items share left out), and a read that found fewer slots than the game's count (pages clicked through, no search), so it never takes slots off. Merged into what's kept (a slot already there keeps its count, `count` raised to the slots had); with nothing kept, kept as `{"had": [...]}` alone, with no pages.
  `GET /keep/<channel>/clog?code=` gives `{"clog": {...}, "at"}` (`"at"`: when it was last taken). The page (ghillie's outside.js, `logGet`) uses it for the collection log tab, the drop rates, the pets, the megarares and the goals counted got where RuneProfile has nothing for the name, or where it's newer than RuneProfile's last update. `DELETE` takes it away (the plugin does, when the switch goes off); forgotten with the game's state. The plugin's side tab says what the page has and when, or to press Outside while the game's count (`COLLECTION_COUNT`) is past it (kept on the player's RuneLite profile as `clogSynced` and `clogAt`).
- The encounter (11/15/2026): the last boss they fought, `{"name", "model"}` (the boss's name as the plugin's boss list has it, its model as a model's), `POST /keep/<channel>/encounter`, sent as a fight ends (20 s with no more of it), each boss at most once every 30 minutes, never from anywhere dangerous (following's rules) or a Wilderness boss, and only with "Character model" on. Kept in the CLIPS bucket, as the model.

- The live view (11/15/2026, Jace: "a static set of gear/animation of their choosing while also having the ability for the viewer to show the 'live view'"): `POST /keep/<channel>/live?key=&gear=<mark>` the model in the gear they wear now (sent a few seconds after the gear changes, at most every 20 s), `POST /keep/<channel>/livemotion?key=&gear=&anim=<id|idle>` a motion recorded in the background the first time each animation is seen in that gear (and them standing, "idle"); `GET /keep/<channel>/live`, `/livemotions` (`{"gear", "anims": [{"anim", "at", "frames"}]}`), `/livemotion?anim=`. 24 live motions at most, the oldest let go first; a new gear lets the old gear's all go. In the CLIPS bucket (`keep/<channel>/live/…`). Changes go out as `{"kept": {"what": "live" | "livemotion", "gear", …}}`. Never from anywhere dangerous.

- Effects and the ground (11/15/2026, Jace: "can you build the effects (spot animations) and the ground into the model viewer/capturer?"), on the player's model only (never its pet's), each optional and checked as a model's (relay/src/keep.ts):
  - `"fx"`: the effects on them at a still capture, at most 4, each a model (no frames) already in the player's space (raised by the spot animation's height). The client may merge them into the player's own model; the plugin keeps the player's own vertices apart (Kept.ownVertices).
  - `"frames": {"fx": {"m": {"<id>.<vertices>.<faces>": model, ...}, "f": [[{"k", "v"}, ...], ...]}}`: through a motion, each effect's model once under its key (8 at most), then each frame's effects there (4 at most), each its key and its vertices as a frame's are (16-bit, base64); one row a frame, an empty row for none.
  - `"ground"`: the tiles round them as the capture was made (with the plugin's "Ground under my model" on; never the live view's), a model of at most 6,000 faces in the player's model space (turned back by their orientation), its colours the game's lit HSL, a textured tile's corners lightnesses and its `t`/`uv`.

## The chat's !outside (12/03/2026)

Jace: RuneProfile's `!log nex` shows a player's kill count and what they've had from a boss, from the log they synced; "how do we do that for Outside?". A player types `!outside nex` in the game (`!outside missing nex` for what they haven't had yet, `!outside` alone for their whole log's count); each player who sees the line with Outside (and "Answer !outside in the chat" on, as it is to begin with) asks the relay for that page of the typer's collection log, as the plugin kept it (the clog above), and writes the answer over the line in their own chat, as RuneProfile's plugin does for `!log`: the page, how many of its slots they have, its kill counts and each item had as its icon. Its own command, not `!log`: RuneLite keeps one chat command a name (`ChatCommandManager`'s map), so a second plugin's `!log` would take RuneProfile's away from everyone who has both, and switching either off would take it from both (plugin: `LogCommand`; relay: `relay/src/log.ts`).

- `GET /log/<channel>?page=<words>`: `{"page", "tab", "items": [[id, how many], ...], "kc": [[label, n], ...], "at"}`: every slot of the page in the log's order (0 for one not had), and its kill counts (4 at most, the page's own name's first: `[["Nex KC", 123]]`); `"at"`, when the log was last taken. The page is found in the player's own log: its whole name, then a short name players use (`cox`, `tob`, `dks`, `cg`, `jad`, `pets`… log.ts's `ALIASES`, only for a page the log has), then the start of a name, then a whole word in one (several: the shortest name); letter case, "the", apostrophes and accents never matter. Its kill counts are the snapshot's `counts.kills` (the game's chat lines, as the plugin last sent them) whose names are the page's, or the page's with more after it (a raid's challenge, hard and expert modes), or those the game names otherwise (`KC_MORE`: the Dagannoth Kings' three, TzTok-Jad for the Fight Caves, TzKal-Zuk for the Inferno, the Lunar Chest for the Moons of Peril…); a clue tier's page, that tier's `counts.clues`. Wilderness bosses' counts are never kept, so their pages have none.
- `GET /log/<channel>`: `{"count", "max", "at"}`, the log's count as the game said it at the last read.
- **The kill a drop came from** (12/03/2026, Jace: "yes, go on with number 1"; no other plugin has the fight itself). A page's answer also has `"got": {"<id>": {"fight": <id>, "at": <its start, ms>, "kc"?: n}, ...}`: each slot had whose filling a recorded fight on the page holds (its `slots`, below: the game's "New item added to your collection log" line in it, matched to the log's item by name, in any case), the first such fight shown to anyone. Never one kept to themselves nor an unlisted one: the answer goes into a public chat. The plugin writes " at 1,198 kc" after that item's icon (" (recorded)" with no count) and "Watch the kills: Outside.wiki/<channel>" at the end; `!outside missing` names none.
- `GET /log/<channel>?replay=<words>` (`!outside replay [boss]`; "replay", since "last" and "fight" are pages' words: Last Man Standing, the Fight Caves): `{"replay": {"id", "name", "at", "ticks", "died", "kc"?, "slots": [[id, name], ...]}}`, the newest fight shown to anyone, or with words the newest whose label or foe they name (as a page is found: whole, a short name, the start, a word); `name` its label, else its foe; each slot it filled with its item (0: no item of that name in the log kept, or two). 404 `{"error": "No replays on this Outside page yet."}`, or `No replay of "<words>" on this Outside page.` The plugin's line: "Nex  2:41 at 1,198 kc, 3 days ago  New: [icons]  Watch it: Outside.wiki/<channel>" ("died at 1:12" for a death).
- Refused, each with `{"error"}`, a line the plugin shows as it is in place of the typed one: 404 no page for the name, no collection log kept (or only the chat's slots, with no pages to look in: "press Outside at its top"), or no page by those words; 403 a friends-only page (its watch code is never asked: the answer goes into a public chat), or a page marked unproven (a name claimed by someone else and never proven would otherwise show their log under the player's own line).
- The plugin asks the home relay (`Attach.HOME`) for the channel of the line's sender as the game shows it (`channelName`; ours for a private message we sent), keeps each answer 30 s by its address (a line seen twice asks once), asks 30 a minute at most whoever types it, and asks nothing while "Send to my Outside page" is off. Each item's icon is reserved once with RuneLite's `ChatIconManager` (18 × 16, as RuneProfile draws them), its picture set when the item's image is loaded. Every word from the relay is escaped (`Text.escapeJagex`), so no tag in it draws.

## Emotes (11/14/2026)

A broadcaster's own emotes, uploaded from the outstation (settings ▸ emotes) or, since 11/16/2026, the Outside plugin's side tab (a picture pasted from the clipboard, sent as PNG), shown in that outstation's transmission chat only (never the aether), where `:name:` is the emote (relay/src/emotes.ts):

- `GET /emotes/<channel>?code=<watch code>`: `{"emotes": [{"name", "id", "ext", "size", "at"}]}`, oldest first.
- `GET /emotes/<channel>/<id>.<png|jpg|gif>`: the picture, straight from the CLIPS bucket (`emotes/<channel>/<id>.<ext>`), kept a year by browsers.
- `POST /emotes/<channel>?key=<key>&name=<name>`: the picture itself as the body; PNG, JPEG or GIF by its own first bytes; a name of 2 to 24 letters, numbers or `_`; one already of that name (whatever its case) replaced.
- `DELETE /emotes/<channel>/<name>?key=<key>`: taken away.
- At most 30 an outstation, each at most 256 KB, all at most 4 MB; 60 uploads an hour. A change goes to the channel's viewers, lookers and desks as `{"emotes": [the list]}`. The channel taken back takes its emotes with it. The Python relay doesn't keep them.

## Clips (11/06/2026)

An outstation with "put them on my Outside page" on (client/src/clipsup.rs) uploads the clips that saved themselves; the
player's Outside page shows them (ghillie's public/outside-portal.js, "recovered footage"). Both relays: the Worker
keeps the files in its R2 bucket `CLIPS` (relay/src/clips.ts; `npx wrangler r2 bucket create outside-clips` once),
relay-py in a folder (`--clips`, ~/Documents/ghillie portal/clips; "" takes none).

    POST   /clips/<channel>?key=<key>           multipart/form-data: meta (JSON), strip (image/jpeg), clip (video/mp4)
                                                201 {"id"}; 403 wrong key; 413 over 8 MB (the strip 256 KB, the still 16 KB);
                                                415 not an .mp4 or not a JPEG; 429 over 30 an hour
    GET    /clips/<channel>?code=<watch code>   {"clips": [Clip, …]} newest first (403 without a friends-only channel's code)
    GET    /clips/<channel>/<id>.mp4            the clip: whole, or the Range asked for (206), cached for a year
    GET    /clips/<channel>/<id>.jpg            its flipbook
    DELETE /clips/<channel>/<id>?key=<key>      taken down (204)
    POST   /clips/<channel>/<id>?key=<key>&keep=1|0   kept for good, or let go again (200; 409 past 3 kept)
    GET    /admin/clips/<channel>               (the Worker, the keeper's token) the list, whatever the channel's code
    DELETE /admin/clips/<channel>/<id>          taken down

meta: `{"what": "pet vorki", "kind": "PET", "at": <unix s, the moment>, "dur": <s, at most 20>, "w", "h", "frames": <the
flipbook's frames>, "fps": <their rate>, "still": <a small JPEG, base64>}`. A Clip is the same with its `id` and `size`.
A clip's files have unguessable addresses (16 random bytes), so the Worker serves them straight from the bucket
without waking the channel. At most 20 a channel and 30 days each, the oldest going first; up to 3 more kept for good
(`kept: true`: never counted in the 20, never too old; listed first). Viewers, desks and lookers are told
`{"clip": Clip}` as one comes, `{"clip_gone": "<id>"}` as one goes and `{"clip_kept": {"id", "kept"}}` as one's kept
or let go. The page's copy (client/src/clip.rs,
page_copy): 12 s before the moment to 5 s after, at most 768 px wide, 1.5 Mbit/s; the still is the moment, 160 px wide;
the flipbook, the moment's 1.5 s before to 1 s after, at most 20 frames the still's size, one under another.

## Recorded fights (11/20/2026)

Encounter Recorder files (the Plugin Hub's plugin, by Mr Gnome) on a player's page, played back at
`outside.wiki/<name>/fight/<id>` (ghillie's claude/outstation.md, "Fight replays and trophies"). Only the Worker relay
keeps them (relay/src/fights.ts), in the `CLIPS` bucket (`fights/<channel>/<id>.jsonl.gz`), the list in the channel's
storage. Off unless the relay's `FIGHTS` var is "on" (every route below 404s `{"error": "fights aren't on here"}`).

The owner is whoever holds the page's key (`?key=`) or a tending token handed in with it (`POST /tend/<channel>`, "Tending
the page's chat from the page"), sent as `Authorization: Bearer <token>`: the link the plugin opens to the player's own
page carries one, so a player with only the plugin can put fights up from their page.

A trip (update 8, 11/23/2026): the Outside plugin records a boss's instance's kills each as its own recording, the next
begun as the last ends, and writes the trip into each one's header (`"trip": <id>, "tripNo": n`) and, on the recording
the trip ends with, `"tripEnd": <how>` into its end line (`left`, `died`, `logged out`...). An upload's meta carries it
as `"trip": {"id", "no", "end"?}` (the id 8 to 22 of `A-Za-z0-9_-`, no 1 to 999; anything else refuses the upload, 400),
and the Fight keeps it as given, so the page puts a trip's fights together as one card and plays them end to end. The
walk out after a trip's kills goes up too (its `end` "left"), so the trip plays whole.

    GET    /fights/<channel>?code=<watch code>  {"fights": [Fight, …] newest first, "history": [TimeEntry, …] oldest first,
                                                "owner": bool, "public_default": bool, "most": n, "days": n, "kept": n}: the
                                                ones shown to anyone and their times; the owner's, all of them (403
                                                without a friends-only page's code, unless the owner)
    GET    /fights/<channel>?with=<id>          the same, with that fight in it if it's unlisted (below), and its trip's
                                                other unlisted ones: the fight page's own read, so anyone with its link
                                                finds it
    POST   /fights/<channel>?bestshow=…         410 {"error"}: the switch is gone (12/03/2026, below)
    POST   /fights/<channel>                    the owner's: multipart/form-data: meta (JSON), fight (the recording, gzipped),
                                                and optionally moment (its scene moment) and moment_tick (below)
                                                201 {"fight": Fight}; 400 a moment with no tick to be found, or one past the
                                                fight's ticks; 403 not the owner; 413 over 8 MB (a moment over 3 MB); 415 not
                                                gzip, or its first line isn't Encounter Recorder's header, or the moment
                                                isn't one; 429 over 60 an hour (with Retry-After: the seconds until one of
                                                the hour's leaves it, also as "retry_after")
    GET    /fights/<channel>/<id>.jsonl.gz      the recording (404 for one kept to themselves, unless the owner; an
                                                unlisted one to anyone); a shown or unlisted one cached 5 minutes, any
                                                other never
    POST   /fights/<channel>/<id>?public=1|0|unlisted&featured=1|0&kept=1|0
                                                the owner's, any of the three: shown to anyone, kept to themselves or
                                                unlisted (below); the page's featured fight or not (one at a time: a new
                                                one takes the old one's place); kept for good or not (below). 200 {"id",
                                                "public", "unlisted": bool, "featured": bool, "kept": bool}; 400 none
                                                asked, public not one of the three, or kept=0 with featured=1; 409 keeping
                                                one past FIGHTS_KEPT ({"error", "kept", "most"}: let one go first)
    DELETE /fights/<channel>/<id>               the owner's: taken down (204), its moment with it
    POST   /fights/<channel>/<id>/moment?tick=<t>
                                                the owner's: the fight's scene moment, the body the file
                                                (application/octet-stream; the tick also as `X-Moment-Tick`); one a fight, a
                                                new one in the old one's place. 201 {"id", "moment": {"tick", "size", "at"}};
                                                400 no tick or one past the fight's `ticks`; 403 not the owner; 404 no such
                                                fight; 413 over 3 MB; 415 not a moment; 429 over 60 an hour
    GET    /fights/<channel>/<id>/moment.bin    the moment, to whoever may see the fight (as its recording: 404 for one
                                                kept to themselves unless the owner, an unlisted one to anyone; cached
                                                alike)
    DELETE /fights/<channel>/<id>/moment        the owner's: the moment taken away (204)

meta: `{"foe", "label", "at": <the recording's startedMs>, "ticks", "died": bool, "taken", "dealt", "public"?: bool or
"unlisted", "slots"?: [name, ...], "kc"?: n}`, each cleaned and bounded (`slots`, 12/03/2026: the collection log slots
the game said it added in the recording, "New item added to your collection log: <name>", at most 20 of 60 characters
each, repeats once; `kc`, the kill count the game gave with the first of them, else its last count line, a whole number
1 to 10,000,000; anything else left out; both for the chat's `!outside`, above); without `public` (or with anything else) a fight takes the relay's `FIGHTS_PUBLIC`
("0": kept to themselves). A Fight
is the same with its `id`, `size`, `public` and `up` (when it was put up, ms), and `moment: {"tick", "size", "at"}` once its
owner has kept one, and `"kept": true` once it's kept for good. The list also says which fight the page features: `"featured": <id>` (null when there's none, or it's
kept to themselves and the viewer isn't the owner), that entry marked `"featured": true`. At most `FIGHTS_MOST` (20) a page, the
oldest going first, each kept `FIGHTS_DAYS` (30; 0 for good).

**Unlisted (12/02/2026).** A third way besides shown to anyone and kept to themselves (`?public=unlisted`, or an upload's
meta `"public": "unlisted"`): anyone with the fight's link may open it, but it's listed for no one but its owner. Its
recording and its moment are served by its id to anyone (a friends-only page's code still asked for), cached as a shown
one's; the list leaves it out for anyone but the owner, whose list carries it as `"public": false, "unlisted": true`,
unless the request names it (`?with=<id>`: the fight page at `outside.wiki/<name>/fight/<id>`, and its `?embed=1` frame,
read the list that way), and then that fight and its trip's (or visit run's) other unlisted ones are in it; never one
kept to themselves. Featured, it's named only to its owner, `?with=` or not. Its times are in its owner's history only
(`"hidden": true`, as one kept to themselves), and it's never among the Array's fights. `?public=1` or `?public=0` ends
it. It's trimmed, kept for good and taken down as any other.

**Kept for good (11/21/2026).** Once every encounter goes up by itself, the player keeps the few they want: a fight
with `kept` is never trimmed by `FIGHTS_DAYS` and isn't counted against `FIGHTS_MOST`, at most `FIGHTS_KEPT` (12) a
page; keeping one more answers 409 with its reason (a lowered `FIGHTS_KEPT` lets go of none already kept, it only
refuses more). Featuring a fight keeps it (past the cap, featuring one not yet kept is refused alike); `kept=0` on the
featured fight unfeatures it too (the answer says `"featured": false`), rather than being refused. A featured fight from
before `kept` existed is spared by the trim all the same. Taking a kept fight down (`DELETE`) takes it down.

**A fight that filled a collection log slot (12/03/2026).** One with `slots` is spared by the trim as a kept one is
(never trimmed by `FIGHTS_DAYS`, not counted against `FIGHTS_MOST` nor `FIGHTS_KEPT`), so `!outside` can name the kill
each slot came from for good. A slot is filled once an account, so it's a few fights a page at most. Taken down, it's
gone as any other.

**Kill times (11/22/2026).** `POST /fights/<channel>/<id>?times=1` (the owner's), body `{"times": [FightTime, …]}` (at
most 8, 4 KB; `[]` for "read: the game gave none"), or `times` in an upload's meta: the game's own time lines the page
read from the recording, each `{"boss": name | null, "time": "1:48", "t": tick, "pb"?: "1:12", "best"?: true, "team"?:
"3 players"}`. 200 `{"id", "times"}`. The Fight carries them as `times`.

**The times' history (11/22/2026).** A page's kill times outlive its recordings: each one set (either way above) is
copied into a history of its own in the channel's storage, which the trim never touches. The list carries it as
`"history"`, oldest first: each a TimeEntry, `{"key": <the boss's key, as the page's bossKey>, "boss": <the line's
name, else the fight's label, else its foe>, "at": <its fight's start, ms>, "t", "time", "pb"?, "best"?, "team"?,
"id"?}`. `id` is its fight's only while that fight is on the page (and shown to this viewer): a fight trimmed (its days
up, or past the most) leaves its times without it, and the page shows those unlinked. Taken down (`DELETE`), a fight's
times go with it; the page taken down, all of it. A time is shown as its fight is: one kept to themselves is in the
owner's history only (marked `"hidden": true` there; an unlisted one's alike), and stays so once its fight's gone;
`?public=` carries over to its times. At most 2,000 a page, the oldest going first, but never a boss's best nor a time whose fight is still up. Fights
that had times before the history existed are copied in the first time the list is read.

**Each boss's best kept (11/22/2026).** The fight holding a boss's quickest time on file (per boss key, and per team
size when the time says one: a raid's) is never trimmed, isn't counted against `FIGHTS_MOST` nor `FIGHTS_KEPT`, and is
marked `"best": true` in the list, worked out by the relay from the fights' own times each time the list is read (never
stored; nothing the page sends sets it). Beaten, it's let go and rejoins the trim. Taken down, the next quickest still
up holds it. A tie goes to the earlier fight.

**A boss's best with the kept ones (11/22/2026 to 12/03/2026).** A switch, boss by boss, put its best's tile with the
kept ones at the top of the encounters (`?bestshow=`, the owner's list's `"best_shown"`, a best marked `"with_kept"`).
Gone (12/03/2026, Jace: "Yes you may remove the switch"): a best has its own place now, with its boss (below,
"Encounters organized"). `POST /fights/<channel>?bestshow=…` answers 410 `{"error": "a boss's best is shown with its boss
now: the switch is gone"}`, for a page from before; the lists carry neither `best_shown` nor `with_kept`, and the bosses
it kept are let go the next time the owner's list is read.

**Encounters organized (12/03/2026).** Jace: "now that we are keeping fights that showcase the players best time for
each boss, as well as fights that include a collection log item, do you think we should organize a player's recorded
encounters/kept moments on their pages and in the plugin?" A fight stays on a page for one of four reasons, each in the
list as it is: `kept` (the player's own pick, `FIGHTS_KEPT` at most), `featured` (one), `best` (a boss's quickest time on
file, worked out by the relay each read) and `slots` (it filled collection log slots, above). The last two grow with
the account, by themselves (a best for each boss and team size; a fight for each slot a recording caught), so the
encounters aren't one list in time order: each reason has its place, where it means something.

What the page shows (ghillie's side, as built 12/03/2026: its tools/release-kit/prototypes/outside-splash/fights.js,
"the views", and public/outside.js; nothing more is asked of the relay than the list as it is):

- **The encounters a view at a time**, on a row over the tiles: *latest* (the featured one, the kept for good, then
  every fight whose `up` is within the list's `days`, all of them when it's 0; newest first, a trip's kills one tile:
  the page as it was), *best times* (each `best` fight, by boss, each kill its own tile), *new in the log* (each fight
  with `slots`, newest first) and *all* (every fight on the list, newest first, trips one tile, with a box to narrow it
  to one boss: the game's own name in a kill time, else the foe, or a raid's label where the foe is several rooms).
  The row shows only when there's a best, a log slot, or a fight older than latest holds; a view only with something in
  it, its count the tiles it shows.
- **Marks on a tile** for why the page keeps it: "✼ best time" on a `best` one, and "new in the log: <the slots'
  names>" under one with `slots`; a trip's tile for any of its kills.
- **A boss's best with its boss** (entities slain): its panel's best time is a link that plays it from the kill's start
  (the fight from the TimeEntry in `history` whose `id` is its fight's); where the best timed's recording is gone, "best
  on the page" plays the quickest still up. The panel's switch for "with the kept ones" is gone (the relay refuses it,
  410).
- **A collection log slot's fight in the collection log**: an item had whose name (the log's names, any case, spaces
  single, as log.ts's slotKey) is in a fight's `slots` (the first such fight by `at`, as `!outside` names it; only what
  the viewer's list holds, so never one kept to themselves for anyone but the owner) is a link with ▸, its tooltip
  naming the kill, opened large in place among the encounters. `GET /log/<channel>?page=` answers the same per page
  (`got`), for a page that would rather ask.

The plugin's Encounters tab (12/03/2026) does the same with what's on the player's computer: one view at a time, chosen
from a dropdown with how many each holds: Recent (the newest 30 recordings, trips one card), Kept for good, Best times
(by boss) and Collection log (the fights that filled slots); a recording's card says "best time on your page" and "new in
your log: …" where the owner's list says so. The folder's size cap spares a best's and a log slot's recordings as it
spares a kept one's, and one the page keeps with no recording here is a card of its own ("on your page only").

**One upload with its moment (11/21/2026), for the plugin's automatic sends.** The upload may carry a `moment` part (a
file part: the same file as the moment route's, any version 1 to 9: the looping moments are version 2) and its tick as a
`moment_tick` part (or `moment_tick` in meta; without either, the `tick` in the moment's own meta, read from the file's
header). The moment is checked as the moment route checks it, and a bad one refuses the whole upload, so nothing is
half up; it isn't counted against the moments' hourly limit (it came with its fight). The separate moment route stays as
it is (the page's own capture, for fights from Encounter Recorder's files). The hourly limits are 60 fights and 60
moments a page (raised from 20 and 30 for the automatic sends: a raid splits into parts every 5,000 ticks, two or three
an hour, but a busy hour of short bosses can pass 40; one a minute still caps a key run away), each kept in the
channel's memory (a sleep forgets it, which only loosens it).

**The moment's picture (12/05/2026, update 10).** With a moment, the upload may also carry a `card` part: the moment as the
plugin drew it (MomentCard.java: from its kept camera, what happened written over it), turning once as a looping GIF of
400 by 210 (96 frames, 12.5 a second, a turn in 7.7 s; 48 if 96 came out past 4 MB; the camera brought in on the player and any new log slot's item on the ground; only the player's own items named, never other players' drops, when the moment says whose: its labels' `own`), or a still PNG of 1200 by 630; at most 4 MB. The relay keeps it beside the moment (`fights/<channel>/<id>.card.png`), marks the fight
`"card": {size, at, type?}` (type "gif" for the GIF) and serves it at `GET /fights/<channel>/<id>/card.gif` (or
`card.png`) to whoever may open the fight; the page's Discord post carries it as its own embed (so the GIF plays, the
link in `<>` so it isn't unfurled again) and outside.wiki's preview of the fight's link uses it as its picture. One that is neither,
or comes without a moment, is left out and never refuses the fight. A fight from an older plugin has
none; the relay can ask the `moment-card` workflow to draw one (tools/moment-card) once its `CARD_DISPATCH` is set.
Since 12/06/2026 the Discord post sends the picture with it as its own file (multipart, the embed's image
`attachment://card.gif`), so Discord keeps its own copy; the relay's goes after 7 days (fights.ts's `CARD_DAYS`) and
the fight's link preview then shows the player's card. Kept for good: a kept, featured or best fight's picture, and one a
post links to (`"linked": true`: one whose attaching failed). Every picture drawn before 12/06/2026 16:45 UTC (when
posts still linked ours) goes at once, kept, featured and best fights' aside, so those old posts lose their picture. The
moment and the picture are served `private, max-age=604800` (a week in that browser; the recording keeps its five
minutes).

The relay checks only the file's first line: other
players' names, other people's chat, exact XP and mouse presses are taken out by the page before it sends
(ghillie's strip.js). They go with the page when it's taken down (`DELETE /channels/<channel>`).

**The Outside plugin as a sender (11/21/2026, update 6; rewritten the same day for round two).** The plugin records
encounters itself (Encounter Recorder's recorder folded in: plugin/README.md, "Encounters"; its files in
`.runelite/plugin-data/outside/encounters`, format 6 with `"recorder": "outside"` in the header) and, with "Put each
encounter on my page" on (to begin with), sends each one as it ends, with the scene moment its own game drew round the
kill (ghillie's claude/outstation.md, "Encounters, round two"). All with the page's key, as the page does with a tending
token:

    GET    /fights/<channel>?key=<key>          when the Encounters tab's opened (or its Refresh): what's on the page (each
                                                id, public, kept, which is featured), public_default, kept (the most that
                                                may be kept: "N of 12 kept for good"), and a 404 whose error says "fights
                                                aren't on here" said as plainly as that. Also before a send whose last try
                                                went unanswered (below)
    POST   /fights/<channel>?key=<key>          each recording as it ends (by itself), or "Put on my page" (after a window
                                                saying what was taken out): multipart, meta (fights.js's put(): foe, label,
                                                at, ticks, died, taken, dealt, and public only where the player chose in
                                                the row before it went: without it the relay's public_default), fight
                                                ("fight.jsonl.gz", application/gzip: the recording stripped by EncounterStrip,
                                                strip.js's strip() in Java, byte for byte the same, gzipped with the length
                                                in the header's comment as packed files are), and, when it has one, moment
                                                ("moment.bin", application/octet-stream: the scene moment, version 2, at most
                                                2.9 MB) with moment_tick (its anchor's tick, as its own meta has it). The
                                                plugin refuses itself over 8 MB (the moment left off first). 201's fight.id
                                                is kept beside the file
    POST   /fights/<channel>/<id>?key=…&public=1|0      "shown to anyone" ticked or not, once it's up
    POST   /fights/<channel>/<id>?key=…&kept=1|0        "keep for good" ticked or not (409's error said in the tab)
    POST   /fights/<channel>/<id>?key=…&featured=1      "✼ feature it" (which keeps it)
    DELETE /fights/<channel>/<id>?key=…                 "take down" (after asking): off the page, its moment with it;
                                                the file stays, and the sender never puts it up again by itself
    POST   /tend/<channel>?key=<key>            "Open" on one kept to themselves: a tending token, the fight's page opened
                                                as outside.wiki/<channel>/fight/<id>#tend=<token>

**The sender** (EncounterQueue, its state in the folder's index.json beside each file, so it outlives the client): a
recording that ends while the switch is on is queued once it's packed (not one stopped for the Wilderness or PvP), its
moment built first on a thread of its own; then the oldest due goes, one at a time, only while the character it was
recorded on is logged in with a page. **429**: sent again exactly when its Retry-After says. **No answer** (out of reach,
the connection lost, the client closed mid-send): marked unsure, and before it's sent again the page's list is read and a
fight with the same `at` and `ticks` taken as it: **never twice**. Out of reach or a 5xx: 1, 2, 5, 10, 30 minutes, then
hourly. 404 "fights aren't on here": six hours. 403: held till the key's sorted. 400, 413, 415: not by itself again (Put
on my page still offers it). One taken down, or on the page already, is never queued again.

The relay needs nothing new for it: these are the routes above, the key as the owner; one upload carries the fight and its
moment, so nothing is half up. The plugin strips exactly as the page does, so a file put up either way is the same.

**Round three (11/21/2026): the same routes, three things more in what goes.** (ghillie's claude/outstation.md,
"Encounters, round three".)
- **A raid's parts as one upload.** A recording past 5,000 ticks is kept on the computer in parts (each part's header
  `"part": n, "follows": "<the part before's file>"`); only the last part is queued, and what goes is the parts joined
  (EncounterFiles.eachJoined): the first part's header only, each earlier part's end line left out, every later part's
  `t` counted on from the parts before (and its end line's `ticks`). A later part's starting state stays (it reads as a
  map loading). `at` and `ticks` in the meta, and the "never twice" check, are the joined recording's. A raid runs up to
  about 2 h 25 min before its joined file passes 8 MB gzipped (the Fractured Archive's 19-minute run, five players,
  1.06 MB stripped); past that it's refused by the plugin itself, as before (below: the call).
- **A `loot` line** in the recording (Outside's own kind; strip.js and EncounterStrip keep it as they keep any line):
  `{"t", "c", "e": "loot", "source", x, y, p, pl, sx, sy, lx, ly (where it came from: the chest or corpse the player last
  chose to open or loot, else the nearest thing named a chest, else the player), "at": "chest" | "corpse" | "player",
  "from": {"kind": "obj" | "npc", "id", "name"} (when known), "window": <interface> and "title" (a reward window's),
  "items": [{"id", "qty", "ge", "ha"}]}` (GE price and high alchemy value each, as RuneLite reads them).
- **`window` and `window_close` lines** (round five, 11/21/2026; Outside's own kinds, kept by strip.js and EncounterStrip,
  byte for byte: a window's `picture` is never searched for names, its `title` is): `{"t", "c", "e": "window", "n" (its
  number in the recording), "kind": "chest" | "burrow" | "chat", "group": <interface> (not for a chat line), "title",
  "items": [{"id", "qty", "ge", "ha"}], "claim": true (Doom's claim), "box": [x, y, w, h] and "canvas": [w, h] (where it
  was on the game's canvas), "picture": <base64 PNG of exactly that box as the client drew it>}`, and `{"t", "c", "e":
  "window_close", "n"}` when it went (its interface closed, a newer picture of the same window, or a chat line's next
  action, 2 to 10 ticks on). A reward chest each time it opens, Doom's burrow at every level and its claim, the pet's
  chat line; no picture of the inventory. 7 to 20 KB a picture.
- **`mark` lines** (round five): `{"t", "c", "e": "mark", "kind": "walk" | "act"}` with the tile walked to (x, y, p, pl,
  sx, sy, lx, ly), or for "act" `"target": {"k": "npc" | "player" | "me", "i"}` (whom, by index: never a name) or the
  object's or ground item's tile. Only which kind of click the game answered with its cross and where in the scene:
  never the cursor, never the option's words.
- **The moment's picture block** (MOMENT-FORMAT.md, flag bit 1): the loot's window as the player's client drew it, a
  PNG, after the motion block; the relay takes it as part of the moment (it checks only the magic and the version) and
  the 3 MB cap holds. Crash leftovers and Record now recordings go through the same queue.

**The scene moment** (11/21/2026; ghillie's claude/outstation.md, "Encounters on Outside: the night's design"): a moment
of a fight its owner kept, as coloured dots sampled from the replay's 3D scene at a tick, so the profile can show it
turning with no game files (ghillie's replay/3d/moment.js, which writes and reads it; since round two, version 2 loops
over a stretch of frames, and the Outside plugin writes it from the game's own scene: EncounterMoment and EncounterScene,
to ghillie's replay/3d/MOMENT-FORMAT.md, the whole format). Version 1's file is gzip of: `OMNT`, a
version byte (1), a flags byte, the meta's length (u16, little-endian), the dots' count (u32), the meta (JSON: `kind`
"outside-moment", `fight`, `tick`, `cycle`, `foes`, `label`, `at`, `made`, `plane`, `tile`, `camera` {yaw, pitch, zoom,
H}, `grid`, `spacing`, `core`, `reach`, `count`), then ten planes of a byte a dot in Morton order (x, y and z as
zigzagged steps from the dot before, low bytes then high; r, g and b as steps mod 256; the class: ground, scenery, a
player or NPC, an effect or item). About 200,000 dots, 0.6 MB. The relay checks only that it's gzip, starts `OMNT` and
has a version from 1 to 9; never a player's name in it (its foes are NPCs, named as the recording's are).

## An encounter's recap (12/05/2026)

Two or three plain sentences about one encounter, written by a small model on Cloudflare's Workers AI (relay/src/recap.ts,
its header says why it's built this way) from numbers Debrief's coach read from the recording
(jhmcubed/debrief, src/coach/coach.ts: the study page's "recap it" and the Outside MCP server's `recap_encounter`).

    POST /recap/<channel>/<id>[?code=<watch code>]   body {"facts": TickFacts}, 4 KB at most
         200 {"id", "recap", "facts": {"encounter", "ticks"}, "model", "cached": bool, "at"}
         400 facts that don't fit the fight (the error names which); 404 not an encounter this reader may see (as the
         fight page's ?with= list: shown, or unlisted with its link; never one kept to themselves, a glimpse, or a
         friends-only page's without its code); 405 anything but POST; 429 the fight's 3 sets of facts, or the relay's
         200 new recaps a day (UTC), used up; 502/503 the model gave nothing, or isn't there (wrangler dev)

TickFacts is exactly `{"v", "length", "kill_seconds", "died", "attacks", "specials", "lost_ticks", "no_target_ticks",
"lost_stretches": [{"from", "ticks", "phase"}] (3 at most), "weapon_swaps", "lost_after_swaps", "hits_taken",
"damage_taken", "damage_taken_unprotected", "biggest_hits": [{"t", "amount", "protected"}] (3 at most),
"protection_off_ticks", "phase_ticks": [n, ...] (12 at most)}`: whole numbers bounded by the fight's ticks (damage by a
million), booleans, `kill_seconds` seconds or null, `phase` a phase's number or null; `v` a coach version the relay
takes (1). No strings: nothing a reader sends reaches the model as words. `died` must be the fight's, `kill_seconds`
within 1.2 s of the game's kill time when the relay has one. The relay adds its own facts (`encounter`: the boss, the
kill time and count, the personal best, the page's earlier kills of the boss). A recap is kept in CLIPS
(`recaps/<channel>/<id>.json`, by the SHA-256 of the facts it was written from), served again to whoever sends the
same facts, and goes with its fight (trimmed or taken down).

## Your fights in your Discord (12/04/2026)

The page's owner pastes a Discord webhook into Edit my page and ticks which fights go to it: every fight (`all`),
personal bests (`best`), collection log slots (`slots`), fights kept for good (`kept`). The relay posts the fight's
outside.wiki link there, once each fight, and Discord unfurls it as the fight. Only a fight shown to anyone goes; never
one kept to themselves or unlisted. A personal best goes when the fight's times are read (an upload's meta, or the
owner's page's `?times=1`); the plugin doesn't read them itself yet. relay/src/discord.ts has the details.

    GET  /fights/<channel>?discord=1            (the owner's) {"discord": {"set", "all", "best", "slots", "kept", "broken"?, "posted"}}
    POST /fights/<channel>?discord=1            (the owner's) {"url"?, "all"?, "best"?, "slots"?, "kept"?}; "url": "" takes it away
    POST /fights/<channel>?discord=1&test=1     (the owner's) a test message now: {"ok": true}, or 502 with Discord's reason

Only `https://discord.com/api/webhooks/<id>/<token>` (and ptb., canary., discordapp.com) is taken. A webhook Discord
says is gone (401, 404) is let go, and `broken` says why until a new one is pasted.

**Several webhooks** (update 11, 12/05/2026): up to 5, each with its own ticks and its own once-each list. The answer
adds `"hooks": [{"short", "all", "best", "slots", "kept", "glimpses", "broken"?}]` in order (the first is the one the
top-level fields describe, as update 10's plugin and page read them); an address is sent back only shortened
(`discord.com/…5678/abcd…`), or whole as hook i's `"url"` with `&reveal=<i>` (the plugin's eye button).

    POST /fights/<channel>?discord=1            {"hooks": [{"url" | "keep": <i>, "all"?, "best"?, ...}]}: the whole list,
                                                 a webhook kept by its place without its address; without "hooks", the
                                                 first's alone (update 10), "url": "" taking it away and the next moving up
    POST /fights/<channel>?discord=1&test=1&hook=<i>   a test to webhook i (0 when left out)

## Alts under one page (update 11, 12/05/2026)

Each character keeps its own key and page. A main links its alts by a one-time code, never its key
(relay/src/link.ts; docs/hub-submission.md, "Update 11").

    POST   /link/<main>?key=<key>                      {"code", "until"}: 8 characters, 10 minutes, one use
    POST   /link/<alt>?key=<key>&code=<code>           the alt claims it: {"links"}; 404 a code that isn't one or ran out
    GET    /link/<channel>?key=<key>                   {"links": {"main"?: LinkTo, "alts": [LinkTo], "most": 10}}
    POST   /link/<main>?key=<key>&alt=<alt>&shown=1|0  the main shows the link on both pages, or keeps it to the two
    DELETE /link/<channel>/<other>?key=<key>           either side unlinks, at once

A LinkTo is `{"channel", "name", "shown", "at"}`, the name as the game showed it. At most 10 alts a main; an alt has
one main; a main can't be an alt, nor link itself. Links start private; GET /game adds `"alts": [{channel, name}]` (a
main's shown ones) or `"main": {channel, name}` (an alt's, when shown). A code is kept as its SHA-256 in the Directory
beside its main till it's taken or runs out; an alt's channel allows 5 wrong codes in 10 minutes.

## Your year (11/10/2026)

A year of the player's own travels and activity, recorded by the Outside plugin (by the outstation's app till v0.2.0), kept on the relay **encrypted with a key only
their own computers hold**, and a public summary they may choose to post. The design, with the exact format the page
must match: `docs/record.md`. Both relays: the Worker in a Durable Object of its own per channel (`Records`,
relay/src/record.ts; binding `RECORD`, migration `v3`), relay-py in a folder (`--records`, ~/Documents/ghillie
portal/records; "" keeps none).

**The owner's own feed, to the desk only** (the outstation's app kept a year from it till v0.2.0, and throws it away
since; the relay still sends it, and the protocol tests read the owner's events through it). The relay passes the channel's own following square, activity and Array
events to its desk sockets (the app's chat window: only the station key opens one), live or dark, with or without a
watch code, and to nothing else (no viewer, looker, transmitter, game socket, GET /game or the aether; GET /channels is
as it was):

    {"mine": {"where": {"x", "y"[, "world"]} | null, "at": <ms>}}      each one the relay takes (one every 50 s), null when dropped
    {"mine": {"activity": <label> | null, "at": <ms>}}                  the same
    {"mine": {"event": {"kind", …}, "at": <ms>}}                         each Array event of a field report (array.ts's arrayEvents)
    {"mine": {"here": {"x", "y", "plane", "world"} | null, "at": <ms>}}   the exact path (below), each one taken (one every 2 s), never kept

`at` is the relay's time of taking it, the same for every desk of the channel. A desk that connects gets the `where` and
`activity` held now, with their own `at` (never a `here`: none is held). Live and dark are the status line's `live`, as ever.

**The record** (ciphertext only: a body must start with the format byte, 1, and be at least 30 bytes; a plaintext one is
refused):

    POST   /record/<channel>/token?key=<key>   {"read": <token>, "write": <token>}   204; 400 not two 43-character
                                               base64url tokens; 403 wrong key; 409 past 4 pairs. Only their SHA-256 kept.
    PUT    /record/<channel>/<id>?key=<key>    a sealed chunk (application/octet-stream), <id> 22 base64url characters
                                               201 {"id", "at", "size"}; 413 over 256 KB; 415 not sealed; 429 over 240 an
                                               hour; 507 past 2,000 chunks or 32 MB
    DELETE /record/<channel>/<id>?key=<key>    204; 404 no such chunk
    DELETE /record/<channel>?key=<key>         204: every chunk, every token pair and the public summary
    GET    /record/<channel>                   Authorization: Bearer <read token>
                                               {"chunks": [{"id", "at", "size"}, …] in id order, "bytes"}; 403 otherwise
    GET    /record/<channel>?data=1[&after=<id>]   the same, each chunk with "data" (base64), up to 4 MB of data, and
                                               "next" (the id to go after, or null at the end)

A chunk not uploaded again in 400 days goes. Any origin may read (CORS `*`, `OPTIONS` answered). The keeper taking a
channel back (DELETE /admin/channels/<channel>, the Worker) deletes its record and summary too; a new key from the
keeper leaves them as they are.

**The public summary**, a fixed shape checked part by part (`docs/record.md`, "The public summary"), stored as checked
(its parts in their order, numbers whole), at most 5 MB. Its parts: `v`, `tz`, `range`, `totals`, `days`, `heat`, `paths`,
`activities`, `hours`, `places`, `moments`, `log`, `replay` (`log`, the log diary: up to 2,000
`{"name"?, "t"?, "x"?, "y"?, "act"?, "clip"?}`, its place at the heat's own cell size or 128; `tz`, `days` and the heat cells' and paths' `act` since 11/10/2026;
and, for the exact path, `heat` as `{"cell": 8|16|32|64|128, "cells"}` with each cell's middle, and steps in paths and
the replay at any tile):

    PUT    /year/<channel>?key=<key>, or Authorization: Bearer <write token>   200 {"year", "at"}; 400 {"error"} naming the
                                               part; 403; 413
    GET    /year/<channel>                     anyone: 200 {"year", "at"}; 404 none posted
    DELETE /year/<channel>  (as PUT)           204

## Messages between outstations (11/06/2026)

One outstation's window to another's, through the relay, never on either stream (the client's chat tabs: ui.rs, Thread).
On the desk socket, both relays:

    → {"dm": {"to": "<channel>", "text": "..."}}            from a desk only (a viewer's is ignored)
    ← {"dm_sent": {"to", "text", "at", "held"}}              held: their outstation's closed, the relay keeps it for them
    ← {"dm_failed": {"to", "text", "why"}}                   no such outstation on this relay, your own, or past 20 a minute
    ← {"dm": {"from": "<channel>", "name": "<their chat name>", "text", "at"}}   to the other outstation's desks

`at` in ms. A message for an outstation with no desk connected is held, at most 20 and 7 days each, and handed over as its
desk next connects. Both outstations must be on the same relay.

## The aether (11/07/2026)

**Only pages talk (12/06/2026, ghillie: "visitors without a page can only read").** A visitor's socket hears the room
and is told `{"aether_read_only": true}`; anything it sends is answered the same and goes nowhere. A visitor who brings
their page's key (as below) is in as their page and talks. A line with a word the ASCII maker turns away is answered
`{"aether_refused": why}` and never shown. A page's line carries the title it wears (`"title": {"name", "place"}`, Badges,
below). When a page's drought breaks, its channel adds one line `from: "drought"` ("the drought broke over <page>: <item>
at <x>x rate"); a page's socket may cheer it once with `{"gz": <line id>}`, and everyone hears `{"aether_gz": {"id",
"n"}}` (a line's `gz` is its count).

One room for every outstation and every visitor on the relay, as IRC's channels were (Jace: "a global chat… seeing people
spam ascii art and stuff. reminds me of IRC and AOL Instant Messenger. i want this to feel like a real network people are
joining"). Both relays: the Worker's `relay/src/aether.ts`, one Durable Object for the whole relay; relay-py's `Aether`
and `Relay.aether_socket`. Outside shows it as a tab beside a transmission's chat, the client as a tab of its own
(client/src/aether.rs).

    ws(s)://<relay>/aether?read=1&device=<random id>                      a reader, no name (12/06/2026)
    ws(s)://<relay>/aether?name=<name>&device=<random id>                 a visitor
    ws(s)://<relay>/aether?channel=<channel>&key=<key>&v=<its version>    an outstation, under its channel's name
    GET <relay>/aether                                                     the room before joining: {"lines", "here"}

**Joining.** With `channel` it's an outstation's socket; without, a visitor's.
- An outstation: its version and its key are checked as its desk's would be: 4026 for a client older than `MIN_CLIENT`
  (`--min-client`), then 4001 for a key under 8 characters, 4003 for the wrong one (on Cloudflare also for a channel
  nobody handed out; on the Python relay a key claims a channel nobody has, as a desk's does), and on Cloudflare 4029
  past 10 wrong keys a minute from one address. Its name in the room is its channel. A `channel` that can't be one
  ("The sockets", above) isn't upgraded: 400.
- A visitor: `name`, with its runs of spaces made one and its ends trimmed, must then be 1 to 20 letters, digits, spaces,
  `_`, `-` or `.`, ASCII only; `device` is the random id its page keeps, 8 to 64 printable characters with no spaces
  (what a ban holds on to). Either wrong: 4002. A name that's an outstation's, case and spaces aside ("Moss Fern" is
  `moss_fern`'s, or `mossfern`'s from before 11/16/2026), is refused with 4009, "that name belongs to an outstation": on
  Cloudflare any channel handed out (the Directory's list), on the Python relay any channel claimed. A visitor's `v=` is
  never looked at.
- **An outstation's owner, from a page** (11/18/2026, a friend: "in the aether i can't choose my username but that's how
  i'd like to go by in osrs related things"): `ws(s)://<relay>/aether?name=<name>&device=<id>&key=<key>`. On Cloudflare,
  when the name is an outstation's and `key` is that outstation's key, checked by its channel as its own socket's is
  (4001, 4003, 4029 as above), the visitor is in under the name as typed, as the outstation: its lines `from`
  `"outstation"`, its rate counted and its bans held as the channel's. Without `key`, 4009 as before. Outside's page
  asks for the key when it's turned away with 4009 and keeps it on that device (outside-portal.js, `aetherKeyAsk`). The
  Directory's `/taken` answers which channel the name is (`{"taken", "channel"}`), so an old flat channel's key is the
  one checked. (Not on the Python relay.)
- Banned (below, the keeper): 4033 "banned from the aether", a visitor by its device, an outstation by its channel.
- On Cloudflare, 1013 when the relay couldn't check the key or the name just then: try again.

**On joining** it hears `{"aether_so_far": [line, …]}`, the last 100 lines, oldest first, and then `{"aether_here": n}`.

**It sends** text, `{"say": text}`. Anything else is thrown away, and anything over 15,808 characters (a full line
with every character escaped) isn't read.
- A line may be several rows (ASCII art). Control characters are taken out, all but `\n` (C1's too, and the direction
  and zero-width ones); each row is cut to 80 characters and its trailing spaces trimmed (its leading spaces stay, for
  the art's shape); empty rows at the start and the end are dropped; and the first 32 rows are kept (12 until
  11/19/2026). So a line is at most 2,560 characters, the newlines between its rows aside. Characters are code points.
  A row over 80 is cut, not refused, and a 33rd row and on are left out.
- A line that's empty after that is ignored, and isn't counted.
- At most one line every 2 s and 15 a minute, counted for the socket and for whoever it is (a visitor's device, an
  outstation's channel), so opening another socket or reconnecting doesn't start the count again. Past either, the line
  goes nowhere, and only that socket hears `{"aether_slow": s}`: the seconds to wait, rounded up to a tenth.

**Everyone in the room hears:**
- `{"aether": {"id", "name", "text", "from", "at"}}`: a line, its sender included. `id` goes up with each line; `from` is
  `"outstation"` or `"visitor"`; `at` in ms. Never a device or a key. An outstation's line (one sent with its page's key:
  its own socket's, or its owner's from a page) adds `"page"`, its channel (11/22/2026, Jace: the lime star "in the
  aether and register"): Outside marks its name with the ✼ and links it to that page, as it marks a proven note in the
  register. Lines kept from before have none; the page then works it out from the name.
- `{"aether_here": n}`: how many are here, each visitor's device and each outstation counted once, however many sockets
  it has open. Sent to everyone as it changes, at most once every 2 s (a change in between waits its turn); whoever's
  just come hears it at once.
- `{"aether_unsay": id}`: a line the keeper's taken back (below).

Nothing an aether socket sends reaches any channel, and nothing from a channel (its chat, its desk, its viewers) reaches
the aether. The Python relay's `--delay` doesn't hold it back.

**The read:** `GET /aether` answers `{"lines": [the last 30, as above], "here": n}`, for a page to show the room before
it joins. Anyone may read it (any origin), and it may be cached for 5 s (`Cache-Control: public, max-age=5`). 405 for
anything but `GET`.

**What's kept:** the last 100 lines, each with who wrote it (for the keeper), and the bans.
- On Cloudflare: in memory, and in the Aether object's storage as one row, written at most every 5 s while lines come
  (soon after the first, then 5 s after the last write) and when the room empties; the bans as they change. A restart
  of the object while lines come loses at most those 5 s. Each sender's count for the rate is in memory (a sleep
  forgets it, which only loosens it); each socket's own outlives a sleep.
- On the Python relay: in memory, as everything there, while the relay runs.

**The keeper** (`Authorization: Bearer <ADMIN_TOKEN>`; on the Python relay `--admin-token`, 16 characters at least,
without which they're all refused):
- `GET /admin/aether`: `{"lines": [{"id", "name", "text", "from", "at", "who"}, …], "bans": [{"who", "name", "at"}, …]}`.
  `who` is `"device:<id>"` for a visitor and `"channel:<channel>"` for an outstation.
- `POST /admin/aether/unsay` with `{"id"}`: the line taken back. Everyone hears `{"aether_unsay": id}`, and it's gone from
  what's kept (and from the read). Answers `{"unsaid": [id]}`, or 404 `{"error": "no such line in the aether"}`.
- `POST /admin/aether/ban` with `{"id"}`: whoever wrote that line is banned, a visitor by its device and an outstation by
  its channel. Every line of theirs still kept is taken back (each `{"aether_unsay": id}`), and their sockets are closed
  with 4033 "banned from the aether"; trying again is refused the same. Answers `{"banned": who, "unsaid": [ids]}`, or
  404 as above.
- `POST /admin/aether/unban` with `{"who"}` (as the list has it): let back in. Answers `{"bans": [...]}`, or 404
  `{"error": "nobody's banned by that"}`.
- 403 without the token, 405 for another method, 413 past 4 KB.

The Python relay's public side (the Funnel's port) lets visitors in and allows the read; it refuses an outstation's
socket and the keeper's routes, whatever key or token comes with them.

## The Array's events (11/08/2026)

(12/02/2026: a read may be up to 5 seconds behind: the Worker holds the whole feed that long and answers every `since` from it
with the Directory's own read, `relay/src/held.ts`.)

What's happening across the open outstations, for outside.wiki's front page, which shows every outstation in the Array
as a light and pops its icon with "+1" as one gets a kill, a level, a pet, a big drop, a collection log slot or a clue.
Both relays: the Worker's `relay/src/array.ts` (kept by the Directory, the object that answers `GET /channels`);
relay-py's `array_events` and `ArrayFeed`.

    GET <relay>/array/events                  the last 50 at most: {"events": [...], "next": <cursor>}
    GET <relay>/array/events?since=<cursor>   the ones after the cursor, 100 at most, oldest first
    GET <relay>/array/events?since=<cursor>&channel=<channel>
                                              (12/04/2026) only that channel's (compared without case), every one
                                              still kept after the cursor, in one read; "next" the newest id given,
                                              "channel" the one asked (lower case)

A page made friends only (a watch code set) takes the events it told while open off this feed and off `/globe` with it
(12/25/2026); opened to anyone again, they're back.

**The globe's one read** (12/04/2026, `relay/src/held.ts`): everything outside.wiki's globe reads on a timer, in one
request instead of five, so an open globe costs the Free plan's daily requests about a quarter of what it did:

    GET <relay>/globe?since=<cursor>[&stars=1][&almanac=1][&aether=1]
      {"channels", "pending", "events": {"events", "next"}, "stars", "almanac", "aether"}

`channels` and `pending` as `GET /channels`; `events` as `GET /array/events?since=` (without since, the last 50);
`stars` (the list), `almanac` and `aether` as `GET /stars`, `/almanac` and `/aether` answer, each only when asked (`null`
when the aether's object didn't answer). Held up to 5 seconds (the aether's part 10). A since that isn't a cursor: 400.
The old routes answer as before.

**An event** is `{"id", "at", "channel", "kind", ...}`: `id` (below, "The cursor"), `at` when the relay took it (ms),
`channel` the outstation's, and with each `kind` its own fields:

| kind | from | its fields |
|---|---|---|
| `"kill"` | a `KILL_COUNT` report | `boss`, `kc` (the kill count): any boss's name Dink gives, the minigames the hiscores count as bosses too (11/10/2026: Dink names them from the game's messages, `Wintertodt`, `Tempoross`, `Zalcano`, the Gauntlets as `Crystalline Hunllef` and `Corrupted Hunllef`) |
| `"level"` | a `LEVEL` report: one event for each skill it levelled | `skill`, `level` |
| `"pet"` | a `PET` report | `name`, if Dink gave one |
| `"loot"` | a `LOOT` report whose drop is worth 1,000,000 coins or more in all (less isn't one) | `name` (the drop's best item, by quantity × price; the first, in a tie), `value` (the drop's whole value) |
| `"clog"` | a `COLLECTION` report (a new collection log slot) | `name` (the item), if given |
| `"clue"` | a `CLUE` report | `tier`, `count` (how many of that tier), each if given |
| `"level"` | a snapshot (11/16/2026: the Hub's plugin's, `POST /game` with skills): one for each skill gone up since the last snapshot | `skill`, `level` (its new level) |
| `"quest"` | a snapshot: a quest in `quests.done` the last one lacked | `name` |
| `"diary"` | a snapshot: a diary tier done since the last | `tier` (easy, medium, hard or elite), `area` |
| `"ca"` | a snapshot: a combat achievements tier done since the last | `tier` (easy, medium, hard, elite, master or grandmaster) |
| `"clog"` | a snapshot: the collection log's count gone up, one for each slot | `name` where the game's chat named it, else `count` (the count it came to) |
| `"kill"` | a snapshot: a kill count gone up (`counts.kills`) | `boss`, `kc` (the count it came to) |
| `"clue"` | a snapshot: a clue count gone up (`counts.clues`) | `tier`, `count` |
| `"slayer"` | a snapshot: the slayer streak gone up (a task done) | `streak` |

A snapshot's events (array.ts's `snapshotEvents`, relay-py's `snapshot_events`) are against the last snapshot kept, each
part only when that one had it too (a first snapshot says nothing), at most 8 from one, while the plugin's heard from or
the channel's live, and listed; they come as late as the snapshot (pressed, or hourly), so each carries `"from":
"update"` and pages say so ("by the last update"). One the feed already holds from that channel, the same in every
field but the mark (a kill, a level or a clue Dink told as it happened), isn't added again (the feed's `has`).

They're made from the numbers each report carries (its `data`, above in "Dink": what `reportData` / `report_data` keep),
the same as the session's summary is, so a report that comes as a Dink post and one that comes over the transmit socket
count alike. Any other kind of report makes none, and nothing that names another player is in one (a drop's `source`
never is). A name is one line, 60 characters at most; a number is whole, 0 to 2⁵³ − 1 (one that isn't leaves its event,
or that one skill, out; a kill needs its boss and its count). Events are ordered as the reports came, a report's levels
in the order Dink gave them.

**The plugin's own reports** (11/15/2026, the plugin first): a player with no outstation has no Dink going through one,
so the Outside plugin posts its own to this route with `&from=plugin`, in Dink's shape (`type`, `content`, `extra`):
kill counts, collection log slots, pets and clues from the game's messages, levels from the stats, and a monster's
loot worth the plugin's "Drops worth at least" or more (plugin/src/main/java/wiki/outside/Reports.java); and since
11/15/2026 diary tiers (`ACHIEVEMENT_DIARY`), combat tasks (`COMBAT_ACHIEVEMENT`) and slayer tasks (`SLAYER`, its two
lines: the task, then the count and the points) from the game's messages as Dink reads them, and a quest (`QUEST`) when
the quest list read again finds it done (the first read of a session tells nothing). While the
outstation transmits, the relay drops them (204, nothing kept): Dink's come through it then, and nothing's told twice.

**Which reports count** (privacy): only those that reach the relay while their channel is **live** (transmitting), or
its plugin's connected (11/15/2026, the plugin first), and
**open** (handed out, with no watch code: the same test that puts it on `GET /channels`). A dark outstation's reports
with no plugin connected, and a watch-coded one's, never make an event, then or later. What the relay already refuses or ignores (the wrong key,
a kind not in `REPORTS`, the same Dink post twice) makes none either. On the Python relay with `--delay`, a report counts
as it reaches viewers, so one that comes in the delay's last moments before the outstation goes dark doesn't.

**The cursor:** `next` is what to send as `since` next time. It's an event's `id`, which only goes up: each is about the
moment the event came, in ms (one more than the last, when that's later), so ids keep going up when the relay (or the
Worker's object) starts again, and a cursor from before still works. Treat it as a number with no meaning of its own.
- With events in the answer, `next` is the last one's `id`.
- With none: `since` back (nothing new yet), or the newest `id` there is if `since` is past it. Without `since`, the
  newest `id` there is (or, before any event, the moment the feed began).
- So a page reads once without `since` for what's just happened, then with `since` set to each answer's `next`. Past 100
  new ones, `next` is the 100th's, and the next read has the rest.
- `since` must be digits, at most 2⁵³ − 1: anything else is 400 `{"error": "since is a cursor: an earlier read's next"}`.
  `since=` (empty) is the same as none.

**The limits:**
- One outstation adds 10 events a minute at most (counted over the last 60 s); past that, they're dropped, so one noisy
  plugin can't flood the feed. A report of three levels with room for one adds the first.
- The last 500 are kept, the oldest going first.

**The read:** anyone may read it (any origin: `Access-Control-Allow-Origin: *`), and it's never cached
(`Cache-Control: no-cache`). 405 for anything but `GET`. The Python relay's public side (the Funnel's port) allows it.

**What's kept:** the last 500 events, the newest `id` given, and when each outstation's events of the last minute came
(for the limit). On Cloudflare in the Directory's storage (since 11/10/2026: the key `array`, one value, written with
each report that adds an event and read back once each time the object wakes), so the feed, its ids and the limit
outlive the Directory's sleeps and deploys. (Before, it was kept in the Directory's memory only. That object holds no
sockets, so Cloudflare puts it to sleep about 10 seconds after its last request, and an event showed for those seconds
and was gone: seen live on 11/10/2026, a Giant Mole kill and a pet, with `GET /array/events` empty minutes later.) On
the Python relay in memory, while it runs: a restart starts it empty, and ids still go up.

**The keeper's backfill** (11/10/2026, Jace: his pet, lost to the Directory's sleeps that morning, put back on the
record): `POST /admin/array` with the keeper's token (`Authorization: Bearer <ADMIN_TOKEN>` on the Worker,
`--admin-token` on the Python relay; 403 without it, 405 for anything but `POST`), for a real event the feed lost:

    {"channel": "<channel>", "events": [{"kind": "pet", "name": "Baby mole", "at": 1794286233000}, ...]}

- Each event exactly as a report would have made it (the table above): one of the six kinds, only its own fields, each
  as the relay would have written it (a name one line of 60 characters at most, as it stands; a number whole, 0 to
  2⁵³ − 1; a kill's `boss` and `kc`, a level's `skill` and `level`, and a drop's `value` of 1,000,000 or more, needed),
  and `at`, when it happened (ms), not after now. 50 at most at once. Anything else is 400 `{"error"}`, naming the
  event and why, and nothing's added.
- Only for a channel handed out (404 otherwise) and on the open outstations' list, no watch code and not an invite
  waiting (409 otherwise): only such a channel's reports ever make events.
- Each goes in its place by `at`, after any event with the same time or earlier, with an `id` between its neighbours'
  (its own `at` when that fits), so the feed stays in `id` order and every cursor still works. One with no room there
  (its neighbours' ids one apart) gets a new `id` at the end, as an event that came now would, and keeps its own `at`:
  so the feed's `at`s aren't always in order, its `id`s always are. A page already past its place doesn't get it (it's
  history, not news); a read without `since`, or from a cursor before it, does.
- Not counted against the outstation's 10 a minute, and it doesn't use any of them. When the feed's full (500), none
  older than its oldest (it would go at once): 400.
- 200 `{"events": [...]}`: each as kept, with its `id` and `channel`. It's kept as the rest are (above).

**For tests:** `POST /test/forget` (204) puts the Worker's Directory to sleep as Cloudflare does, everything in its
memory gone, so a test can see what its storage brings back. Only with the Worker's `TEST_FORGET` var at `"1"` (never on
Cloudflare: without it the route is 404) and relay.py's `--test-forget` (where it forgets nothing: the process's memory
is the keeping). `tests/protocol_test.py`'s `Kept`, against either.

## The Array's fights (11/26/2026)

    GET <relay>/array/fights?limit=<1-60>[&boss=<key>]   (24 to begin with; boss: only that boss's fights, by the key
                                                          "bosses" gives, the counts all the same; 11/26/2026)
    {"fights": [{"channel", "name", "id", "foe", "label", "at", "up", "ticks", "died", "moment"?: {"tick"}, "time"?, "pb"?,
                 "trip"?: {"id", "no", "end"?}}, ...]   newest first by "up" (when it went up)
     "bosses": [{"boss", "key", "day", "week"}, ...]   the 12 busiest over the week (by label, else foe; bossKey)
     "day", "week"                                      every boss's, in all
     "days": 7, "since": <unix ms the counts are whole from>, "at": <now>,
     "every": [{"boss", "key", "n", "last"}, ...]}     (12/05/2026; not with ?boss=) every boss with an encounter still up on
                                                        an open page, however old, by key: "n" how many, "last" the newest's "up"

With ?boss= (12/05/2026) "fights" is that boss's every encounter still up on an open page, newest first (1,000 at most),
not only the week's; "limit" doesn't apply. A trimmed or taken-down one is gone from both.

Only fights shown to anyone (public), on the open list's pages (GET /channels: handed out, no watch code, not an invite waiting). "name" is the name as the game shows it, else the channel. "time"/"pb": the last kill time its page read, and whether the game called it a personal best. A fight's moment: GET /fights/<channel>/<id>/moment.bin; its page: outside.wiki/<channel>/fight/<id> (?trip=1 for the whole trip). 404 while the relay's FIGHTS switch is off; cache-control: public, max-age=60. The relay keeps it as each channel's fights change; nothing is gathered at a read, except the first read ever.


The keeper's moment (11/26/2026): `POST <relay>/admin/fights/<channel>/<id>/moment?tick=<t>` with the admin token, the
file as the owner's upload takes it, only for a fight that has no moment (409 otherwise); ghillie's `tools/post_moments.py`
(`Post missing moments.bat`) posts the ones made headlessly for fights whose plugin made none.

The keeper's trips (12/03/2026): `PUT <relay>/admin/trips/<channel>` `{"trips": [[fight id, …], …]}` with the admin token
puts fights sent before update 8 (which have no trip) into trips: each group, 2 to 999 of the page's fights of one foe and
in no trip yet, gets a new trip numbered by when each was fought, with no `end` (how it ended isn't known). It answers
`{"trips": [{id, fights}]}`; a fight named twice or of another foe 400, one not on the page 404, one in a trip already 409.
## The hiscores and kill history (12/05/2026)

Read from D1 (SQLite; `relay/src/sql.ts`, schema `relay/migrations/`), never from a Durable Object. Only encounters shown
to anyone on open pages (no watch code, not friends-only); never a glimpse, one kept to themselves or unlisted. Each
answer is cacheable for 60 s; off with the fights (404); no database, or D1 failing (its Free plan's day used), a 503.

    GET <relay>/hiscores
    {"bosses": [{"boss", "key", "fights", "kills", "players", "last"}, ...]}   every boss with an encounter, busiest first;
                                                                              kills: the fights not died in; last: unix ms

    GET <relay>/hiscores/<boss>[?team=<as the game said it>&limit=<1-100>]    (25 a team to begin with)
    {"boss", "rows": [{"rank", "channel", "name", "team", "seconds", "time", "fight", "at", "kills"}, ...]}
      each open page's fastest kill time the game gave for that boss (by bossKey; feedBoss's naming), fastest first,
      ranked within each team size ("solo", "3 players"; "" for a boss with none), ties sharing a rank. "fight" is the
      encounter it was in (GET /fights/<channel>/<fight>...), "kills" how many timed kills the page has of it. Times
      Outside measured itself (no game line) are never on it.

    GET <relay>/kills/<channel>[?limit=<1-100>&before=<unix ms>]              (50 to begin with)
    {"channel", "name", "kills": [{"id", "boss", "foe", "at", "ticks", "died", "kc", "time", "seconds", "pb", "slots",
                                   "trimmed"}, ...], "next"}
      a page's encounters, newest first by when they began: its best game time (null: none), whether that was a
      personal best, the collection log slots it added. A trimmed one (gone from the page for room) stays, "trimmed":
      true, and its link no longer opens. "next": pass as before= for the page after (null: the last). 404: no open page.

    POST <relay>/admin/sql/seed            (the keeper's token) every open page's shown encounters put in again:
    {"pages", "fights"}                    after the first deploy, or to mend it after D1 failed for a while

## Shooting stars (11/08/2026)

The crashed shooting stars the Outside plugins have found, for outside.wiki's globe, with the outstation that found each
first (11/09/2026, Jace: "not sure where you got the idea stars need to be anonymous"). Both
relays: the Worker's `relay/src/stars.ts` (kept by the Directory, the object that answers `GET /channels`), and
`game.ts`'s `gameStar`; relay-py's `game_star` and `StarList`.

    GET <relay>/stars        {"stars": [{"world", "x", "y", "site", "tier", "found", "seen", "by", "reports"}, ...]}

**The plugin** (with "Shooting stars I find" on; off to begin with) sends, on its game socket:
- `{"game": {"star": {"world", "x", "y", "tier"}}}`: a star it saw two minutes before. `world` the world it's on (1 to
  999, as `where`'s), `x` and `y` the middle of the 128-tile square of the main map it's in (as `where`'s; never
  Zanaris), `tier` its size, 1 to 9 (the crashed star's object: RuneLite's `STAR_SIZE_ONE_STAR` to
  `STAR_SIZE_NINE_STAR`, ids 41229 to 41020).
- `{"game": {"star": {"world", "x", "y", "gone": true}}}`: it was mined out while the player watched (not a hop or a
  new scene), two minutes before.
- Either with `"credit": true` (11/09/2026, Jace: opt-in): the player's switched "Name me as a star's finder" on, so
  the relay may name their outstation as the star's finder. Without it, the report is taken and counted as ever, but
  names nobody. `credit` that isn't `true` makes the whole `star` not its shape.
- Either with `"site"` (11/09/2026): its landing site's name, when the star's tile is one of the sites in Shooting Star
  Info's table (its `Location.java`, BSD 2-Clause, Copyright (c) 2022, Cute Rock; the plugin's `Sites.java`), less its
  Wilderness sites and Prifddinas's: 71 in all. The relays take only those names (`STAR_SITES`), each with the square
  it's in, and only in that square; a star elsewhere goes without one.
- At most one report of a star every 3 minutes (the newest of what's two minutes old), and only of a star seen from
  somewhere safe: never one lying in the Wilderness (Jace's decision, 11/09/2026: never reported), nor seen from it
  (whatever "In the Wilderness too" says), a PvP area or world, or Deadman (Ferox Enclave and the PvP minigames are safe, 11/10/2026). A star seen and gone within the two minutes is never told of.

**The relay** takes exactly those shapes (anything else in `star` is ignored, and the rest of the message taken as
ever), not from a message with `"off": true` or a `paused` that's a string, and keeps:
- one star for each world and square, however many told of it: several outstations telling of one star make one. Its
  finder (`by`) is the first of them whose report carried `"credit": true` and that's on the open outstations' list
  (handed out, no watch code, not an invite waiting to be taken up), or `null` while none is: an outstation that didn't
  ask for the credit, or a hidden one, is never named, only counted. `reports` is how many
  outstations have told of it. Its `site` is the first one told, or `null`.
- a lower or equal tier replaces the kept one's (and `seen`); a higher one is older news and is ignored. A star's only
  ever mined down.
- `gone` takes it off the list, and for 10 minutes after, a report of it (another outstation's, as late) doesn't bring
  it back.
- each star for 2 hours after it was first told of (`found`), however often it's seen since: about a star's life.
- 1,000 at most at once; past that, a new one's ignored.
- one outstation tells of 30 an hour at most (counted over the last hour, by channel, forgotten an hour after its last
  report); past that, its reports are ignored.

**The read** answers every star kept, by world, then `x`, then `y`: `world`, `x`, `y`, `site` (or `null`), `tier`,
`found` (when it was first told of, ms: two minutes or more after it was seen), `seen` (when its tier was last told
of), `by` (its finder's channel, or `null`) and `reports`. Anyone may read
it (any origin: `Access-Control-Allow-Origin: *`), it's never cached, and it's 405 for anything but `GET`. The Python
relay's public side (the Funnel's port) allows it.

**What's kept:** the stars, and for each the channels that told of it (for `reports`, and so one telling again isn't
counted twice), the gone ones for their 10 minutes, and when each outstation told of one in the last hour (for the
30). On Cloudflare in the Directory's storage (since 11/10/2026: the key `stars`, one value, written when a report
changes it or a star passes its two hours, and read back once each time the object wakes; the Cron Trigger's look every
5 minutes takes a star past its two hours out of storage, though nobody's read or told of one since). Before, it was in
the Directory's memory only, and that object sleeps about 10 seconds after its last request (above, "The Array's
events"). On the Python relay in memory, while it runs. `POST /test/forget` (above) shows it.

## The almanac (11/09/2026)

What the globe on outside.wiki shows of the game around the outstations: Jagex's game updates, the worlds (how many are
playing, and any league or deadman season on worlds of its own) and the market's day. The relay fetches each source
itself, on its own schedule, and every visitor reads the same copy, so no page ever asks Jagex or the Wiki (Jace's rule:
the Wiki is fed up with sites scraping it constantly; nothing heavy, fetched once and shared). Both relays: the Worker's
`relay/src/almanac.ts` (kept by the Directory, the object that answers `GET /channels`, refreshed by a Cron Trigger);
relay-py's `almanac.py` (refreshed by a task in the relay). The globe's side is ghillie's
`tools/release-kit/prototypes/outside-splash/almanac.js` (its `fromRelay`).

    GET <relay>/almanac         {"at", "updates", "worlds", "market", "sources"}
    GET <relay>/admin/almanac   the keeper's: each source's schedule and last error
    POST <relay>/admin/almanac  the keeper's: every source asked now, whatever its schedule (then the same)

**The answer**, with `at` when it was made (ms):
- `updates`: Jagex's newest news posts, newest first, 8 at most (one without a date last):
  `[{"id", "title", "url", "at", "category", "summary"}]`. `id` stays the same for the same post, fetch after fetch:
  the feed's `guid` (one line, 200 characters at most), else its link when that's on runescape.com, else its title,
  `@` and its `at` (`"<title>@null"` without a date); tell posts apart by it. `url` is the post's link only when it's on runescape.com (`https`
  or `http`), else `null`; `at` the post's date (ms) or `null`; `category` as the feed has it ("Game Updates",
  "Community", "Future Updates"…) or `null`; `summary` its description as one line of text, 200 characters at most (an
  ellipsis when cut), or `null`. Titles are one line, 140 at most.
- `worlds`: `{"players", "worlds", "at", "seasons", "list"}` (`seasons` always there: `[]` while none runs). `players` all the players on every world that's up, and
  `worlds` how many worlds are up; `at` when the list was fetched (ms). `seasons` (in this order, each only while it has
  a world): `[{"kind": "leagues" | "deadman", "name", "players", "worlds", "activity"}]`, `name` the same as `kind`,
  `activity` the commonest of its worlds' activity texts (between equals, the lowest world's) or `null`. Both are
  `SEASONAL` worlds (RuneLite's `WorldType`: "for leagues and seasonal deadman"): a league's those not flagged
  `DEADMAN`, deadman's those flagged it. The permanent deadman world (on the real list, 11/09/2026: world 345,
  "Deadman - Permanent", flagged `MEMBERS` and `DEADMAN` only) is never a season, nor any `BETA_WORLD`, `NOSAVE_MODE`
  or `TOURNAMENT` world. (No season ran on 11/09/2026: the real list's `seasons` was `[]`.)
  `list`: every world, by number, `{"world", "players", "region", "location", "activity", "types"}`: `players` `null`
  while it's down, `region` an ISO 3166 alpha-2 code from its location (`US`, `GB`, `AU`, `DE`, `BR`, `JP`, `SG`, `ZA`;
  `null` for one RuneLite doesn't know), `location` the list's own number for it, `activity` its one-line text (60
  characters at most, `""` for none) and `types` the names of its flags (below).
- `market`: the day's ticker, 10 at most: `[{"item", "at", "id", "price", "change", "volume", "value", "why"}]`. First the 6
  biggest moves on the day before (by the size of `change`, `"why": "mover"`), picked among the 200 items most traded
  in gp that day, then the 4 most traded in gp of the rest (`"why": "traded"`). `at` is the same on every line: when
  the prices are from, the start (UTC midnight, ms) of the Wiki's day they're the averages of (its `/24h` `timestamp`),
  not when the relay fetched them. It changes only when the Wiki's day does (about once a day, a day or two behind), so
  a page that keeps the last `at` it saw can tell a new market from the same one read again. `item` its name (`"item <id>"` when the
  Wiki has none), `id` the item's, `price` the day's average price in gp (the Wiki's high and low averages, each
  weighted by its volume), `change` in % on the day before's average, to one decimal (`null` for a traded item with no
  day before), `volume` how many traded in the day (high and low together), `value` price × volume, in gp.
- `sources`: `{"updates", "worlds", "market", "names"}`, each `{"at", "ok", "age_s"}`: `at` when it was last fetched
  well (ms, `null` for never), `ok` whether the last try was (`null` before any), `age_s` seconds since `at`. `market`
  also has `day`, the start of the Wiki's day its numbers are (ms, UTC midnight). `names` is the Wiki's item names.
- A part never fetched well is `null`. A source that fails keeps its last good part in the answer, with `ok` false and
  its `at` (so its age) as it was: one failing never takes the others down.

**The sources and their schedule** (the request counts: relay/README.md, "The almanac's sources"):
- **Jagex's news:** `https://secure.runescape.com/m=news/latest_news.rss?oldschool=true`, every 20 minutes. RSS 2.0, in
  the encoding its XML declaration names (Jagex's says ISO-8859-1, read as windows-1252, as browsers read that label;
  without one, UTF-8): each `<item>`'s `title`, `link`, `pubDate` (RFC 822), `category` and `description` (CDATA taken as it is, entities
  decoded, tags dropped). A feed that declares a DOCTYPE or an ENTITY is refused. The first 50 items are read.
- **The world list:** `https://oldschool.runescape.com/slr.ws?order=LPWM`, every 5 minutes. The game's own binary list,
  read as RuneLite read it (its http-service's `WorldsService`, until RuneLite 1.8.0): big-endian, a 4-byte length (of
  what follows; bytes past it are ignored: the real answer is always 30,000 bytes, zeros after the list), the worlds' count (2 bytes), then each world's number (2), its flags (4),
  its address and its activity (each ended by a 0 byte, Latin-1), its location (1) and its players (2, signed: -1 while
  it's down). The address isn't passed on. The flags' names and values are RuneLite's own (`runelite-api`'s
  `WorldType`, the same in the `http-api` 1.2.26 the client builds with): `MEMBERS` 1, `PVP` 1<<2, `BOUNTY` 1<<5,
  `PVP_ARENA` 1<<6, `SKILL_TOTAL` 1<<7, `QUEST_SPEEDRUNNING` 1<<8, `HIGH_RISK` 1<<10, `HARDCORE_MAIN` 1<<11,
  `LAST_MAN_STANDING` 1<<14, `BETA_WORLD` 1<<16, `LEGACY_ONLY` 1<<22, `EOC_ONLY` 1<<23, `NOSAVE_MODE` 1<<25,
  `TOURNAMENT` 1<<26, `FRESH_START_WORLD` 1<<27, `DEADMAN` 1<<29, `SEASONAL` 1<<30 (any other bit is ignored). The
  locations are RuneLite's `WorldRegion` (`http-api` 1.2.26): 0 US, 1 GB, 3 AU, 7 DE, 8 BR, 9 JP, 10 SG, 12 ZA. A list
  that's cut short, says another length than its size, or has no worlds (or more than 1,000) is refused whole.
- **The Wiki's prices:** `https://prices.runescape.wiki/api/v2/osrs/24h` and `/mapping`. The Wiki's page (RuneScape:
  Real-time Prices) asks every user of its API to move from `/api/v1/osrs` to `/api/v2/osrs` (v1 "may be removed in
  the future"; v2's averages may have two decimals), so the relay asks v2. `/24h` (`{"timestamp", "data": {id:
  {"avgHighPrice", "highPriceVolume", "avgLowPrice", "lowPriceVolume"}}}`) is a whole UTC day, the same all day (its
  `Expires` is the next UTC midnight): it's asked 15 minutes after UTC midnight and, while its `timestamp` is still the
  day kept, again each hour until the new day's there. The day before it (to measure the change against) is the day
  kept when it's the one before, so normally nothing more is asked; else `/24h?timestamp=<the day before>` once. Only
  `/24h` and `/mapping` are asked, never one item at a time. `/mapping` (`[{"id", "name", …}]`) once a day, for the
  names.

**Every request** carries the relay's own User-Agent, `outstation-relay/1.0 (the almanac for outside.wiki's globe:
fetched on a schedule and shared by every visitor; https://github.com/jhmcubed/outstation)`, the one thing the Wiki's
acceptable-use policy asks; nothing else goes with it: no visitor's address, header or anything a page sent. Each answer
is 8 MB at most; a request gives up after 15 seconds.

**Failures** back off: after a source's nth failure in a row, it's asked again after its usual wait doubled n − 1 times,
to a cap (the news: 20 minutes, then 40, 80, then every 2 hours; the world list: 5 minutes up to an hour; `/24h`: an hour
up to 6; `/mapping`: an hour up to a day). A good answer puts it back on its usual schedule.

**The read never asks a source,** with one exception: the first read when a source has never been tried (a cold start:
the Worker's first read after it's deployed, before the cron's first run; relay.py's first, if it comes before its own
schedule's first round) waits for one refresh, and every read that comes meanwhile waits for that same one. After that,
only the schedule asks: the Worker's Cron Trigger every 5 minutes (`wrangler.jsonc`, `triggers`), relay.py's task every
minute, each asking whichever sources are due (30 s early counts, so a cron that fires a moment early still takes the
world list every 5 minutes). Anyone may read it (any origin: `Access-Control-Allow-Origin: *`); a browser may keep an
answer a minute (`Cache-Control: public, max-age=60`). 405 for anything but `GET`. The Python relay's public side (the
Funnel's port) allows the read and refuses the keeper's routes, which need the keeper's token as `/admin/aether`'s do.

**What's kept:** on Cloudflare in the Directory's storage (so an eviction or a deploy doesn't ask anything again): the
answer's parts and each source's schedule (`alm:kept`), the Wiki's last two days of `/24h` reduced to each item's average
price and volume (`alm:latest`, `alm:before`), and the item names (`alm:names`). On the Python relay in memory, while it
runs. Nothing about any visitor is kept or sent.

**relay.py's switch:** `--almanac on` (the default: the real hosts), `--almanac off` (nothing fetched; `GET /almanac`
answers its shape, every part `null`), or an address, everything fetched under it at the real ones' paths (the tests'
server). The Worker's `ALMANAC_UPSTREAM` var is the same address (tests only; unset on Cloudflare).

**An example** (from the tests' fixtures, cut down):

```json
{"at": 1794201788313,
 "updates": [{"id": "https://secure.runescape.com/m=news/leagues-vi-out-now?oldschool=1",
              "title": "Leagues VI: Demonic Pacts — Out Now!",
              "url": "https://secure.runescape.com/m=news/leagues-vi-out-now?oldschool=1", "at": 1793880000000,
              "category": "Game Updates", "summary": "The sixth League is here. Unlock relics & regions…"}],
 "worlds": {"players": 9569, "worlds": 13, "at": 1794201788295,
            "seasons": [{"kind": "leagues", "name": "leagues", "players": 4500, "worlds": 3, "activity": "Leagues VI"},
                        {"kind": "deadman", "name": "deadman", "players": 900, "worlds": 1,
                         "activity": "Deadman: Annihilation"}],
            "list": [{"world": 301, "players": 1200, "region": "US", "location": 0, "activity": "Trade - Free",
                      "types": []},
                     {"world": 305, "players": 2000, "region": "US", "location": 0, "activity": "Leagues VI",
                      "types": ["MEMBERS", "SEASONAL"]},
                     {"world": 310, "players": null, "region": "ZA", "location": 12, "activity": "-",
                      "types": ["MEMBERS"]}]},
 "market": [{"item": "Nature rune", "at": 1794009600000, "id": 561, "price": 120, "change": 10.1, "volume": 10900000,
             "value": 1307900000, "why": "mover"},
            {"item": "Twisted bow", "at": 1794009600000, "id": 20997, "price": 1438888889, "change": 3.6, "volume": 45,
             "value": 64750000010, "why": "traded"}],
 "sources": {"updates": {"at": 1794201788307, "ok": true, "age_s": 0},
             "worlds": {"at": 1794201788295, "ok": true, "age_s": 0},
             "market": {"at": 1794201788310, "ok": true, "age_s": 0, "day": 1794009600000},
             "names": {"at": 1794201788309, "ok": true, "age_s": 0}}}
```

**What the globe reads of it** (almanac.js's `fromRelay`, ghillie's dd2b794): `market` whole (its "market" kind),
each of `updates` it hasn't had (its "update" kind: `title`, `url`, `at`, `summary`; told apart by `url` and `title`)
and `worlds` (its "worlds" kind: `players`, `worlds`, `at`, `seasons` as `[{kind, name, players, worlds}]`). The shape
is the one it was written for, with more beside it (`id`, `category`, `list`, `activity`, the market lines' `at`,
`value`, `why`, `sources`), which it can ignore. Stars aren't in the almanac: the globe reads `GET /stars` itself
("Shooting stars", above).

**What the globe should change to read it well** (none of it breaks today; it's in ghillie's repository):
1. Tell a new market from the same one by its `at`. In `fromRelay`, in place of `if (a.market) emit("market", a.market);`:
   `if (a.market && a.market.length && a.market[0].at !== marketAt) { marketAt = a.market[0].at; emit("market", a.market); }`
   with `var marketAt = null, worldsAt = null;` beside `almanacOff`; and the same for the worlds, by `a.worlds.at` (it
   changes every 5 minutes, as the list is fetched), in place of `if (a.worlds) emit("worlds", a.worlds);`:
   `if (a.worlds && a.worlds.at !== worldsAt) { worldsAt = a.worlds.at; emit("worlds", a.worlds); }`.
   login.js's market card says when the numbers are from with `ALM.marketAt` (when the page got them); `m.at` is when
   they're from (a whole UTC day).
2. Tell updates apart by `id` (`url` is `null` when the feed's link isn't on runescape.com, and two posts could share a
   title): `list("update").some(function (o) { return o.id === u.id; })` in place of the `url` and `title` test.
3. `fromRelay` is off unless the page has `?almanac=relay`, and turns itself off for the page's life after one failed
   read (`!r.ok`, or any network error). Once this relay is deployed: ask by default, and on a failure just wait for the
   next read (every 2 minutes, as now). A cold relay still answers 200 (every part `null`), never 404.
4. login.js sorts the ticker by the size of `change` and keeps 6, which drops the most-traded lines unless they moved
   most. Keep the relay's order (6 movers, then 4 most traded) or use `why`; `change` is `null` for a traded line with
   no day before (now shown as ▲0.0%).
5. A season's island is named from `name` ("leagues"); `activity` carries the worlds' own words ("Leagues VI"), if the
   island should say which.
6. `updates` are all of Jagex's news, every category; to show only game updates, filter on `category` ("Game Updates").
7. When a source's `ok` is `false` its part is older than usual; `age_s` says by how much, if the page wants to say so.
8. almanac.js's header still gives the old shape (`"worlds": {"players","worlds","at"}`): this section is the shape now.

## A page's one read (12/06/2026)

    GET <relay>/page/<channel>?w=<address>&w=<address>...   (at most 40)

What a profile asks the relay as it opens, in one request: each `w` is an address the page would have read itself
(`/keep/<channel>/<what>?…`, `/game/<channel>?…`, `/emotes/<channel>?…`, `/fights/<channel>?…`, `/clips/<channel>?…`,
`/proof/<channel>`, `/year/<channel>?…`, `/lookup/…` of that player), and the answer is
`{"answers": {"<address>": {"s": status, "h": headers, "b": body as text}}}`, each exactly what that address gives. An
address it doesn't take, or one whose body isn't text, is left out: the page asks it itself. The channel answers its part
in one Durable Object request, the year's object and the lookups' one each, so a visit costs one Worker request and
three Durable Object requests where it cost about 28 of each. Counted as one read by the rate limits. ghillie's
`public/outside-page-read.js` asks it as the page opens and hands each answer to the page's own read of that address.

## The lookups (11/10/2026)

Wise Old Man's and RuneProfile's records of a player, and the item and metric icons, asked by the relay when a page
reads them and kept, so a page never asks those hosts itself and many visitors looking at one player make one request
upstream (Jace, 11/10/2026: every per-visitor third-party call behind the relay, cached and shared, before asking Wise
Old Man and RuneProfile for keys). Both relays: the Worker's `relay/src/lookup.ts` (the rules) and `lookups.ts` (one
Durable Object for the relay, keeping what came in its storage); relay-py's `lookup.py` (in memory). The pages' side is
ghillie's `tools/release-kit/prototypes/outside-splash/` (almanac.js, station-menu.js, icons.js).

    GET <relay>/lookup/wom/<name>                 Wise Old Man's player      (api.wiseoldman.net/v2/players/<name>)
    GET <relay>/lookup/wom/<name>/achievements    its achievements           (…/achievements)
    GET <relay>/lookup/wom/<name>/gained          the week's gains           (…/gained?period=week)
        ?period=day|week|month|year               a period's                 (…/gained?period=)
        ?from=<moment>[&to=<moment>]              between two moments        (…/gained?startDate=&endDate=)
    GET <relay>/lookup/wom/<name>/timeline?metric=<metric>&period=… or &from=…[&to=…]
                                                  a metric over time         (…/snapshots/timeline?metric=&…)
    GET <relay>/lookup/wom/<name>/progress        achievements in progress   (…/achievements/progress)
    GET <relay>/lookup/wom/<name>/groups          its groups                 (…/groups)
    GET <relay>/lookup/rp/<name>                  RuneProfile's account      (api.runeprofile.com/v1/accounts/<name>)
    GET <relay>/lookup/rp/<name>/activities       its newest 20 activities   (…/activities?limit=20)
        ?limit=1-50, ?activityTypes=<a,b>, ?cursor=<its nextCursor>          (…/activities?limit=&activityTypes=&cursor=)
    GET <relay>/lookup/rp/<name>/skills, /quests, /diaries, /combat, /log
                                                  (…/skills, /quests, /achievement-diaries, /combat-achievements/tasks,
                                                   /collection-log)
    GET <relay>/icon/item/<id>.png                RuneLite's item icon       (static.runelite.net/cache/item/icon/<id>.png)
    GET <relay>/icon/metric/<metric>.png          Wise Old Man's metric icon (its GitHub's metrics_small, through jsDelivr)

Only these shapes are passed on (anything else: 404; anything but GET: 405). Of a page's query only the parameters
above are read; each is checked (a bad one: 404), and they go upstream in one order whatever order they came in, so the
same record is one record; anything else in the query is ignored and never sent. The Outside page's (ghillie.wiki)
added `progress`, `timeline`, gains by period or between two moments, RuneProfile's other parts and its activities by
page on 11/10/2026: a `<moment>` is what JavaScript's `toISOString` makes (`2026-11-01T07:00:00.000Z`), from 2010 on and
not after now; `to`, when given, after `from`; upstream the end is `to`, or now if that's sooner (a stretch still going
ends now), and without `to`, now. The record is kept by what was asked, so every visitor asking for the same stretch
shares it. `<name>` is one the game allows (1–12 of letters, digits, space, `_` and `-`), asked and kept as Wise Old Man
reads it: lower case, a run of spaces, `_` and `-` as one space (`Iron_Man` and `iron man` are one record). `<id>` is 1–6
digits (a leading 0 dropped), `<metric>` 1–40 of `a-z`, `0-9` and `_`. Every answer has `Access-Control-Allow-Origin: *`.

An icon, once fetched, is also kept in the clips' bucket (`icons/item/<id>.png`, `icons/metric/<metric>.png`;
12/06/2026) and the Worker answers it from there without waking the lookups' object (`Cache-Control: public,
max-age=604800`, no `X-Lookup-At`). A profile's bank asked for about 74 icons a visit, each a Durable Object request.

- **200**: the source's own body, as it sent it (a JSON source's checked to be JSON, an icon's to be a PNG), with
  `x-lookup-at` (when the relay fetched it, ms). Fresh for an hour (Wise Old Man's groups six; RuneProfile's newest
  activities half an hour, a later page by its cursor six hours; a stretch of gains or a timeline whose `to` is over an
  hour past, 30 days, since it can't change; an icon 30 days); the first read after that asks again. `Cache-Control: public, max-age=300` (an icon's
  `max-age=604800`). When it's past fresh and the source fails or is paused, the last good one is answered with
  `x-lookup-stale: 1` (`max-age=60`), for as long as it's kept.
- **404** `{"error": "not found"}`: the source hasn't the player (Wise Old Man's 404, RuneProfile's 400) or the icon;
  kept six hours (an icon's a day), `max-age=3600`.
- **503** `{"error": …}` with `Retry-After` (seconds) and `no-store`: not asked just now, with nothing kept: the
  source's minute is used up, it said to wait (its 429), or this record failed lately.

How it asks: each source has an allowance a minute across every visitor (Wise Old Man 15, or 80 with its API key, RuneProfile 20, each icon host
60); a 429 pauses that source for its `Retry-After` (a minute when it gives none; 10 minutes at most); reads of one
record while it's being asked wait for that one request; a record that fails waits a minute before it's asked again,
doubling with each failure in a row, to an hour. Every request carries the relay's User-Agent
(`outstation-relay/1.0 (lookups for outside.wiki and ghillie.wiki's Outside page: each player asked once and shared by
every visitor; https://github.com/jhmcubed/outstation)`) and nothing from the visitor.

Wise Old Man's API key (11/11/2026): the Worker's secret `WOM_API_KEY` (relay-py: the environment variable of the
same name). With it, each request to api.wiseoldman.net carries `x-api-key: <key>` (Wise Old Man's docs, "Rate Limits
& API Keys": 100 a minute and 20,000 a day for the key, instead of 20, 500 an hour and 3,000 a day for an address, which
Cloudflare's shared addresses were using up); the key goes to no other host, and never to a page.

Kept: the Worker in its object's storage (so a deploy or an eviction asks nothing again), a record dropped 14 days after
it was fetched (an icon 90), and 5,000 at most (the oldest fetched go first), by an alarm once a day; relay-py in memory
(a restart asks again; `--lookup off` answers every lookup 503). The tests: `relay/test/lookup_test.mts` and
`relay-py/test_lookup.py` (the rules, on a clock of their own), `tests/protocol_test.py`'s `Lookups` (both relays, the
sources served from `tests/fixtures/lookup`).

## Settling (11/08/2026; gone 11/10/2026)

From 11/08/2026 an outstation's owner could choose where it stood on outside.wiki's globe (its home: a place, beside
another outstation, or by default beside its inviter): the app traded its key for a one-time code (`POST /settle`), and
the globe page checked it (`GET /settle`) and settled with it (`POST /home`), once a week after the first. It went on
11/10/2026 (Jace's decision): the globe now shows on its land only real positions (the squares following gives, or a known
place for a boss, raid or minigame), and every other outstation gathers as a constellation at the receiver on the far
side, so a home has no use.

What's left, on both relays:
- `/settle/<channel>` and `/home/<channel>`, any method, answer 410 `{"error": "settling has gone: the globe now shows
  each outstation where it really is, or at the receiver"}`, with `Access-Control-Allow-Origin: *` and
  `Cache-Control: no-store`, and read nothing (relay.py reads and drops a body of 2 KB at most). An app built from the
  repository between 11/08/2026 and 11/10/2026 has the button (no release has: v0.1.2, the last, is from 11/06/2026),
  and shows the `error` as it is; without it, it would have read a 404 as "an older relay". relay.py answers it on its
  public side too.
- `GET /channels` has no `home`, and the keeper's `GET /admin/channels` no `home` or `homeAt`.
- Nothing about a home is kept. On the Worker, a channel's meta saved while settling was here may hold `home`,
  `homeAt` and `settle` (the code's SHA-256): they're dropped as the meta's read, and gone from storage at its next
  save. A row the Directory stored with a `home`: above, "The open outstations". relay.py kept it all in memory, so a
  restart cleared it.
- `SETTLE_CODE_SECONDS` (the Worker's) and `--settle-code-seconds` (relay.py's) are gone with it.

## Anomalies and requisitions (Cloudflare)

A friend's outstation reports something gone wrong (an anomaly) or asks for something (a requisition), only when they press "send to the listening post" (client/src/report.rs); the keeper reads them in his station's drawer.
- `POST /reports` with `{"kind": "anomaly" | "requisition", "name", "note", "log", "version", "channel", "key"}` (and `"windows"`, which the relay keeps if it's given; the client sends none): 201 `{"id"}`.
  - `log` is the station log with its keys, codes and webhook addresses already taken out by the client (`crash.rs`, `scrub`); a requisition sends none.
  - `channel` and `key` only from an outstation attached to this relay: when the key checks out, the report names the channel; otherwise its `channel` is `""` and only the typed `name` says who.
  - Refused: 400 with no note and no log, 413 past 64 KB, 429 past 5 an hour from one address.
- `GET /admin/reports` (the keeper): newest first, each `{"id", "kind", "at", "channel", "name", "note", "log", "version", "windows"}`.
- `DELETE /admin/reports/<id>`: read and done with.

At most 50 are kept, each for 30 days.

## A notice from the keeper (Cloudflare)

One line from the keeper that every friend's client shows in its chat, once (the relay moving, a newer version to get).
- `PUT /admin/notice` with `{"text"}` (one line, 300 characters at most): every desk connected now hears `{"notice": {"text", "at"}}` at once, and each desk that connects later hears it on connecting.
- `DELETE /admin/notice` takes it down: desks connected hear `{"notice": null}`.
- `GET /admin/notice`: `{"notice": {"text", "at"}}` or `{"notice": null}`.

The client shows a notice once, by its `at`, so a reconnect or a restart doesn't show it again. Viewers never get it.

## Supporters (12/03/2026)

A thanks mark on a page, for someone who chose to help pay for Outside's running costs. The keeper sets it by hand, only when the supporter has named their page and asked for it. It unlocks nothing: no feature, limit, room or speed differs for a page that has it, and the plugin never hears of it. RuneLite's Plugin Hub prohibits new plugins with "significant functionality locked behind paid external services", and Jagex's Fan Content Policy is non-commercial (ghillie's `claude/outside-launch.md`, "Supporters").
- `GET /proof/<channel>` carries it, while it lasts, as `{"proof", "supporter": {"since": "YYYY-MM-DD"}}`. Nothing else about it is ever shown: no amount, no tier, no provider.
- `PUT /admin/supporters/<channel>` with `{"since"?, "until"?}`: set. `since` is a day (today, in UTC, if left out; not a day still to come); `until` is epoch ms, or `null` for no end. A pledge that ended gets an `until`, and the mark leaves the page by itself then. Anything else in the body is refused (400, with why). Only for a channel handed out (404 otherwise).
- `DELETE /admin/supporters/<channel>`: taken off. Taking the name back (`DELETE /admin/channels/<channel>`), or its owner taking the page down, takes the mark with it.
- `GET /admin/supporters`: `{"supporters": [{"channel", "since", "until", "ended"}]}`, by name, those past their `until` marked `ended`. `GET /admin/supporters/<channel>`: `{"supporter": {"since", "until"} | null}`, as stored.

The mark lives on its channel (its meta); the Directory keeps the keeper's list beside it (`relay/src/support.ts`).

## Founders (12/03/2026)
The teal ✼, once the field researcher's mark, is the first 100 pages' (Goji Berries asked for "a founder/beta tester badge for early adopters"; Jace: "maybe the teal badge could be a founder badge? ... maybe the first 100 people?", then "yes build it, go with founder"). It comes by itself: nobody asks for it, and it's never bought. It unlocks nothing, as the supporter's doesn't.
- The order is when the relay first had each page (the Directory's row: a name handed out, or claimed). The first time the list is read it's made from every page there is then, oldest first (a tie by name); after that each new page takes the next number, until the hundredth.
- A number is kept for good. A name taken back leaves its place empty, and that number isn't given again; given out again later, the name is a new page, and takes the next number if any are left.
- `GET /proof/<channel>` carries it as `{"proof", "founder": {"no": 1-100, "since": "YYYY-MM-DD" | null, "for"?: "a line"}}`. The page shows the teal ✼ in the card's corner, left of the supporter's and the seal, its tip the number, the day and `for`.
- `PUT /admin/founders/<channel>` with `{"for": "a line" | null}`: the keeper's line of what they did. One line of plain words, 120 characters at most, its spaces made single; no `|`, `<`, `>` or control characters; `null` or blank for none. Only on a founder's page does it show.
- `DELETE /admin/founders/<channel>`: the line taken off; the number stays.
- `GET /admin/founders`: `{"founders": [{"no", "channel", "since"}], "most": 100}`, in number order (`channel` "" for a place left empty). `GET /admin/founders/<channel>`: the line as stored.
- `/admin/researchers` answers 410, pointing here.

The mark lives on its channel (its meta); the Directory keeps the keeper's list beside it (`relay/src/support.ts`).

## Badges (12/03/2026)

The player card's badges (ghillie's `prototypes/outside-splash/badges.js` draws them, each a ladder of the game's own
items, and sets where each rung starts) are kept by
the page's channel, so a badge once reached never drops: a fight let go, a goal changed, a drop at last or fewer kills
leave it where it was (Jace: "persistent and only able to be upgraded"). Each is worked out from what the relay already
has: nothing new is asked of the plugin, and nothing is bought (`relay/src/badges.ts`, its header for each):
- counted as it happens: `record` (each fight recorded), `fell` (each died in), `best` (each with a kill time the game
  called a personal best), `notes` (each note in the register), `year` (the distinct years a year was posted in, its
  `years` listing them);
- from the game's posts: `max` (every skill's real level 99, 24 skills), `cup` (total experience, every skill's
  together); `quest` (1: every quest done, none left in started or to do but miniquests; or, since 12/03/2026, the
  quest point cape, its hood or the trimmed cape (items 9813, 9814, 13068) in `worn` or `inv`: only the Wise Old Man
  sells it, to a player who'd done every quest, and it can't be traded, so a player a newer quest has taken it off can
  still reach the badge by carrying it once while their page updates), `diary` (1: every tier of all
  12 areas), `ca` (the combat achievement tier reached, 1 easy to 6 grandmaster, as the game's points), `caves` (1 a
  TzTok-Jad kill, 2 a TzKal-Zuk kill, from the kill counts), `clues` (every tier's clue counts together);
- from the collection log kept (`keep:clog`): `log` (the slots filled, the game's count), `pets` (its All Pets page),
  `champ` (1: the champion's cape had) and `quiver` (1: Dizana's quiver had, item 28947);
- `quiver` from the kill counts too (1: a Sol Heredit kill, the Fortis Colosseum done); `music` (1: every music track
  unlocked) from the plugin's `music` field, `[unlocked, needed]`, once it sends one (the plugin's update 9);
- every other cape held as the quest point cape is (12/04/2026, `HELD_CAPES`): in `worn` or `inv` while the page
  updates, any max cape gives `max` (a fire, infernal or Dizana's max cape its other badge too), a fire cape `caves` 1,
  an infernal cape `caves` 2, Dizana's quiver `quiver`, the champion's cape `champ`, the achievement diary cape or hood
  `diary`, the music cape or hood `music`; their broken and locked ones too. None can be traded and the game gives each
  only for what its badge says, so a cape got before Outside could see counts;
- `dry`: the driest the player has been for an item of their log they haven't had: the drops the OSRS Wiki's chance
  per kill says their kill counts would bring on average, over every boss it drops from (`relay/src/drop-rates.ts`,
  written by `relay/tools/drop_rates.py` from ghillie's `public/media/outside/drop-rates.json`); the highest, to a
  tenth, with the items at it (`{"id", "name", "from": [bosses], "kills", "got"?, "after"?}`, 6 at most, `got` once had). Only
  from a log read whole; a chance of a half or more isn't counted. Bosses only (12/03/2026): a clue tier's rates are
  skipped, and a driest kept from them before is worked out again once from the bosses alone. Since 12/16/2026 (Jace:
  "Make it retroactive") a boss's kills are the more of the chat's count and the hiscores' (`index_lite.json`'s
  `activities`, else Wise Old Man's last snapshot), read by the channel at a logout at most every half hour (`hikills`,
  witness.ts's `readKills`): an item missing from the log counts every kill of its boss, under the chat's name where
  it said one. Since 12/16/2026 (Jace, of the Hydra's fang and heart: "they drop incrementally/sequentially") a set
  that drops one piece after another (badges.ts's `DRY_SETS`: the Alchemical Hydra's eye, fang and heart, in that
  order; Araxxor's noxious point, blade and pommel, in any order) counts only its next piece: from day one while none of
  the set is had, and once one is, only the kills since the relay first saw it had (storage `dry-since`), the item
  carrying `"after": [names of the pieces had]`. A driest kept from a later piece before that is worked out again once
  (`retireSets`).

A page that had none kept yet starts from what it holds then (its fights, its register, the last skills, counts and
log). `GET /proof/<channel>` carries them as `"badges": {<id>: {"n", "at", "items"?}}` (`at`: when `n` last rose),
for a page open to anyone and not unproven (as the chat's `!outside`), and always to the page's own key; nothing when
none's reached. Taking the name back takes them away.

The record badge counts from when the page's badges were first kept, starting from the fights it held then (which are
trimmed: a dozen a boss, a month's), so a player who recorded many before has fewer than they did. The keeper can raise
it once by hand (12/03/2026): `PUT /admin/badges/<channel> {"record": n}` (a whole number, 1 to 1,000,000) raises it to
`n` if that's higher and answers `{"record": n}` as kept; it's counted on from there and never lowered. A page nobody
holds answers 404.

The units changed once (12/03/2026, `BADGES_V` 2, kept at `badges-v`): `log` from a share of the log to its slots and
`cup` from skills at 200m to total experience. A record from before has those two taken away and worked out again from
what's kept, and its `year` given `years` from when it was reached; the rest stay. The quest, diary, max and music badges
stay once reached when the game takes them back (a new quest, diary, skill or track): the page dims them from what it
reads now.

### How they play, and the titles (12/06/2026)

More badges, from what the relay already has (`relay/src/playstyle.ts`, its header for each): `night` (kills begun
between midnight and 5, the owner's time: their own browser sends `{"tz": minutes ahead of UTC}` beside a layout post,
kept in the channel's meta, never shown), `second` (a trip whose fastest kill came after its 5th; its 25th until 12/08/2026), `metro` (the longest
run of one boss's kills each within 3 s of the last), `fresh` (days off between sessions, added up), `away` (the longest
break, for the titles), `neighbour` (another open page fought the same boss within the hour: the Directory's answer to
`PUT /fights-feed` names them, `{"near": [{channel, at, boss}]}`), `stars` (crashed stars found first with the credit:
the Directory's answer to `PUT /stars`, `{"first": true}`).

The titles (playstyle.ts's `TITLES`) each come from one badge's kept count, so one had is never lost. `GET /proof` carries
`"titles": [{id, have, need, got?}]` beside the badges (and `"drySince"`, `{<metric>: {had: [ids], kills}}`, where a set that drops piece after piece is counted from: badges.ts's `DRY_SETS`; the page's goal list counts the next piece from those kills); the layout's `"title": {id, place: "pre" | "post"}` is the one
worn (shown only once it's had).

The drought (`relay/src/drought.ts`): each open page's driest, told by its channel to the Directory (`PUT /drought`), the
driest ten handed out with the globe's one read (`GET /globe`'s `"drought": [{channel, n, item, got?, at}]`).

### Intel and forecasts (12/06/2026)

Off for now (12/08/2026, ghillie: not until they're more fleshed out): the Worker's `FORECASTS` var is "0", so nothing
opens, settles, earns intel or shows on the globe, and the Directory's `/forecast` and `/intel` answer 404. "1" turns
them on; the protocol tests run with it on.

`relay/src/forecast.ts` (its header has the rules). Each open page's channel object forecasts its driest item itself:
"<page> gets <item> within <n> kills", n the kills by which it's an even chance at its rate, rounded. It keeps the forecast
in its meta and settles it from its own game: the item in the log is a HIT, its kills past the mark a MISS. It tells the
Directory `PUT /forecast {channel, open}`, then `{channel, settle: {id, side, kills}}` (or `{channel, off}` when its
owner asks not to be forecast, the open one called off). The Directory keeps the open ones, the calls and the intel
ledger, hands them out with the globe's one read (`"forecasts": {open: [{id, page, item, boss, start, target, odds,
closes, hit, miss, callers}], settled: [...]}`), and says each settled one in the aether (a line `from: "forecast"`).

Intel is earned only: 100 to begin, 1 a new fight put up (50 a day at most), and a right call. It's never bought or cashed
out. On the aether's socket a page sends `{"call": {id, side: "hit"|"miss"}}` (10 staked a tap, one side, 100 at most, not
its own, calls closed a day after it opens), answered `{"forecast_called": {id, side, staked, intel}}` or
`{"forecast_refused": why}`; `{"intel": 1}` answered `{"aether_intel": {intel, off?, calls}}`; `{"forecast_me": bool}`.
The right side shares the other side's stakes by what each staked, with its own back and 5 more. A visitor's socket is
told `aether_read_only`. `{"gz": id}` and `{"o7": id}` cheer and salute a drought's or a forecast's line, each page once. `{"o7_dry": {page, item}}` salutes a row of the drought board still going, each page once; everyone hears `{"aether_dry": {"<page>|<item>": n}}`, and a socket that joins hears every row's count (kept with the room, at most 200 rows).
