# outstation: the ⊂λ,ｍ⊙ trail camera, the relay and the Outside plugin's source

Read automatically in sessions that have this repository. The rules and the notes are Jace's ghillie repository's
(jhmcubed/ghillie, its CLAUDE.md; the topic note is `claude/outstation.md`, its history `claude/outstation-log.md`):
this file only adds what's particular to this one. If this repository is the only one in a session, attach
jhmcubed/ghillie.

- **What's here**: `client/` the trail camera (Rust; the program, `outstation.exe`), `relay/` the relay
  (relay.ghillie.workers.dev, a Cloudflare Worker with Durable Objects), `plugin/` **the Outside plugin's live
  source**. jhmcubed/outside-plugin is only the cut the Plugin Hub builds from: never edit it by hand; it gets
  "cut from outstation" commits by `plugin/hub_cut.py` (`--check` says whether it matches).
- **The relay deploys itself from main** (Workers Builds) on every merge, so a merged relay change is live; `Deploy
  relay.bat` deploys by hand from Jace's PC.
- **Every fight is uploaded to the relay** (Jace, 12/04/2026). Never cut, skip, batch or rate-limit fight uploads to
  save Cloudflare requests; save them elsewhere (ghillie's `claude/outside-launch.md`, section 1, has the budget).
- **The Plugin Hub** (`docs/hub-submission.md`, "Before every update"): before any commit= goes on jhmcubed/plugin-hub,
  `gradle test`, `hub_check.py` and `start_check.py` on the exact cut, then the local-world test (ghillie's
  `tools/local-world`), and Jace's OK to send. A fix goes on its own; new features wait for the next update. The
  plugin's switches start on, except Bank and Deathbank (`OutsideConfig.java` is what's true).
- **outside.wiki never mentions or links the trail camera or its .exe** (the Hub reviewer, 11/16/2026): the plugin's
  README and anything it points players to stay free of it too. Its only official download is this repository's
  Releases page.
- **Names** (12/04/2026): an outstation is a player's place on the Array (their page, channel, light); the program is
  the ⊂λ,ｍ⊙ trail camera; a player is rolling with its feed, transmitting with the plugin alone (12/05/2026), and
  dark when off; the plugin's fights are encounters, its other captures glimpses. Code, files, `outstation1:` keys and this repository keep the old names.
- **Checks**: GitHub's tests.yml runs the relay's, the client's and the plugin's (gradle can't reach
  repo.runelite.net from the cloud sessions, so the plugin job on a pull request is the build). Merge your own pull
  request once they pass.
