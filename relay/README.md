# the relay on Cloudflare (⊂λ,ｍ⊙ outstation's)

A Worker (`src/index.ts`) routes each socket to its channel's Durable Object (`src/channel.ts`). The protocol is `../docs/protocol.md`. (The Python relay that spoke it too, `relay-py`, was retired 11/17/2026.)

It uses WebSocket Hibernation. A channel that's off air, with only viewers and the chat waiting, sleeps between messages. What has to survive a sleep is kept in the object's own storage:
- the key's hash and the watch code
- the title, the cap on viewers, whether viewers may chat and ping, the desk's chat names
- the chat so far, the poll and the drop guess, the blocks and bans
- the reports, the session's summary and the sessions before, and each boss's last kill count
- the version that last transmitted, the time on air by month, and in all (for invites)
- the names it has invited
- the game state the Outside plugin last sent (11/07/2026), saved at most once a minute while it sends and when it goes
- messages held for the outstation, and the list of its clips (the clips' files are in R2)

The Directory (one object for the whole relay) keeps the channels handed out (each with whose invite it came from, if any), the requests for station keys, the keeper's notice, and the anomalies and requisitions sent to the listening post.

The Aether (one object for the whole relay, `src/aether.ts`, since 11/07/2026) is the aether: one room for every outstation and visitor on `/aether`, with `GET /aether` for a page before it joins. It keeps the last 100 lines and the bans; the lines are one row, written at most every 5 s while they come and when the room empties. The keeper takes lines back and bans with `/admin/aether` (`../docs/protocol.md`, "The aether"). Its migration (`v2` in `wrangler.jsonc`) goes up with the next `npm run deploy`.

It also answers `GET /channels`, the open portals' list, from what each channel has told it (`src/listed.ts`). A channel tells the Directory its row whenever the row changes: live, the picture, viewers, title, what it's doing, the plugin, following's square and the activity. The rows are in its storage (the key `listed`, one value: each row and when it was last heard; since 11/10/2026, Jace's decision), read back once a wake and written when a row's stored part changes (a new square alone writes nothing) or it's been heard a whole check since its time was written. Following's `where` and the `activity` (and when each came) are never written: the stored row is made field by field from a list that leaves them out (`KEPT_FIELDS`, which the types won't let name them), and they're held in memory beside it. The Directory asks a channel for its row only when it's missing, or older than 5 minutes (a row that says live) or 30 (any other), and, once a wake, when it says live with the plugin connected: that one ask puts `where` and `activity` back for the read after a sleep, and a live channel's awake anyway. A dark channel, or a live one without the plugin, isn't asked after a sleep. So a read costs one request while nothing's due, and a wake no longer asks every channel handed out. The Directory holds no sockets or timers, so Cloudflare puts it to sleep about 10 seconds after its last request, and with the globe reading the list every 20 s that was nearly every read: before 11/10/2026 the rows were in its memory only, and each of those reads asked every channel again (about 90,000 Durable Object requests a day at 20 channels, near the Free plan's 100,000). Staleness at worst: a channel that went dark without telling (a lost telling, or a deploy closing its sockets) shows live for 5 minutes and a read (the next read, with the plugin); one that came on air without telling shows dark for 30 minutes, or till its next change. Taken back or given a new key, its row's taken out at once. The cost, at 20 channels with the globe open all day (a read every 20 s, about 4,320 reads a day): the reads themselves, plus about one ask per live channel with the plugin per read (about 4,300 a day for each such channel while it's live), one per other live channel every 5 minutes (288 a day) and one per dark channel every 30 (48 a day); and about one row written per change of a row, plus one per live channel every 5 minutes and per dark one every 30 at most, well inside the Free plan's 100,000 rows written a day. A channel that's told the Directory something and failed (a stub broken by the Directory being reset) tells it again once on a new stub (11/10/2026), so a live channel, which never sleeps, isn't left talking to a dead one. Before 11/07/2026, every read asked every channel and woke each one. An invite not taken up yet (its key never used) tells it only that, and is counted under its inviter in the list's `pending`, never named (11/08/2026).

It keeps the shooting stars too (11/08/2026, `src/stars.ts`): the crashed stars the Outside plugins have found, one for each world and 128-tile square, with its landing site, the first listed outstation to find it that asked to be named (the report's `credit`), and how many did (11/09/2026), for `GET /stars` (outside.wiki's globe). A channel passes on each report its plugin sends; the Directory counts 30 an hour from one channel at most and keeps each star two hours at most, or till it's told gone. In its storage (the key `stars`, one value: the stars, who told of each, the gone ones and each channel's count; since 11/10/2026), written when a report changes it and read back once a wake; the Cron Trigger's look every 5 minutes takes a star past its two hours out of storage (`../docs/protocol.md`, "Shooting stars").

It keeps the Array's events too (11/08/2026, `src/array.ts`): the last 500 kills, levels, pets, big drops, log slots and clues across the open outstations, for `GET /array/events` (outside.wiki's front page). A channel tells it each report's events while it's live with no watch code; it drops what's past 10 a minute from one channel. They're in its storage (the key `array`, one value: the events, the newest id and each channel's last minute; since 11/10/2026, Jace: "make the feed keep its events"), written with each report that adds an event (one row written per report, however many events it makes) and read back once a wake, so the feed and its ids outlive the Directory's sleeps and deploys. Before, they were in its memory only, and a kill showed for the 10 seconds or so till the Directory slept (`../docs/protocol.md`, "The Array's events"). The keeper can put back a real event it lost, in its place by when it happened, with `POST /admin/array` (11/10/2026; the ghillie repo's `tools/portal/friends.py array`).

It keeps the Array's fights too (11/26/2026, `src/fights.ts`, "The Array's fights"): the newest fights shown to anyone on the open outstations' pages, and the busiest bosses over the last day and week, for `GET /array/fights?limit=` (outside.wiki's front page, its "encounters"). Each channel tells it whenever one of its fights goes up, is shown or kept to themselves, gets its moment or kill times, is trimmed or taken down (`Channel.tellFeed`); it keeps the newest 500 of the last 7 days in its storage (the key `fightFeed`, one value) and answers with only the open list's pages, so a fight kept to themselves or unlisted (12/02/2026), or a friends-only page's, is never in it, and a page given a watch code drops out at once. A trimmed fight stays counted for its boss without its link; a taken-down one, or one hidden again, goes. The first read after it's deployed gathers each open page's shown fights once (40 pages at most), so what was up before is in it.

And every boss's encounters still up (12/05/2026, `src/fights.ts`, "every boss's encounters still up"): from the same tellings, each open page's fights shown to anyone and still on it, however old (the page's own keeping decides), one small row a page (`up:<channel>`) and one summary (`upSum`: what each page has of each boss). `GET /array/fights` answers `every` with it, every boss with one up and how many, by name; `?boss=<key>` answers that boss's every one still up, not only the week's. A trimmed or taken-down fight goes from both. The first read after it's deployed gathers every open page once (400 at most).

A boss is named as `feedBoss` says, for the busiest and every boss alike (12/05/2026): a place or a part the plugin labels an encounter by counts under its boss or raid (`FEED_AS`: Archive Guardian under The Fractured Archive, Zul-Andra and Poison Waste under Zulrah), and the Nightmare's arena splits by its foe into The Nightmare and Phosani's Nightmare, the hiscores' two. When that naming changes, `UP_SUM_V` goes up and the stored summary is made again from the rows at the next read.

The Directory's public reads are held (12/02/2026, `src/held.ts`): `GET /channels`, `/array/events`, `/array/fights`, `/stars` and `/almanac` are kept in the Worker's own memory for a few seconds (10, 5, 30, 30 and 60), and every request in that time gets the held answer, so a page or tab that reads them over and over reaches the Directory a few times a minute, not on every read. Why: on 12/02/2026 a page with a bug (outside-groups, an effect that reloaded its lists in an endless loop) read `/channels` and `/array/events` about 70 times a second from one tab, each read a Durable Object request, and used the Free plan's whole day of them (100,000) in under an hour. For `/array/events` the Worker holds the whole feed (`GET dir/array/all`, at most 500 events) and answers every `since` from it with the Directory's own read (`feedRead`), so a page asking since a time of its own, new each read, is held too. Only a 200 is held; a Worker's memory is per isolate, so it's a ceiling per isolate, not for the whole relay; and it doesn't lower the Worker's own requests (the Free plan's other 100,000 a day): a held answer is still one. Replayed under `wrangler dev`: the old page's loop, 10,353 reads in 30 s, reached the Directory 11 times. `HELD_SECONDS` (below) sets every hold; the protocol tests set it to 0.

It keeps the almanac too (11/09/2026, `src/almanac.ts`): Jagex's news, the world list and the Wiki's prices, for outside.wiki's globe (`GET /almanac`), fetched by the relay on a schedule and shared by every visitor (below, "The almanac's sources"; `../docs/protocol.md`, "The almanac"). It's in the Directory's storage, so an eviction or a deploy doesn't fetch anything again.

The Lookups (one object for the whole relay, `src/lookup.ts` and `src/lookups.ts`, since 11/10/2026) ask Wise Old Man, RuneProfile and the icons' hosts for the pages and keep what came, so a page never asks them and many visitors make one request (`../docs/protocol.md`, "The lookups"). In its storage (`e:<key>`: when, the status, the type, the body), so an eviction or a deploy asks nothing again; an alarm once a day drops what's past 14 days (an icon's 90) or past 5,000 kept. Its migration (`v4` in `wrangler.jsonc`) goes up with the next deploy; nothing to make by hand. Wise Old Man's API key (11/11/2026, given for "Outside - jhm cubed") is the secret `WOM_API_KEY` (below, "On Cloudflare"): with it every request to Wise Old Man carries `x-api-key` (only to api.wiseoldman.net, `lookupHeaders`), its limits are the key's rather than Cloudflare's shared addresses' (100 a minute and 20,000 a day, not 20 and 3,000), and the relay's own minute for it goes from 15 to 80. Without the secret it asks as before. The key never goes in the repository.

The Records (one object per channel, `src/record.ts`, since 11/10/2026) keep each player's year (`../docs/record.md`): the SHA-256 of the record key's tokens (`tokens`), each sealed chunk (`d:<id>`) with its time and size (`m:<id>`), and the public summary as checked (`year`). Only ciphertext: the app seals each chunk with a key the relay never sees, and a body that isn't sealed is refused. Apart from the channel, so a page reading a year never wakes or slows a live channel and a new key from the keeper leaves the record alone; the Worker checks the station key with the channel (`/_keyok`) and passes on only its verdict (`x-station`), the bearer token and the body. Taking a channel back deletes its object's storage. Its migration (`v3` in `wrangler.jsonc`) goes up with the next deploy; nothing to make by hand (unlike the clips' bucket). `RECORD_CHUNKS` (a var) lowers the 2,000 chunks a channel may hold, for the tests.

While live, the frames keep the object awake. The last frame lives in memory only. SAFETY.md, "What the relay keeps", says all of it for the people it's about, and for how long.

An encounter's recap (12/05/2026, `src/recap.ts`; `../docs/protocol.md`, "An encounter's recap"): `POST /recap/<channel>/<id>` with the numbers Debrief's coach read from the recording, written by Workers AI (the `AI` binding, on the Free plan's daily allowance) and kept in the CLIPS bucket by the SHA-256 of those numbers. wrangler dev can't start the AI binding without an account, so `npm run dev` and the protocol tests run from `.wrangler-local.jsonc`, wrangler.jsonc without that line (`tools/local-config.mjs`); there a recap answers 503.

## On this PC

```bash
npm install
```

```bash
npm run dev -- --port 8790 --var ADMIN_TOKEN:<a long random string>
```

`wrangler dev` runs the Worker in workerd, with no Cloudflare account needed. To hand out a channel:

```bash
curl -X POST -H "Authorization: Bearer <the token>" http://127.0.0.1:8790/admin/channels/<player>
```

That answers `{"channel", "key", "code"}`. `npm run check` checks the types.

The Outside plugin (a RuneLite plugin of our own, 11/07/2026) sends the player's game state on `/game/<channel>?key=` with the channel's key, and pages read what's kept with `GET /game/<channel>?code=` (`src/game.ts`; `../docs/protocol.md`, "The game").

Each outstation can hand out channels too (invites, since 11/07/2026): three to begin with and one more every 10 hours on air, through `GET`/`POST /invites/<channel>` with its own key (`../docs/protocol.md`, "Invites"). Each channel's row in `GET /admin/channels` says whose invite it came from (`by`, `null` for yours).

Settling (an outstation choosing where it stood on outside.wiki's globe, 11/08/2026) went on 11/10/2026: `/settle/<channel>` and `/home/<channel>` answer 410 with a line an app built in those two days shows, and nothing has a home (`../docs/protocol.md`, "Settling"). A channel's meta saved then may still hold `home`, `homeAt` and `settle`: they're dropped as it's read and gone from storage at its next save; a stored row of the open list with a `home` loses it as the list is read, and in storage at the list's next write.

## On Cloudflare

These are done once, by the account's owner:
- Sign up. (The account is on Workers' Free plan, as of 12/05/2026: 100,000 Worker and 100,000 Durable Object requests a day for the whole account, reset at 00:00 UTC; the Workers Paid plan, $5 a month, lifts that. Below, "The budget".)
- Pick the `workers.dev` subdomain in the dashboard.
- Then run each of these:

```bash
npx wrangler login
```

```bash
npx wrangler secret put ADMIN_TOKEN
```

Wise Old Man's API key (11/11/2026; paste it when asked; the relay uses it from its next request, no deploy needed):

```bash
npx wrangler secret put WOM_API_KEY
```

```bash
npm run deploy
```

**Since 11/08/2026 it deploys itself:** Cloudflare's Workers Builds is connected to this repository (the relay Worker ▸ Settings ▸ Builds: branch `main`, path `/relay`, `npx wrangler deploy`), so merging a pull request into `main` puts the relay up, about a minute later. Check the pull request's tests before merging: the build deploys whatever lands on `main`. `npm run deploy` by hand still works from a PC logged in with `npx wrangler login`.

**From a Claude session (12/03/2026, Jace: "if the relay ever needs to be deployed, just do it yourself"):** a session whose network can reach `api.cloudflare.com` (the proxy puts Jace's token in) deploys a branch's relay itself when the work needs it live, without asking, and says it did. From `relay/`, after `npm test` and `npx tsc --noEmit` pass:

```bash
CLOUDFLARE_API_TOKEN=dummy-token-replaced-by-proxy npx wrangler deploy --message "<what> (<commit>, <branch>)"
```

The message names the commit and branch, since `main` lags behind what's live (`npx wrangler deployments list` shows each deploy's message; deploy on top of what's live, so check that its commit is in the branch first). Afterwards `curl` a read or two (`/log/<page>`, `/fights/<page>`). A page's object can answer from the old code for a minute or so after a deploy (12/03/2026: `/log/bigsneezi` gave Cloudflare's 1101, "tried to return a WebSocket", until its object restarted), so recheck before calling a route broken. A session that can't reach Cloudflare writes Jace a prompt for one that can.

It goes up as `https://relay.<subdomain>.workers.dev` (Jace's: `https://relay.ghillie.workers.dev`), and the sockets are `wss://` at the same address.

## The almanac's sources

`GET /almanac` (outside.wiki's globe) is made from three outside sources, each fetched by the relay alone, on its own schedule, and shared by every visitor: a page never asks them, and a visitor's read never makes the relay ask them (but once, cold: below). Jace's rule (11/08/2026): the Wiki "stated they are fed up with websites and plugins and apps using their data to scrape things all the time constantly… we should refrain from putting unnecessary strain on their servers."

How it runs: the Cron Trigger in `wrangler.jsonc` (`"triggers": {"crons": ["*/5 * * * *"]}`) wakes the Worker every 5 minutes, and it asks the Directory to refresh whichever sources are due. The Directory keeps what came in its storage (`alm:kept`, `alm:latest`, `alm:before`, `alm:names`), so a read costs one request to it and nothing upstream, and an eviction or a deploy loses nothing. Why the Directory: it already answers `/channels` and `/stars` for the globe, so there's no new object (and no migration), its storage outlives evictions (the Cache API is per data centre and can be dropped any time, and KV would be one more binding, with a write limit), and one object means one refresh at a time: reads that come while it's cold wait for that one refresh together.

| source | address | how often | requests a day |
|---|---|---|---|
| Jagex's news | `https://secure.runescape.com/m=news/latest_news.rss?oldschool=true` | every 20 minutes | 72 |
| the world list | `https://oldschool.runescape.com/slr.ws?order=LPWM` | every 5 minutes | 288 |
| the Wiki's day of prices | `https://prices.runescape.wiki/api/v2/osrs/24h` | 15 minutes after UTC midnight; hourly after it only while the new day isn't out | 1 normally; 24 at most |
| the Wiki's day before | `…/24h?timestamp=<the day before>` | only when the kept day isn't the one before (never, once it's running) | 0 normally; 1 after a fresh start |
| the Wiki's item names | `https://prices.runescape.wiki/api/v2/osrs/mapping` | once a day | 1 |

So the Wiki gets about 2 requests a day from the relay (at most 26), and Jagex about 360. A failing source is asked less, not more: each failure in a row doubles its wait, to a cap (the news 2 hours, the world list an hour, `/24h` 6 hours, `/mapping` a day). Besides the schedule, only two things ask: the first `GET /almanac` after a deploy with nothing kept yet (one refresh of each source, shared by every read that comes meanwhile), and the keeper's `POST /admin/almanac` (each once, by hand). `GET /admin/almanac` shows each source's last fetch, its failures and its next try, without asking anything.

The prices are the Wiki's v2 API: its page (RuneScape:Real-time Prices) asks users of v1, which "may be removed in the future", to move to v2. `/24h` is a whole UTC day that's the same all day (the Wiki's own `Expires` is the next UTC midnight), so asking it hourly would only fetch the same day again. Only `/24h` and `/mapping` are asked, never one item at a time (the policy's other ask).

Every request has this User-Agent (the Wiki's acceptable-use policy's one ask: say what it's for and how to reach us; the project's page, no email address), and nothing else from anyone:

```
outstation-relay/1.0 (the almanac for outside.wiki's globe: fetched on a schedule and shared by every visitor; https://github.com/jhmcubed/outstation)
```

The answers are capped at 8 MB and 15 seconds each. The sizes, as asked on 11/09/2026: `/24h` 390 KB (70 KB gzipped, which the Worker asks for), `/mapping` 870 KB. The world list is 30,000 bytes (16 KB of it the list, 352 worlds on 11/09/2026, the rest zeros) and the news feed 10 KB (15 items, in ISO-8859-1), each fetched once on 11/09/2026 to check both relays' parsers against them; cut-down copies are the fixtures `news-real.rss` and `slr-real.ws`. If the world list's address ever stops answering, `https://www.runescape.com/g=oldscape/slr.ws?order=LPWM` is the one RuneLite's own service used (`WORLDS_URL` in `src/almanac.ts` and `relay-py/almanac.py`).

The Python relay does the same in a task of its own (a look each minute), with `--almanac off` to fetch nothing. It keeps what came in memory only, so each start asks each source once.

`npm test` runs `test/almanac_test.mts` (the parsing, against `../tests/fixtures/almanac`, and a day of the schedule on a clock of its own: the request counts above) and `test/listed_test.mts` (the open list's stored rows: never `where` or `activity`, what a wake asks, when it's written), and `test/lookup_test.mts` (the lookups' rules on a clock of their own; `../relay-py/test_lookup.py` the same for the Python relay); `../relay-py/test_almanac.py` is the same for the Python relay, and `../tests/protocol_test.py`'s `Almanac` tests both relays' `GET /almanac` with the sources served from the fixtures on the test's own computer.

## The hiscores and kill history in SQL (12/05/2026)

`src/sql.ts`: a Cloudflare D1 database (`outside`, bound as `DB`; SQLite) holding a copy of the open pages' encounters
shown to anyone, for questions the Directory's stored lists can't answer cheaply: each boss's fastest kill times ranked
per team size, a page's whole kill history, the log slots each added (`../docs/protocol.md`, "The hiscores and kill
history"). Tables: `pages` (the open list), `fights`, `kill_times`, `log_slots`, with foreign keys and indexes for
each read (`migrations/0001_hiscores.sql`).

- A layer on top: the Directory writes it from the tellings it already gets (`/fights-feed`, its open list as it
  changes), after its own work and never holding it up; uploads and the channels don't know it's there. A failure, or
  no `DB` bound, leaves everything else as it was and only `/hiscores` and `/kills` answer 503. Fight uploads are never
  touched.
- Free: D1 on the Workers Free plan has 5 million rows read and 100,000 written a day and 5 GB. Feeding it adds no
  Worker or Durable Object request; its reads are Worker requests only when something asks. Writes are change-only (a
  fight told again unchanged writes nothing), and over D1's daily limit its queries fail until 00:00 UTC, which is
  the 503 above.
- Migrations: `migrations/NNNN_name.sql`, listed in `src/migrations.ts` (a test checks the two agree). The Worker
  applies any not yet in `d1_migrations` the first time an isolate uses the database, each in one batch with its
  record, so a deploy is all it takes; `npx wrangler d1 migrations apply outside --remote` reads the same table. A
  migration that's been applied is never edited: add the next one.
- After it's first deployed, or to mend it: `POST /admin/sql/seed` with the keeper's token puts every open page's
  shown encounters in again (one request to each page).
- Tests: `test/sql_test.mts` runs the real migrations and queries on Node's own SQLite; the protocol suite's
  `SqlHiscores` runs them in `wrangler dev`'s local D1.

## The badges' drop rates

The card's bone-dry badge (`src/badges.ts`; docs/protocol.md, "Badges") reads the OSRS Wiki's chance per kill of each
collection log item from `src/drop-rates.ts`, never from the Wiki: it's written by `tools/drop_rates.py` from ghillie's
`public/media/outside/drop-rates.json` (made there by `tools/drop_sources.py`, the same file outside.wiki's pages
read), so the relay asks nothing more of the Wiki. When ghillie's file is made again: `python3 tools/drop_rates.py
--ghillie <ghillie>` (`--check` says whether it still matches), then deploy.

## Keeping it up (12/05/2026, the hardening audit)

**The rate limits** (`src/limits.ts`; `ratelimits` in `wrangler.jsonc`): checked in the Worker before any Durable Object is woken, so one address asking in a loop can't spend the day's Durable Object budget and take every page down. Per address and Cloudflare location, a minute at a time: 60 writes (POST, PUT, DELETE) and 300 reads that reach a channel or the lookups. Over it: 429 with `retry-after: 60`. **Never limited: a fight's upload and its moment** (every fight still uploads), the held reads (the globe, the open list, the aether, the Array, the stars, the almanac), files straight from R2, sockets, preflights and `/admin`. Workers Rate Limiting is free on the Free plan (a binding with one was accepted on this account, 12/05/2026). `LIMITS` "off" turns both off (`../tests/protocol_test.py` does). The owner's Discord test message is also held to 5 in 10 minutes, and every post to a webhook gives up after 10 seconds.

**A Discord post's picture** (`src/discord.ts`, "The picture"; 12/05/2026): since update 10 the plugin sends the moment turning once as a looping GIF (`card`, beside `moment`), kept at `fights/<channel>/<id>.card.gif`, served at `/fights/<channel>/<id>/card.gif`, carried as the Discord post's own embed so it plays, and outside.wiki's fight preview picture. For older plugins (`../tools/moment-card`): a fight with a scene moment waits up to five minutes before it's posted to a page's Discord while the `moment-card` workflow draws the moment (outside.wiki's own `moment.js`, in headless Chromium on GitHub) and sends it back to `POST /admin/fights/<channel>/<id>/card`; it's kept in R2 beside the moment (`fights/<channel>/<id>.card.png`, served at `/fights/<channel>/<id>/card.png`) and is the fight link's preview picture on outside.wiki. Two secrets: `CARD_DISPATCH` (a fine-grained GitHub token for this repository, Contents read and write, which lets the relay start the workflow; unset, posts go at once as before) and `CARD_TOKEN` (the workflow's key, also a repository secret of the same name). One workflow run a picture, free on a public repository; the relay's own requests barely change (one upload and one post a picture).

**The backups** (`src/backup.ts`): every day at the Cron Trigger's first tick after 09:00 UTC, the Directory writes the Directory's, the aether's and every handed-out channel's whole storage (pages, settings, fight lists and times, Discord webhooks, key hashes) into the `CLIPS` bucket under `backups/<day>/`, sealed with AES-256-GCM under a key drawn from `ADMIN_TOKEN`, plus the bucket's inventory and a plain `manifest.json`; 14 days kept (`BACKUP_DAYS`). Not the fights' and clips' files themselves (R2 already holds them; a copy would double what counts against R2's free 10 GB), nor the year's records (encrypted by the plugin, which keeps the original). From this PC:

```bash
npm run backup
```

lists the days; `npm run backup -- now` makes one now; `npm run backup -- get <day>` fetches and opens a day into `relay/backups/<day>/` (git-ignored: it holds the webhooks, delete it when done); `npm run backup -- open <file.obk>` opens one file. The token comes from `ADMIN_TOKEN` or `.dev.vars`. A channel put back as a day had it: `POST /admin/backups/<day>/channels/<channel>/restore` says what it would change; with `?confirm=1` it replaces that channel's storage and restarts its object. **Changing `ADMIN_TOKEN` makes older backups unreadable**: run `npm run backup -- get` for a day you want first.

**The budget** (`tools/budget.py`, `../.github/workflows/budget.yml`): every hour GitHub reads today's Worker and Durable Object requests from Cloudflare's analytics and opens an issue labelled `budget` (GitHub emails it) when either has passed 70%, or, four hours or more into the UTC day, is on pace to run out by midnight; a comment each time it passes 85, 95 and 100%. It needs two repository secrets, `CF_API_TOKEN` (a Cloudflare API token with only Account ▸ Account Analytics ▸ Read) and `CF_ACCOUNT_ID`; `BUDGET_DISCORD_WEBHOOK`, if set, gets the same line. `python3 relay/tools/budget.py --dry-run` with the two set prints today's numbers.

## Settings

The `vars` in `wrangler.jsonc`:
- `MAX_VIEWERS`: a ceiling on any channel's viewers ("0": none beyond each channel's own cap).
- `MIN_CLIENT`: the oldest client let in (e.g. "0.2.0"; "" lets every version in). Older clients are turned away with 4026 and told to get a newer one (`../docs/protocol.md`, "The client's version"). Look at `GET /admin/channels` first: each channel's `client` is the version that last transmitted on it.
- `OPEN_CLAIM`: "1" lets the first transmitter claim a channel (as the retired Python relay did). For local tests only; never on Cloudflare.
- `POLL_MIN_SECONDS`, `POLL_KEPT_SECONDS`: shorter polls, for the tests.
- `WHERE_FRESH_SECONDS`: how long a player's square (following, and its world) and what they're doing show on `GET /channels` after the plugin said them (240 when unset), shorter for the tests.
- `LOOKUP_UPSTREAM`: the lookups' sources (Wise Old Man, RuneProfile, the icons) all fetched under this address (at the real ones' paths). For the tests only; never on Cloudflare.
- `ALMANAC_UPSTREAM`: the almanac's sources all fetched under this address (at the real ones' paths) instead of Jagex's and the Wiki's hosts. For the tests only; never on Cloudflare.
- `TEST_FORGET`: "1" answers `POST /test/forget` by putting the Directory to sleep as Cloudflare does (its memory gone), so `../tests/protocol_test.py`'s `Kept` can see the Array's events, the stars and the open list come back from storage; and `GET /test/listed/<channel>`, what the Directory's storage holds of that channel's row and how often it's asked the channel since it woke (`POST`, with fields to put into the stored row, as a telling that was lost). For the tests only; never on Cloudflare (unset, the routes are 404).
- `FIGHTS`, `FIGHTS_PUBLIC`, `FIGHTS_MOST`, `FIGHTS_DAYS`, `FIGHTS_KEPT` (11/20/2026; `FIGHTS_KEPT` 11/21/2026): recorded fights on players' pages (`src/fights.ts`; `../docs/protocol.md`, "Recorded fights"). `FIGHTS` "on" opens them; anything else is off (every `/fights` route 404s, and the page shows no section). `FIGHTS_PUBLIC` "1" shows a new fight to anyone unless its player says otherwise ("0", the default: kept to themselves until they show it). `FIGHTS_MOST` a page's fights at most (20; the oldest goes), `FIGHTS_DAYS` how long each is kept (30; "0" until its player takes it down), `FIGHTS_KEPT` how many a page may keep for good (12; a kept fight, and the featured one, is never trimmed by the two before it nor counted against the most). A fight may also be unlisted (12/02/2026, `?public=unlisted`): opened by anyone with its link, listed for no one but its owner. Each one Jace's call (ghillie's lab); off until then. The files go in the `CLIPS` bucket under `fights/`.
- `HELD_SECONDS`: every public read of the Directory held this long instead of its own (`src/held.ts`, 12/02/2026: 10 s for `/channels`, 5 s for `/array/events`, 30 s for `/array/fights` and `/stars`, 60 s for `/almanac`); "0" holds nothing, as `../tests/protocol_test.py` sets it, since its tests read what they've just changed. Unset on Cloudflare.
- `LIMITS`: "off" turns the rate limits off (`src/limits.ts`; the tests). Unset on Cloudflare. The limits themselves are the `ratelimits` in `wrangler.jsonc`.
- `BACKUP_DAYS`: how many days of backups are kept (14 when unset; `src/backup.ts`).
- `LISTING_CHECK_SECONDS`: how old a row on the open list that says live may be before the Directory asks its channel again (300 when unset; any other row, six times that), shorter for the tests.
