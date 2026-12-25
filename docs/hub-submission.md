# The Plugin Hub submission (11/16/2026)

What goes to runelite/plugin-hub for Outside's first version: the lean cut (`plugin/hub_cut.py`), merged into
jhmcubed/outside-plugin's `main` as 0b90619 (jhmcubed/outside-plugin#1 and #2), checked to match the cut exactly.

## Before every update (11/19/2026)

Update 4 went out compiling and passing every test, and wouldn't switch on in anyone's RuneLite (a listener misnamed
for RuneLite's event bus: "Update 5", below). So before any commit= goes on the fork for the Hub, in this order:

1. `gradle test` and `hub_check.py`, for the whole plugin and for the cut (`hub_cut.py <folder>`): `SubscribeTest`
   checks every listener's name as the event bus does.
2. `python3 plugin/start_check.py <outside-plugin's checkout at the exact commit the Hub will get>`: RuneLite started
   with it, in a home of its own, until "Plugin OutsidePlugin is now running" with nothing of the plugin's failing
   after. It fails on update 4 as merged. GitHub runs it on every pull request here too (tests.yml, the plugin job).
3. Tested in the game (11/19/2026, rsbfox on update 5: "Please don't submit code to the Hub without testing it
   in-game", with `-ea`, which turns on RuneLite's assertions, such as a game method called off the client thread:
   off in release, so the same mistakes are errors for players). Since 11/24/2026 (Jace: "run the test for me unless
   it is necessary that i do it in the real game") Claude runs the list in the local world (ghillie's
   `tools/local-world`: the exact commit in its RuneLite with `-ea`, the stages, `world.py`), and Jace only what needs
   the real game (his account, the live servers, other players, what the local world can't stage), with the exact
   commit, `py run.py client` in a checkout of jhmcubed/outside-plugin at it (run.py starts RuneLite with `-ea`), from a
   list Claude writes (what to press, what should happen, what the client log mustn't show).
4. Only then the commit= on jhmcubed/plugin-hub's branch, once he says to send it.
5. The Outside Discord's announcement (12/08/2026, Jace: "generate an image that includes every new feature in each
   update for me to post in the announcements channel"): ghillie's `tools/outside-announce/update-<n>.html`, every new
   feature of the update a box, drawn by `node tools/outside-announce/shot.js <n>` into the project files'
   `update-<n>/announcement/`, made with the update's notes and given to Jace with the send; he posts it himself.

Keep an update small: a fix alone goes on its own, and a new feature waits for the next update once one is in review
(update 4 grew from size-s to size-m while it waited, and took 18 hours to merge).

## The file: `plugins/outside`

```
repository=https://github.com/jhmcubed/outside-plugin.git
commit=0b90619d2a45013494ee1f045b2ee1c78e0fd90a
warning=This plugin submits your character's name and account hash when you make your page, your levels, kill counts, collection log slots, pets, clue counts, quests, diary tiers, combat and slayer tasks and valuable drops, and your equipment, inventory, looting bag, rune pouch, item charges, skills, vitals, quests, achievement diaries, combat achievements and slayer task, and your IP address, to the Outside relay, a server not controlled or verified by the RuneLite developers; your Outside page at outside.wiki shows them publicly.
```

## The pull request

Title: `Add Outside`

> Outside puts what you wear and carry, your skills, quests, diaries, combat achievements and slayer task on your own
> page at outside.wiki, live while you play and as last seen while you're away, with a feed of your levels, kills and
> drops.
>
> - Each part behind its own switch; a page is made from the side tab under the character logged in, and proven theirs
>   by the official hiscores (no login, no password).
> - Only the player's own state: nothing about other players, no location, nothing from the Wilderness, a PvP area or
>   world (it pauses there), nothing the player types.
> - One WebSocket to the relay through RuneLite's OkHttp, and the third-party warning above (also on the setting that
>   sends). No overlays, menus, input or game changes.
> - Every piece of information it reads or sends is matched with a Plugin Hub plugin (or RuneLite's own) that already
>   does the same, at pinned commits: https://github.com/jhmcubed/outstation/blob/2b2f2713fd66262593e17b4f6ad7e211fdce5686/docs/hub-precedents.md
>
>   (That page covers the whole plugin as it's planned; this first version is the part without location, the year,
>   the model, the bank and the chat, each of which would come later as its own update.)
>
> Source: https://github.com/jhmcubed/outside-plugin (BSD 2-Clause).

## After it's merged

- The "Open your own" card's Hub link (ghillie's `outside-splash/open-panel.js`, `HUB`) checked against the real one.
- Update 1 (following and the globe): add `globe` to `hub_cut.py`'s SUBMITTED, cut into outside-plugin, merge, and a
  plugin-hub pull request with the new commit; set open-panel.js's `FOLLOW` true once it's on the Hub.
  Also in update 1 (11/16/2026, Jace, after a press inside the minute went unnoticed and his page kept a necklace he'd
  taken off): a press skipped by the once-a-minute limit made obvious, the button saying how many seconds are left
  until it can update, not only the status line's "updated a moment ago". And (Jace) the delve board for everyone: till
  then only his page shows its numbers, kept from the whole plugin (a snapshot leaves `delve` as it was; docs/protocol.md,
  "What a snapshot clears").

## Sent (11/16/2026)

The file is on jhmcubed/plugin-hub's branch `outside` (ea2f261, from runelite/plugin-hub's master); the pull request
to runelite/plugin-hub is opened from it with the words above (Jace's press: this repository's session can't write to
runelite's). After its build: a ✔ beside `build`, and `RuneLite Plugin Hub Checks` saying nothing's needed; changes
asked for go into outstation's plugin/, cut into outside-plugin, merged, and the new hash pushed to that branch.

## The snapshot version (11/16/2026)

The reviewer turned the lean cut down, then reopened #20811 for other reviewers: "An 'Update my page' action and an
hourly sync should be okay, as should matching Discord activity." The Hub's version is now the snapshot
(`plugin/hub_cut.py`'s header; docs/protocol.md, "The snapshot"), cut into jhmcubed/outside-plugin on its branch
`claude/laughing-ride-b0yjzb` (a600302; 31 tests, the Hub check, `hub_cut.py --check` matching).

In this order:
1. Merge outstation's branch, then `npm run deploy` in `relay/` (the Worker must take `POST /game` before any Hub
   player posts to it: the live relay answers 405 till then).
2. Merge outside-plugin's branch into its `main` (the commit the Hub builds should be on `main`).
3. On jhmcubed/plugin-hub's branch `outside`, `plugins/outside` becomes (the commit: outside-plugin's `main` after
   the merge, `git rev-parse HEAD` there, the full 40 characters):

```
repository=https://github.com/jhmcubed/outside-plugin.git
commit=<outside-plugin main's full hash>
warning=This plugin submits your gear, stats, quests, diaries, slayer task, what you're doing (as Discord shows it), your account hash and your IP address to a 3rd-party server when you press Update my page, and hourly. Your Outside page shows them publicly.
```

   Pushing that branch updates runelite/plugin-hub#20811 itself (no new pull request), and its build runs again.
4. A comment on #20811 saying what changed (drafted in ghillie's claude/permissions-review.md, "The snapshot, and the
   reply").

## The reviewer's second answer (11/16/2026)

"Please remove the exe download from the website the plugin directs players to, and don't link to or mention it in the
README… make the README end-user focused, since it's published on the RuneLite website at the pinned commit… move any
build instructions into a CONTRIBUTING.md or remove them." Done: outside.wiki shows no outstation.exe (ghillie's
claude/permissions-review.md, "The Hub's second answer"); the cut's README.md is `plugin/README.hub.md`, for players
only, and its CONTRIBUTING.md `plugin/CONTRIBUTING.hub.md` (`hub_cut.py`, HUB_FILES). The order above stands, with
outside-wiki's branch merged (it deploys outside.wiki) before the comment, so the reviewer finds the site already
changed.

## The first update, merged (11/17/2026)

runelite/plugin-hub#20826, at outside-plugin 88f3f23: the update countdown and Show what's sent, the delve board for
everyone, the collection log's count, Copy my Dink address, kill and clue counts. Before merging, the reviewer (rsbfox)
rewrote the warning: "The warning should not really be updated ever because it's only shown on install so I've gone
ahead and made it shorter while covering you for current and future uses. The not controlled or verified by Runelite
developers was also missing." The manifest now reads:

    warning=This plugin submits your IP address, and may submit various account information, to a 3rd-party server not controlled or verified by Runelite developers. Your Outside page shows them publicly.

So a later update changes only `commit=`: never the warning. Following (update 1's first idea, `globe` in
`hub_cut.py`'s SUBMITTED) was never sent: the snapshot's Discord presence took its place, so open-panel.js's `FOLLOW`
stays false.

## Update 2: the model, the bank and the deathbank (11/17/2026, built, not yet sent)

`hub_cut.py`'s SUBMITTED adds `model`, `bank` and `deathbank` (each on to begin with since 11/17/2026, Jace: "we should leave everything on by default"; a warning when switched back on), under the
reviewer's terms ("an 'Update my page' action and an hourly sync"):
- **The model:** sent when the player presses Capture my character (or `::outsidemodel`, `::outsidemotion`), their own
  press, as Update my page is. The live view (the model following their gear and animation every tick over the socket)
  and the encounter (the boss fought) stay out: they're fenced as `live` inside the model's regions now.
- **The bank and the deathbank:** read when the player uses the bank or a deathbank is made or looked in, as before, but
  in the Hub's version held (the latest of each, `keepHeld`, `HOLD_KEEPS`) and sent after the next update's post
  (Update my page, or the hourly one); the chat says so the first time. A switch turned off takes its part down at once.
  The whole plugin still sends each at once.
- `README.hub.md` says what each sends and when; the settings' descriptions and warnings say "with your next update" in
  the Hub's version (`hub:only` lines).
The manifest's warning stays as the reviewer wrote it; only `commit=` changes.

## Update 3: the goal item (11/18/2026)

Update 2 merged as runelite/plugin-hub#20872 (11/17/2026 23:24 UTC). Update 3 adds `goal` to `hub_cut.py`'s SUBMITTED
(Goji Berries' idea; Jace: "Cut update 3 as it stands"): **Set my goal item** on the side tab's Page tab, or
`::outsidegoal`, opens RuneLite's own item search in the chatbox (`ChatboxItemSearch`); the item picked goes to the
page's keep with its model, as the game draws it, on that press. When the game's collection log line names it, its "got"
(the time, the kill and clue counts then) is held in the Hub's version and sent after the next update's post, as the
bank's is: the reviewer's terms, a press or the hourly sync. Its own switch, "Goal item", on to begin with, with its
warning. And Outside.wiki with its capital O in what the player reads (no change to what's sent). The manifest's
warning stays as the reviewer wrote it; only `commit=` changes.

Cut into outside-plugin (jhmcubed/outside-plugin#18) at `63d66ae097dac04bc1a4daf4da4d851fa0f37f69`; `plugins/outside`'s
`commit=` set to it on jhmcubed/plugin-hub's branch `claude/keen-hopper-89gwe5` (1f332d1, from runelite/plugin-hub's
master), the pull request to runelite/plugin-hub opened from it by Jace. Once it's merged: ghillie's
`public/outside-portal.js` `ON_THE_HUB.goal` on (the profile's "no goal set" line).

## Update 4: the goal's model (11/18/2026)

Update 3 merged as runelite/plugin-hub#20919 (11/18/2026 07:58 UTC). Jace's first goal (the Ascension crossbows) reached
his page without its model: `sendGoal` copied the model's textures (`cloneTextures`) whether the item had any or not,
and an item with none threw there, the whole model let go. Now each copy only as the item needs it (its recolours,
its retextures), the model sent unlit if lighting it fails, and why it couldn't be read said in the chat. Only
`commit=` changes.

Then, before its review, three more in the same update (Jace, 11/18/2026, "do all three"): the goal got from the loot
itself as well as the collection log's line (RuneLite's `NpcLootReceived`, and the Loot Tracker's `LootReceived` for a
raid's chest or a casket when that plugin is on; the counts then still held for the next update, as the Hub's terms
ask); the goal shown on the Outside side tab with a ✕ that clears it; and the note when a goal has no drop rate, which
is the page's (outside.wiki's `listed`, from tools/drop_sources.py), not the plugin's: the plugin never knows the rates.

And Jace's look at the side tab (11/18/2026): Set my goal item moved from the top buttons into the Page tab under "Your
goal"; the More tab folded into the Page tab (his order: your goal, who sees it, Dink, the register, then Take my page
down last), so two tabs, Page and Model; and the line under Capture my character keeps to the model's own messages
(every line the plugin said had gone there, so "your goal is on your page" sat under the capture button).

Jace updated the pull request's title ("Update Outside: goal fixes and the side tab's Page tab") and description to list all of it (11/18/2026, after the bot's cooldown, before any review).

And Capture a still (11/18/2026, Cranky, a friend, through Jace: "a 'capture still' capturing the frame i click it like runeprofile does"): a button under Capture my character sends the model as it is the moment it's pressed (mid-emote too) as the page's still, on the player's press like ::outsidemodel, which now does the same. Until one is set, the still is the last capture's first moment, as before; once one is, captures leave it alone (an RS-profile flag, stillSet, cleared when the model's taken off or its switch turned off).

And Talk in the aether as me (11/18/2026, Jace): the Page tab's "The aether", after the register: opens the page with its key in the fragment (#aether=<key>, no server sees it; the page takes it out of the address at once), so the aether lets its owner in under the page's name without pasting the key. On the press only; nothing sent by the plugin.

Merged: runelite/plugin-hub#20922 merged 11/19/2026 02:51 UTC, at outside-plugin af8d683 (Jace had moved commit= one step past 11fea55, to take in the other session's "Effects at their own height, not raised twice"). The bot's compare link was its only comment; no review comments; labels plugin change and size-m (size-s until the second push).

## Update 5: the plugin switched on again (11/19/2026)

Update 4 merged 02:51 UTC and wouldn't start: RuneLite's event bus refuses a listener not named "on" and its event's name, and the goal's loot listeners were goalOnNpcLoot and goalOnLoot ("Subscribed method ... should be named onNpcLootReceived", PluginInstantiationException; found by starting the merged version in RuneLite under Xvfb). Now onNpcLootReceived (which hands the field reports theirs in the whole plugin) and onLootReceived; SubscribeTest checks every listener's name, and fails on update 4 as merged. The fixed Hub version started in RuneLite: running, both loot listeners registered.

The start check built after it (`plugin/start_check.py`, in tests.yml too): fails on update 4 as merged (the
PluginInstantiationException), passes on the fix, both the cut and the whole plugin, and on outside-plugin d6937fe
itself, the commit the fork's branch then named (restarted from the Hub's master, its update 4 branch merged).

Merged: runelite/plugin-hub#20967 merged 11/19/2026 06:02 UTC, at outside-plugin d6937fe, five hours before the bot's
"next review no sooner than 11:16:25Z" (a maintainer deleted that comment and merged it: the plugin was broken). rsbfox
commented first: don't submit to the Hub without testing in the game; run the client with `-ea`, whose assertions catch
mistakes like game methods called off the client thread, off in release. Step 3 of "Before every update" came from it.
Update 4's new code read for that kind of mistake afterwards: each game call it makes (the goal's item names and
canonical ids, the still's model) runs on the client thread (loot events, chat commands and the item search are
posted there, the side tab's buttons hand theirs over with clientThread.invokeLater); the Page tab's Talk in the
aether as me reads only the plugin's settings.

## Update 6: the key kept and found, the delve levels a death lost, more than one goal, encounters (11/19/2026, encounters 11/21/2026, rounds two and three the same day; built, waiting for Jace's test in the game)

Jace (11/19/2026): "Update 6 will include this and the other features we've added since update 5": the key (below),
the delve levels a death lost (held till now as jhmcubed/outside-plugin#27, which this update carries, so that pull
request isn't needed once it's in) and more than one goal. outside-plugin's claude/practical-rubin-pl0ob2 is the whole
cut of this folder (`hub_cut.py --check` matches), with `gradle test`, `hub_check.py` and `start_check.py` passing on it.

### The key kept and found

Jace's PC lost sburb's key on 11/19, the morning his MacBook first ran Outside (RuneLite's cloud sync between the two the likely cause; not the plugin, not the uninstall, not RuneLite's install defaults: each read in RuneLite 1.13.7's own code). His key, from his outstation, was only in Advanced, Station key: the one kept with the account is only made by Make my Outside page. And a player with only the Hub's plugin had no way to see their key at all, for another computer. So:

- A pasted key the relay takes (an update answered 200) is kept with the account too (`keepKey`), a second copy that a settings Reset or an emptied setting doesn't lose.
- **Copy my station key** in the Hub's version too, the Page tab's "Your page's key", for Outside on another computer.
- The no-page box and the "proven or vouched for already" answer say where the key is: the Page tab on a computer that shows the page (and, in the whole plugin, the outstation's settings).

Not in it, Jace's call: a proven page whose every key is lost can't be taken back (a proven name takes no challenge).

### The delve levels a death lost

A death in a delve loses every drop of its run, but the board beside the Doom of Mokhaiotl counts the run's levels all the same, so a page's odds from the board ran high for someone who dies mid-run (SaluteCFlagg, through Jace). `Delves.java` counts each level done from the game's chat ("Delve level: 3 duration: …", as the Delve Calculator plugin does), a run over once they're away from the boss, and adds a run's levels to those lost when they die in it; kept on the profile (`delveLost`) and sent as `delve_lost` beside the board, as they stood when it was last read (outstation c6d822e; the relay's half and the page's are live since 11/19/2026, outstation#64 and outside-wiki#98).

### More than one goal

Cranky, on Discord: "I'd like to have more than 1 goal item. maybe the button would be 'add a goal item' and it would just add to the list, and you'd just have to x any you don't want anymore". Jace: "we want to be able to choose ONE of the goal items to be displayed as a 3d model, while the rest of the goal items are listed under the first and each other with their dryness bars."

- **Add a goal item** (was Set my goal item; `::outsidegoal` the same) adds the item picked to the account's goals, 10 at most (`Goal.MOST`; the button waits when full, its tip says why). Each goal is a row in the Page tab's **Your goals**: a choice of the one shown (its 3D model on the page; the first added is shown, and taking the shown one off shows the first left) and a ✕. `::outsidegoal clear` takes them all off. Over the rows, **No 3D model** (Jace: "add the option to NOT show a 3D model on your page for your goal/goals list"): every goal listed on the page with its picture, none turning, none's model sent; a goal's dot turns that one again.
- Kept for the RuneScape profile as one setting, `goals` (`{"shown", "model"?: false, "list": [{"id", "got"?, "counts"?}]}`, `Goal.Kept`); the one goal kept before (`goalItem`, `goalGot`, `goalGotCounts`) is read into it once and let go.
- Sent as the keep's `goal`: the shown one as before (its model), the rest as `"more"` with no model (the relay's `keep.ts`, `GOALS_MORE`; docs/protocol.md). A change goes 2 seconds after the last press (`sendGoalSoon`), so a few ✕s in a row are one upload: the relay takes 24 an hour of every kind together. Each goal is got on its own (the collection log's line, or the loot), with the counts then.
- An item whose model can't be read is said once, not with every change to the list.

Order: the relay's half (outstation's `relay/`, e162bfc) goes live before this update: an older relay keeps only the fields it knows, so it would drop "more" (the goal at the top still shown), not refuse it. Then ghillie's profile (the list under the goal) synced to outside.wiki, and its `ON_THE_HUB.goals` on once the Hub has merged this.

### Encounters (11/21/2026)

Jace (11/21/2026): "include it in update 6 along with our other changes". Encounter Recorder (Mr Gnome's, on the Hub, BSD 2-Clause) folded into Outside as the part `encounters` (hub_cut.py, now in SUBMITTED), so a player needs only Outside: plugin/README.md, "Encounters", has all of it; ghillie's claude/outstation.md, "Encounters on Outside: the night's design", the why.

- **Recorded to the player's computer**, in `.runelite/plugin-data/outside/encounters` (`getPluginDirectory()`, which needs the descriptor's `internalName = "outside"`, the Hub's own name: the Hub's rules let a plugin's files go only through `Filepath`), in his file format (his docs/FORMAT.md, format 6) with Outside's additions in new fields and the new line kind `obj_anim`, so his replay and outside.wiki read both plugins' files. On a thread of its own, crash-safe as his; the newest kept within "Keep up to (MB)" (200).
- **By itself at bosses and raids** (RuneLite's Discord plugin's boss and raid areas, `Presence`; not Wintertodt or Tempoross) and for listed NPC ids (his list, and now a form change too), with "Record my encounters" on (on to begin with) and a page for the character; **by hand** from the side tab. **Ends** on the kill (the game's count line), the player's death (not in a raid) or leaving; splits at 5,000 ticks where his stopped. **Never** in the Wilderness, a PvP area or on a PvP or Deadman world (`OutsidePlugin.held`).
- **His gaps closed**, each checked in the local world's test fight (`fightcheck.py`: 55 of 56 on time, the sound untested for want of an audio device): the starting state (varps, ground items, graphics, projectiles in flight), a restarted animation, the raids' friends-chat completion lines (names taken out), objects' animation changes, projectiles over in a cycle.
- **Left out entirely**: mouse presses, clicks as his recorder writes them (the option, the target's name, the cursor), their screen places, the interface layout, markers, hotkeys and his overlay. (Round five, 11/21/2026, adds only which kind of click the game answered with its cross, "walk" or "act", and where in the scene: never the cursor.)
- **The side tab's third tab, Encounters**: Record my encounters, Record now / Stop, the recent ones (who, when, how long, killed or died), each with Put on my page (a window first, saying what was taken out and what goes), shown to anyone, Open, and ✕.
- **Sent only on the player's press** (round one; since round two, below, each goes up by itself unless the player switches that off): the recording stripped exactly as the page's strip.js strips one (other players' names, other people's chat, exact XP; checked byte for byte against strip.js), to the relay's existing `POST /fights/<channel>?key=`. Opening the tab reads `GET /fights/<channel>?key=` (what's on the page, whether a new one starts shown, and whether the relay takes encounters at all: its fights are off until Jace switches them on, and the tab says so plainly).

**For the reviewer.** This adds the first thing in the Hub's version that reads other players: with "Players around you" on (as his default), a recording keeps the players near you (positions, gear, animations), as Encounter Recorder does on the Hub. It's on the player's computer; only Put on my page sends one fight, every other player's name taken out first (in any text too) with their chat. The manifest's `warning=` gains it:

```
warning=This plugin submits your gear, stats, quests, diaries, slayer task, what you're doing (as Discord shows it), your account hash and your IP address to a 3rd-party server when you press Update my page, and hourly; and each boss fight it records as it ends (with a moment of its scene), other players' names taken out, unless you switch that off. Your Outside page shows them publicly.
```

(Not used, and never to be: the reviewer's warning from the first update stays for good, "covering you for current and
future uses" ("The first update, merged", above); an update changes only `commit=`.)

The order: nothing on the relay or the page changes for it (the routes are the relay's own since 11/20/2026); the relay's `FIGHTS` switch stays Jace's call, and until it's on the tab says encounters aren't taken yet and keeps them on the computer.

### Encounters, round two: each one up by itself, kept for good, featured, its scene moment (11/21/2026)

Jace (11/21/2026, his answers to the night's lab): "having it automatically upload every encounter takes the tediousness
out", with some kept on the page for good, any taken down from the side tab, and the featured one's moment kept.
ghillie's claude/outstation.md, "Encounters, round two", has the design; plugin/README.md, "Encounters", all of it;
docs/protocol.md, "The Outside plugin as a sender", the routes.

- **Put each encounter on my page** (a new setting, on to begin with; also a box in the Encounters tab): each recording
  goes up by itself as it ends (`EncounterQueue`: one at a time, off the client's thread; a 429 waits its Retry-After;
  out of reach, later, never twice: one whose answer never came is looked for on the page first). Never one stopped in
  the Wilderness or PvP. Shown or kept to themselves as the page starts new ones (the relay's `public_default`), unless
  the player ticked otherwise in its row. The confirm window is only for **Put on my page** now (with the switch off, or
  for one that didn't go).
- **The rows:** on your page ✓ · Open; **keep for good** (`?kept=`, "N of 12 kept for good", the relay's 409 said);
  **shown to anyone**; **feature** (`?featured=1`, which keeps it); **take down** (`DELETE`, after asking; never up
  again by itself); ✕ (the local file and its moment).
- **Its scene moment**, captured from the client's own scene round the kill and its drop (or the player's fall), sent in
  the same upload (`moment`, `moment_tick`): `EncounterScene` (a rolling buffer of the last 9 ticks' moving models, a
  frame every 2 client cycles; 0.47 ms a frame on the client's thread in the local world, the buffer 11-16 MB; the
  still scene read once at the kill) and `EncounterMoment` (the dots and the file, ghillie's MOMENT-FORMAT.md version 2,
  byte for byte moment.js's writer on its golden vectors); the ground items' names and GE/HA prices as RuneLite's Ground
  Items plugin shows them (ItemManager). The recording now waits up to 12 ticks after a kill for the drop to land, and 6
  past one that does (it ended 5 after the kill before).
- Checked: `gradle test` (150, the cut's below), hub_check.py and start_check.py both ways, and the local world with a
  local relay (plugin/README.md, "How round two was checked").

**The Hub risk, plainly.** The reviewer agreed to sends on the player's press ("Update my page") and an hourly sync
(11/16/2026, "The reviewer's second answer"); not to a send after every fight that nobody presses. This is new ground:
a recording (other players' names taken out, their chat too, but their positions and gear kept unnamed when "Players
around you" is on) leaves the player's computer with no press. The update's description says so plainly, the setting's
own words say so, and the manifest's `warning=` above names it. If the reviewer objects, the fallback is ready in one
line: `encounterSend()`'s default to false (then nothing goes without a press, as in round one), and the description
updated to match. That call is Jace's before it's sent: on by default (his ask) or off by default (the safer review).

**Jace's in-game steps for round two** (with the relay's fights on, `FIGHTS` "on", in the same run as the steps below):

1. In the Encounters tab: **Record my encounters** and **Put each on my page** both ticked; "N of 12 kept for good on
   your page" under Recent encounters once the tab's read the page.
2. Kill a boss you do (one with a drop on the floor, ideally): the recording ends a few seconds after the drop lands; a
   few seconds later its row says **on your page ✓** without anything pressed. **Open**: its page plays; your page's
   stage (or the encounter's tile) shows its moment turning, the drop on the ground with its name and price as Ground
   Items shows it in the game, a beam over a drop worth over 1M.
3. **keep for good** on it: "1 of 12 kept". **feature** on another: it says ✼ featured, and is kept too. **take down**
   on a third: it asks; then the row says "taken down from your page", and your page no longer lists it.
4. Die to a boss once (if you're doing one anyway): it goes up too, its moment your fall.
5. Untick **Put each on my page**, kill again: the row stays with **Put on my page**; press it: the window says what's
   taken out, then it goes up.
6. Close RuneLite right after a kill (before its row says on your page): next start, it goes up by itself within a
   minute or so, once only (your page lists it once). Not tried in the local world: if it doesn't, Put on my page
   puts it up, and say so.

### Encounters, round three: a raid whole, its chest as the moment, crash leftovers and Record now sent (11/21/2026)

Jace (11/21/2026): "Put each encounter on my page" stays on by default; recordings a crash left are sent by themselves at
the next start; "Record now" recordings go up by themselves too ("in case someone wants to record something that isn't
a fight, like them and their friends emoting together"); "it should be the whole raid when it's a raid and if it's just
an individual boss outside of a raid it will be a recording of the fight with that individual boss"; "A raid should
record from entering through clicking the door to leave the treasure/chest room at the end of every raid"; "no reward
chests in this game put your loot on the ground unless your inventory is full"; and bosses whose corpse you loot
(Araxxor's, the Maggot King's). ghillie's claude/outstation.md, "Encounters, round three", has the design; plugin/
README.md, "Encounters", all of it.

- **A raid is one recording, from entering to leaving its treasure room.** The raid's completion line, each room's
  "Challenge complete", a boss's count line inside it, a death and the loot all go on; it ends the first ticks the player
  is out of the raid after it's completed or looted (the exit's click and the map leaving: Tombs of Amascut's treasure
  room, Osmumten's Burial Chamber, counts as the raid; its lobby, Jaltevas Pyramid, doesn't, and starts nothing), or 30
  minutes after the completion line, or at 3 hours in all; a client closed, a log out or a hop end it as before.
- **Its parts go up as one.** Past 5,000 ticks a recording is still split into parts on the computer (as Encounter
  Recorder's files are); the parts aren't sent one by one: the last part's row stands for all of them, and what goes up
  is the parts joined, the ticks running on (`EncounterFiles.eachJoined`).
- **The loot, read from the game itself** (not the Loot Tracker plugin): a `loot` line in the recording when a reward
  window opens with its reward inventory (the windows RuneLite's Loot Tracker reads: Chambers of Xeric, Theatre of Blood,
  Tombs of Amascut, the Fractured Archive, Barrows, the Lunar Chest, the Fortis Colosseum), Doom of Mokhaiotl's pile
  claimed, or a corpse looted (an NPC's Loot or Harvest after a kill: what the inventory gained). Its moment is the
  chest's opening, with the window as the player saw it laid over (a picture of that window, cropped from the frame the
  client drew, carried in the moment file beside the recording; it leaves only with the encounter). A boss outside a
  raid with a corpse waits for it to be looted or to go (5 minutes at most).
- **Crash leftovers and Record now:** a recording the client closed or crashed in the middle of is packed at the next
  start and goes up by itself (with the switch on, only on the character it was recorded on, never twice). Record now's
  go up by themselves too.
- **The Hub risk, the same as round two's, a little wider:** a Record now recording isn't a fight; it goes with no press,
  as every other. The words of the setting and the update's description say "each recording".

**Jace's in-game steps for round three:**

1. **A raid, whole:** with Record my encounters and Put each on my page ticked, do a raid you do (any: Chambers of
   Xeric, Theatre of Blood, Tombs of Amascut, the Fractured Archive). The lime line starts as you enter and keeps going
   through every room, the completion line and the chest. Open the chest and take the loot; the line keeps going. Click
   the exit (the door, the stairs, the portal) and leave: the line stops within a couple of seconds and the row says
   **completed**, its length the whole raid. A few seconds later it's **on your page ✓**: its page plays the whole raid
   from the entrance to the treasure room's exit, and its moment (on your page's stage or its tile) is the chest
   opening: you at the chest, its animation, then the reward window as you saw it, its title and items.
2. **A raid past 50 minutes** (if you do one that long): the folder holds two or more parts; the tab lists one row; the
   page plays it whole, no jump at the 50-minute mark.
3. **A boss with a chest:** the Moons of Peril (Record now there, or list their ids in the settings), Barrows (Record
   now), or the Colosseum: open the Lunar Chest, the Barrows chest or the Colosseum's: the moment is the chest opening
   with its window. A boss with a corpse to loot: kill Araxxor (or the Maggot King) and loot the corpse: the recording
   ends a few seconds after the loot, and the moment shows the items coming into your inventory.
4. **A boss outside a raid** (Vorkath, Zulrah…): one recording a kill, as before.
5. **Record now:** press it, emote with a friend for half a minute, press Stop: it goes up by itself.
6. **A crash:** start Record now, then end RuneLite's process (Task Manager, End task) mid-recording. Start RuneLite
   again and log in on the same character: within a minute or two the row is **on your page ✓**, once (your page lists
   it once). Log in on another character first: it waits for the right one.

### Encounters, round four: a delve whole, a corpse's forfeit, a pet as the moment (11/21/2026)

Jace (11/21/2026): Doom of Mokhaiotl's "loot 'chest' is Doom's burrow that you can either claim your loot from or
descend deeper. Every doom/delve level as the player descends should be one continuous encounter recording, and it
should only end when the player dies or after they claim their loot and press the leave button on the burrow";
Araxxor's corpse has "Harvest" and "a right click option to destroy the corpse of Araxxor for a higher chance at the pet
at the cost of receiving no loot"; the Royal Titans "you also pull the loot from their corpse"; and "Pet rolls from
bosses/raid loot chests are counted as moments, correct?" (they weren't). ghillie's claude/outstation.md, "Encounters,
round four", has the design; plugin/README.md, "Encounters", all of it.

- **A delve is one recording.** No area of RuneLite's names Doom's arena, so Doom of Mokhaiotl appearing (any of its
  three forms) starts it (with Record my encounters on). Each level's kill count and "Delve level" lines, the burrow's
  window and Descend all go on. It ends with the player's death, or after the claim (the game's own claim script, as
  RuneLite's Loot Tracker reads it) and the burrow's **Leave** a few seconds on; a claim and a teleport out ends it too;
  unclaimed and out of the delve a while (a teleport), "left". Its moment is the claim's window as the player saw it,
  or the fall.
- **A corpse's forfeit:** Araxxor's **Destroy** and the Royal Titans' **Sacrifice** (the wiki's names; the Titans'
  third choice, **Take pages**, counts as their loot). The recording waits for the choice as it waits for a Harvest or
  Loot (the Titans' corpses by either titan's name: the count line names neither); a forfeit writes a `loot` line with
  no items (`"choice": "destroy"` or `"sacrifice"`; a looted one says `"harvest"`, `"loot"`…), and its moment is the
  kill and the destroying, or the destroying alone when the kill's too long before.
- **A pet joins its moment.** The game's line (as Dink reads it: "You have a funny feeling like you're being
  followed.", "You feel something weird sneaking into your backpack.", "...would have been followed..."), then the pet
  beside you or in your backpack, joins the stretch it came with: "the kill, its drop and a pet", "the chest and a
  pet", "the loot and a pet". A pet far from any of those is the moment by itself. The chat line is shown as the game
  drew it (a picture of the chatbox's row, the same way the reward window's is taken), the pet named in the moment.
- **Nothing new is sent or asked:** the pet's line is the game's own message to the player, already in the recording.

**Jace's in-game steps for round four:**

1. **A delve:** go down to Doom of Mokhaiotl with Record my encounters ticked: the lime line starts as Doom appears.
   Finish a level, open the burrow, **Descend**; finish another (the line keeps going through both). Open the burrow,
   **Claim and Leave**, take the loot, press **Leave**: the line stops a few seconds later, the row says **claimed**,
   its length the whole delve. Its moment is the burrow's window as you saw it at the claim. (Or die in a delve: the row
   says **died** and the moment is the fall.)
2. **Araxxor:** kill it and **Harvest**: the moment shows the loot coming into your inventory. Next kill, right-click
   **Destroy** (and answer the prompt): the recording ends a few seconds after the corpse goes; its moment is the kill
   and the destroying (or the destroying alone after a long wait), no window.
3. **The Royal Titans:** kill both, then **Loot** one: the recording waits for it, and the moment is the loot coming
   into your inventory. (**Sacrifice** next time: as Araxxor's Destroy.)
4. **A pet** (whenever one comes): its moment holds the pet's line as your chatbox showed it, low on the left, and the
   pet beside you (or the backpack line). Nothing to do but hope.

### Encounters, round five: each reward window as you saw it, the click crosses (11/21/2026)

Jace (11/21/2026): "I'd like if the replay showed loot too for each level, just as the replay shows the loot for the
chest at the end of the raid"; then "I just want to make sure the loot and inventory windows look clean and true to the
game in the replay viewers, and to the moments as well"; and click markers, "pink or lime, just as we use for our left
click animations on the website". plugin/README.md, "Encounters", has it all.

- **Each reward window, as your client drew it, goes in the recording** (a `window` line, and `window_close` when it
  goes): a raid's or a boss's reward chest every time it opens, Doom's burrow at every level (before you descend or
  claim) and the claim, and the pet's chat line. The picture is the window's box only, cut from the frame RuneLite
  already hands plugins (the same way round three's moment picture was taken; the burrow's window, which lies over the
  whole game view, cut to what it draws), written as a PNG as small as it goes without changing a pixel: 7 to 20 KB a
  window in the local world. The replay lays it over its view at that tick, pixel for pixel, where the game had it.
- **No picture of the inventory:** a corpse's loot comes into the replay's own inventory panel (the recording's
  inventory lines, as before), and the moment shows the items gained as a plain panel in the game's colours.
- **The click crosses:** a `mark` line for each click the game answers with its cross: "walk" (the yellow cross) with
  the tile walked to, or "act" (the red cross: an NPC, a player, an object or an item on the ground) with whom (by its
  index in the scene, never a name) or the object's tile. Never where the cursor was, never the option's words.
- **Nothing new is sent or asked:** these are part of the recording, stripped as before (a window's title is searched
  for other players' names; its picture is the player's own window).

**Jace's in-game steps for round five:**

1. **A delve, level by level:** with Record my encounters ticked, finish a level and open the burrow; **Descend**;
   again; then **Claim and Leave** and **Leave**. On your page (or the file opened in the replay), play it: at each
   level the burrow's window appears over the view at the tick it opened, exactly as you saw it (same size against the
   scene, sharp), and goes when you closed it; the claim's too. The timeline has a small lime chest where each opened;
   hovering it says the window's title.
2. **A raid's chest** (or Barrows, the Lunar Chest, the Colosseum): open it, close it, open it again: the replay shows
   the window each time it was open, centred, as the game shows it.
3. **Clicks:** in the replay, a lime cross where you walked and a pink one on what you attacked or clicked, at the
   moment you clicked (the drawing panel's **click crosses**, or x, turns them off).
4. **The panels:** the readout's **worn and carried** shows your inventory, worn equipment and prayers at every tick,
   with the game's tab stones to switch between them: eat, sip, switch gear and pray in the fight and watch each change
   at its tick. (i puts all three over the view as well.)
5. **A pet** (whenever one comes): its chat line appears flush in the replay's bottom-left corner at the tick it came.

### Encounters, round six: the Gauntlet and the Fortis Colosseum, each run one recording (11/21/2026)

Jace (11/21/2026): the Gauntlet (and the Corrupted Gauntlet) and the Fortis Colosseum should "start recording upon
entering the instance. each one has an object to click on to enter." All three are minigames to RuneLite's Discord
plugin, not bosses, so nothing started them before. plugin/README.md, "Encounters", round six, has it all.

- **The start:** the click on the way in (the Gauntlet's **Enter** or **Enter-corrupted** in its lobby; the arena's
  **Entrance** in the Colosseum's lobby), then the map of its instance: the recording starts as it loads, named "The
  Gauntlet", "The Corrupted Gauntlet" or "Fortis Colosseum". The places are RuneLite's own (Discord's areas, the
  Screenshot plugin's Gauntlet regions) and the objects the game's (revision 242's cache), none guessed.
- **A Gauntlet** is the prep and the Hunllef: its completion line ends nothing; sent back to the lobby, it waits for
  the **Reward Chest**. That chest has no window (the loot goes straight into your inventory), so its loot is read as a
  corpse's is, from what the inventory gained, and the moment is "the loot", the items shown on a plain panel titled
  "The Gauntlet". It ends a few seconds after the chest, or with your death, or on leaving the Gauntlet before the
  kill.
- **A Colosseum** is every wave: no wave's line or Sol Heredit's count line ends it. The rewards chest's window (already
  read, as the Loot Tracker reads it) is its moment, and it ends a few seconds after you shut that window (the claim),
  or once you're out of the arena; or with your death, or on leaving with nothing claimed.
- **Kill counts with the game's colour codes:** the kill count lines are read with or without the colour code the game
  has put in front of the number since its 08/26/2026 update (RuneLite's own chat commands and Dink read it the same).
- **Nothing new is sent or asked.**

**Jace's in-game steps for round six:**

1. **The Gauntlet:** with Record my encounters ticked, click **Enter** on the Gauntlet in its lobby: the lime line in
   the Encounters tab starts as the Gauntlet loads, named **The Gauntlet**. Prep, kill the Hunllef: the line keeps
   going through the kill and back to the lobby. **Open** the Reward Chest: the line stops a few seconds later and the
   row says **looted**, its length the whole run. Its moment (on your page) is you at the chest, your loot on a panel
   titled "The Gauntlet".
2. **The Corrupted Gauntlet** (if you do it): the same with **Enter-corrupted**, named **The Corrupted Gauntlet**.
3. **Leaving or dying:** another run, leave by the starting room's Teleport Platform (or die): the row says **left**
   (or **died**) a few seconds later, and nothing starts again till you're out of the Gauntlet.
4. **The Fortis Colosseum:** click the **Entrance** in the Colosseum's lobby: the line starts as the arena loads,
   named **Fortis Colosseum**. Clear a wave or more (each "Wave completed" line goes by), then search the rewards chest
   and claim: the line keeps going until you leave the arena, then the row says **claimed**, its moment the chest's
   window as you saw it. (Die in a wave instead: **died**.)

### Encounters, round eight: Jace's own raids (11/21/2026)

Jace's first Fractured Archive raids as recorded by update 6's plugin (five on his page): three went up without a
moment, the two that had one were "half of my poh and half of the moia arena after we died", a raid came up as two
encounters, and "sometimes ... the plugin doesn't start automatically recording when I enter the fractured archive".
Read from his own files (ghillie's claude/outstation.md, "Encounters, round eight", has each one tick by tick):

- **The Archive's first room and its Nexus are the raid.** RuneLite's Discord plugin names the Fractured Archive by eight
  regions (`DiscordGameEventType.RAIDS_THE_FRACTURED_ARCHIVE`, 1.13.7); the Archive Guardian's room and the Nexus
  between the bosses are a ninth, 16471, as an instance's template. So no raid started recording until the second boss
  (Ezekiel), and a wait at the Nexus past 50 ticks (the Quartermaster's shop) ended it as "left", the rest of the raid a
  recording of its own (his E12y… and zlOv…, 40 s apart). `Encounters.RAID_ROOMS` counts 16471 as the raid, only in an
  instance. A death never split one: a dead raider spectates in the room's instance until it ends, then goes on with
  the party ("You will respawn when your party completes or fails the challenge").
- **A raid's own state counts too**, wherever the game puts a dead raider: Chambers of Xeric's `RAIDS_CLIENT_INDUNGEON`
  (the Raids plugin's IN_RAID) and Theatre of Blood's `TOB_CLIENT_PARTYSTATUS` 2 or 3 (inside, or dead and spectating).
- **The raid over for the player** ("You failed to survive the Fractured Archive.", "You were unable to rejoin your
  party."): the first ticks out of it are the end, "failed", not 50 ticks later in the lobby or the house.
- **A moment never crosses a map load.** Each frame of the scene knows its map; the stretch is cut where it changed,
  keeping its anchor's side; the still scene is the one taken on that map at the anchor's own event: a fall's at the
  death, in the arena. It used to be read as the recording ended, by then in his house: two moments mixed the house's
  ground with the arena's last seconds, and three failed outright (nothing of the house near where he fell).
- **The buffer lets go**: shapes no kept frame has (every projectile and graphic, a player at each gear switch) went on
  counting toward its 96 MB; in his 7,882-tick recording of three raids it filled, no frame was taken after, and the
  chest's opening went without a moment. Let go each tick now.
- **Every encounter goes up with a moment, or says why**: the upload's meta carries `moment_missing` (the relay keeps
  only the fields it knows, so it's in the upload, the plugin's log and its index until the relay keeps it).

Checks: gradle test (EncounterMapsTest: the cut, the still scene's map, his raid fall, a fall just before the map goes,
three falls and a chest, a reason with none, the buffer, the Archive's rooms, the lines that end a raid), hub_check,
start_check both ways, `hub_cut.py --check`.

### Edit my page: arranging the page and its theme song (11/21/2026)

Jace (11/21/2026), of editing his own page and adding a song: "Build it, they should be a part of update 6". The part
`arrange` (hub_cut.py, in SUBMITTED): **Edit my page** beside Open my page in the side tab. On the press only, the plugin
makes a token, hands it to the relay with the page's key (`POST /edit/<channel>?key=`, docs/protocol.md "Editing the
page from the page") and opens `outside.wiki/<name>#edit=<token>` (with `?code=` when it's friends only). On the page,
for 2 hours, "arrange this file" (move and hide its sections and the top of the file's panels) and the theme's link box
(a SoundCloud, YouTube or Spotify link, shown in that platform's own player when a visitor presses it); every visitor
then sees the page as arranged and the song, with no controls. The token can do nothing else. Nothing new is sent from
the game: a token and a press. `Attach.editUrl`/`editPage` (AttachTest), the hook beside `tendChat`.

Order: the relay's routes (`/edit/`, the keep's `layout`) go live first; then outside.wiki's sync, which carries
arrange.js, hero.js and theme.js for the first time; then this update.

### Jace's test in the game, for the whole update

`py run.py client` in a checkout of jhmcubed/outside-plugin at the exact commit the fork will name (run.py starts RuneLite with `-ea`), logged in. The client's log mustn't show anything from `wiki.outside` failing at any step.

1. **The key:** paste your station key in the plugin's settings and press Update my page (it should update). Then in the Page tab, Copy my station key: the key on the clipboard is that one.
2. **Goals, carried over:** with the goal you set before (one), open the Page tab: it's the one row under Your goals, its dot filled. Your page still shows it turning.
3. **Goals, the list:** press Add a goal item and pick an item, twice more: three rows, the first still shown. Pick another row's dot: a couple of seconds later your page turns that one, the others under it with their kills and bars. ✕ the shown one: the first left is shown. Pick No 3D model: a couple of seconds later nothing turns on your page, every goal listed with its picture; pick a goal's dot and it turns again. `::outsidegoal clear`: every row gone, the page says no goals. Add ten: the button greys out, its tip says ten is the most.
4. **The delves:** if you're doing the Doom of Mokhaiotl anyway, die in a delve after finishing a level or two, then read the board beside the boss and press Update my page: your page leaves those levels out of the goal's odds where they drop (Show what's sent shows `delve_lost`). Not needed if you're not there: its counting is tested (`DelvesTest`).
5. **Encounters, by hand:** the side tab's third tab, **Encounters** (its name whole, not cut short). Record my encounters is ticked. Press **Record now**: the button says Stop and a lime line under it counts the time and size. Do anything for half a minute (fight a goblin, cast at a dummy), press **Stop**: a row comes under Recent encounters (who, when, how long), and the folder (Copy the folder's place, pasted into Explorer) holds a `.jsonl.gz` of that name. Open it in Encounter Replay (encounter-replay.pages.dev) too: it should play there as his own do.
6. **Encounters, by themselves:** go to a boss you do (any of Discord's bosses: Vorkath, Zulrah, the GWD rooms, the Giant Mole…): a recording starts as you arrive (the lime line, without pressing anything). Kill it: the game's kill count line ends it a few seconds later and the row says **killed**; the next kill there starts the next with your first hit. Leave by teleport: one running ends ("left"). Don't press Record now in the Wilderness: it should say no; walking into the Wilderness while one runs ends it at once.
7. **Putting one on your page:** only once Jace has switched the relay's fights on (`FIGHTS` "on"); until then the tab says "Outside.wiki isn't taking encounters on pages yet" and Put on my page is greyed out. Then: **Put on my page** on a row: a window says what's taken out (exact xp, and other players' names if any were near) and asks; OK: the row says "on your page" with **Open**, which opens outside.wiki/<you>/fight/<id> and plays it. Untick **shown to anyone** (or tick it): your page's own list follows. ✕ a row: it asks, then the file's gone from your computer (one on your page stays there).
8. **The client closing mid-recording:** start one, close RuneLite's window: it closes as before (a second or so), and the next start lists that recording, ended "client closed".
9. **Edit my page** (once the relay and outside.wiki have it): in the side tab, press **Edit my page** beside Open my page: the line under it says it's opened, and your browser opens your page with **arrange this file** under your name and a box for your theme song in the right margin (or the ✼ tab at the bottom right in a narrow window). Move a section (drag its bar, or its arrows), hide one with its eye, pull a panel at the top wider, press **done**: it says it's kept. Paste a YouTube, SoundCloud or Spotify link in the theme's box and press **set**. Then open your page in a private window (or another browser): it's arranged as you left it, the hidden section gone, your song in the margin to press, and no arrange button or link box. Press **as it was** in the first window: everything goes back for everyone. Twelve hours later the link stops working (the page says so); Edit my page again makes a new one. (Since round nine, 11/21/2026, Edit my page opens the page with the register's owner link, the same as the register's own button, now also called Edit my page: the encounters' moments and the register work from it too.)
10. **A raid, whole** (round eight): enter the Fractured Archive: a recording starts in the Archive Guardian's room (the lime line, nothing pressed). Stay at the Nexus between bosses as long as you like (the shop): it goes on. If you die, it goes on through the spectating and the next rooms. It ends as you leave the chest room ("completed"), or a few seconds after the raid's failed ("failed"). On your page it's one encounter, its moment the chest's opening, else your last fall in the arena you fell in, with no other place in it.

### Update 6: what to try in the game (11/22/2026)

The cut: jhmcubed/outside-plugin at e6da89f (`hub_cut.py --check` matches; it was 9e24eaf before goal reordering and the delve levels lost came out, 11/22/2026). Its `gradle test`, `hub_check.py` and
`start_check.py` passed on 11/22/2026 ("Plugin OutsidePlugin is now running", nothing of its own failing after). Jace's
part, `py run.py client` in outside-plugin at that commit (RuneLite with `-ea`), logged in, `.runelite\logs\client.log`
open: nothing naming `wiki.outside` failing, and no "must be called on client thread", all the way through.

1. **It starts:** the side tab opens with its tabs; nothing in the log at login.
2. **The key kept:** the Page tab shows "Your page's key"; Copy my station key copies it.
3. **More than one goal:** Add a goal item, pick one; add a second; change which is shown; ✕ one. outside.wiki/sburb
   follows within seconds (the shown one turning, the rest listed). "No 3D model": the page shows its picture only.
4. **Encounters:** Record my encounters on; kill a boss: it ends on the kill, is in the Encounters tab, goes up by
   itself, and is on the page with its moment within about a minute. In its row: keep for good, feature, take down
   (the page follows). Record now and Stop by hand. If it comes easily, a raid or a delve: one encounter start to finish,
   a death not splitting it. A chest's loot window in the moment as drawn.
5. **Edit my page:** opens the page as its owner: arrange, the theme, even the columns, right-click on encounters.
6. **The delve levels a death lost** (only if he's doing Doom): a death mid-delve, the board's count beside the boss
   the levels done.

Then: the warning with recorded fights (above) on the fork's file, the commit= there, and once merged the page's
`ON_THE_HUB.goals` on and the revision log's entry for the plugin.

## A fix: a corpse's loot (built 11/25/2026, not sent)

Jace, of BigSneezi's Araxxor tiles: "not sure why dragonwarhammer is showing up as his loot, that is one of the
weapons he is using". Read from his twenty recordings (the relay's), two faults in `Encounters.corpseLoot`, there since
round three:

- **The last fight's click.** The click on a corpse (`clickedTick`, `clickedKind`...) was kept from one recording to the
  next, while each recording's tick count starts again at 0. So in the next fight, any change to the inventory up to six
  ticks before the last click's tick (a potion drunk) passed `whole() - clickedTick > CORPSE_TAKE` (negative) and was
  taken for the corpse's loot: everything the inventory had gained since the recording began (the warhammer and
  defender switched in after his opening special attack, a lower dose), and "corpse" was then looted, so the real
  loot a few ticks later went unkept. 7 of his 19 fights. Now: the click is cleared with a new encounter, and
  `clickedWithin(n)` refuses a click from the future (the Gauntlet's chest and the loot line's place too).
- **A dose drunk.** The first change after the click was taken whole, so a dose drunk or a pie eaten as the corpse was
  clicked was the loot (a Prayer potion(3) alone, where the corpse gave Rune platelegs × 2). Now `lootGained`: each
  change against the one before, less what the worn equipment lost over it and any item the change used up in another
  form (the same name less its dose or "Half a"); the first change with something left is the loot.

The page puts the recordings already up right from their own lines (ghillie's `replay/3d/moment.js`, `corpseCheck`), so
this is for the recordings to come. Checks: `gradle test` (208, `EncountersTest.aCorpsesLootIsWhatCame` new),
`hub_check.py` passed. Not yet: the cut, `start_check.py`, the local world's Araxxor (or a boss with a corpse) killed
twice in a row with a potion drunk before the second harvest, and Jace's word. A fix on its own: it goes after update 7,
alone or with update 8 as Jace says.

## Fixes: the ground under bridges, graphics not started yet, a moment for every fight (built 11/26/2026, not sent)

From Jace's list of what looked wrong on outside.wiki (ghillie's claude/outstation-log.md, "The encounter viewer's
fixes from Jace's list" and "The encounter viewer, round two"). Three fixes; the page puts the recordings already up
right where it can (the ground under bridges from the instance's templates; the rest is for the recordings to come).

- **The ground under a bridge** (`Encounters`, the scene's scan; `objectBelow`). Where the tile on plane 1 is a bridge,
  the client moves that column down a plane and hangs plane 0's own tile under it (`Tile.getBridge()`); the scan read
  only `tiles[plane][x][y]`, so none of that tile's objects were recorded: the Theatre of Blood's Nylocas room lost its
  web (the floor went black), the Leviathan's arena its cracked plateau and its edge walls. Now each is written with
  `"below": true` and `pl` 0.
- **A graphic before its start** (`EncounterScene`). A moment kept every graphic object, started or not; the client
  draws one only from its start cycle. Yama's fire wave is 514 tile graphics sent in one tick, each starting up to 735
  cycles later, and the whole wave was in his moment at once ("flames covering the entire arena").
- **A moment for every fight** (`EncounterScene`, `EncounterShelf`). Five of the relay's fights had none: vaerric's two
  Fractured Archive raids ("Java heap space": a raid chest's moment is 26-33 MB before it's packed), a Nex fight he and
  SendTherapy both left by teleport with her alive ("the map it happened on was gone before its still scene was read"),
  and don_danz's Phosani's Nightmare (no reason noted: the making never finished that session). Now: a still scene kept
  while recording (every 5 ticks, or after 2 when you've moved 4 tiles; about 1 ms of the client thread) and used when
  the map has gone; each try that runs out of memory starts a smaller one (tracks at an eighth of the budget and half
  the still dots, then the anchor's frame alone at a quarter: `taken.smaller` says how many times); any Error on the
  moment's thread caught and noted; the summary's follow-up always run so a failure never holds the send; and a
  `momentDue` mark in index.json, so a moment RuneLite closed before says why on the next upload.

Checks: `gradle test` 216, 0 failures (new: `EncounterMapsTest.aTeleportOutKeepsTheFightsGround` and
`theKeptGroundIsReadEveryFewTicks`, `EncounterMemoryTest.aClientShortOfMemoryGetsASmallerMomentNotNone`,
`EncounterQueueTest.aMomentNeverFinishedSaysWhyNextTime` and `aMomentsFailureNeverHoldsTheSend`). Not yet: the cut,
`hub_check.py`, `start_check.py`, the local world, and Jace's word. To try in the game (the local world where it can):
the Theatre of Blood's Nylocas room or the Leviathan recorded, its file's `obj` lines with `"below"` there; Yama's fire
wave in a moment (only the band the game showed); teleport out of a boss with it alive (a "round this tick" moment on
the boss's ground); stop a recording by hand and close RuneLite at once (the next upload gives the new reason); a raid
chest (its moment still made, the frame time unchanged). README.hub.md's three new pictures (character.gif and replay.gif at
50 fps, encounter-page.png) are pinned to outstation 4d3b3d7's plugin/assets for now; at the cut they can be pinned to
the outside-plugin commit that carries them, as the others are.

## Visits: the Corporeal Beast's teleport in and out as one trip (built 11/28/2026, for update 8; not cut yet)

Jace: "the meta strategy for killing the Corporeal Beast is to teleport in, lower his defence, and then teleport out, and
repeat this many times. As you can see from phas3r_im's page, he has many 15-20 second recordings doing just this
strategy. How can we make it so these short trips don't spam someone's profile?", then "yes build the fix". Each dip was
a recording of its own (phas3r_im: 15 of 11-38 ticks, each ended "left", Corp alive), and a page keeps its newest 20, so
they pushed his older fights off it.

- **The plugin** (`Encounters`): a recording at a boss's area outside an instance (`visitPlace`: the Corporeal Beast's
  cave; not a raid, a delve or a run) that ends "left" keeps a trip open; the next at the same boss within ten minutes
  (`VISIT_GAP_MS`, `visitJoins`) joins it, and so does the kill, which ends it as any trip ends. The first visit's header
  was written before anyone knew, so its trip goes in its end line (`EncounterStrip` reads it there when the header has
  none). The trip's id starts "visit" (`newVisitId`, 14 characters: the relay's 8 to 22 hold), so the page counts it in
  visits. A visit's walk out isn't sent as a trip's tail. Nothing new is sent. Tests: `TripsTest` (three new); `gradle
  test` 221, 0 failures.
- **The relay** (`fights.ts`, `fightGroups`, deployed 11/28/2026): a trip, or a run of short visits (each under 100
  ticks and survived, the next within ten minutes of its end, the run ended by the first that isn't one), counts once
  against a page's 20 (`trimFights`), so dips never push a page's other fights off. Test: fights_test's "visits".
- **The page** (ghillie's `replay/visits.js`, `fights.js`, `fight.js`): the same rule groups the recordings sent before
  update 8 (no trip) into a trip of their own, so a run is one tile ("15 visits ✼ 2:56 ✼ left") played end to end on its
  own page ("a trip ✼ 15 visits", each mark "visit n"). A fight kept for good stays its own tile, as in any trip.

Cut into update 8 (11/28/2026, Jace: "yes start 1 and 2"): outside-plugin 41b2f8e, then the local world caught a fault
of the first version: whether a recording was in an instance was asked as it ended, when the player had walked out, so
every instance's walk out counted as a visit (mole d, vorkath a, b: the trip's end lost; c sent; e one recording). Now
it's asked as it begins (`recInstance`); ca05744. The README's two animations as animated WebP (below): 6d74301.

## Update 8 sent (11/30/2026): outside-plugin 650693ee9fd86fccd65ef049b19fb70c1bc8da5d

Jace: "send it", on 650693e, after his own Mad Angel trips in the game (one trip tile, Kept for good with the
page-only raid). The local world on it the same day: every stage PASS (14: the Mole a-d, Vorkath a-e, the raid, the
Inferno, the Colosseum, corp, kbd). The fork's `outside-update-8` (jhmcubed/plugin-hub 5d11c94, from the Hub's master
9331ba7) names it; Jace opened runelite/plugin-hub#21592 (labels plugin change, size-l); merged 12/03/2026 17:30 UTC. The Hub's page now shows the README's two animations (WebP). The relay that keeps trips and visits is already live (deployed
11/26 and 11/28).

**Merged 12/03/2026** (Jace: "update 8 is already merged as of an hour or two ago"), as sent: no outside-plugin commit
follows 650693e but update 9's. Its revision log entry is outside.wiki's revision 71 (jhmcubed/outside-wiki#197).
outside-plugin's main, the repository's front page, is still at 14721a5 (update 7's README); 650693e is ahead of it.

## A fix on its own: Bank and Deathbank off to begin with (12/04/2026; built, not sent)

Jace, before the Reddit post (ghillie's `claude/outside-launch.md`, "Before any post", 5): "we can leave it off by
default so people arent concerned about privacy as much as they would be if it started on". The one exception to "every
switch starts on" (11/17/2026). On top of update 9 (eb6b59c), nothing else in it.

- `OutsideConfig.bank()` and `deathbank()` return false; their descriptions say "Off to begin with. On, …", as the
  other off switches do. Their warnings are unchanged and now show the first time a player switches them on.
- README.hub.md (the Hub's README): the On your page line and Never sent say they start off. README.md's two lines too.
- **Players who have a page already keep them** (Jace: "i feel like existing pages should stay as they are ... people
  wouldn't notice something they wanted on their profile has been gone for a while"). RuneLite keeps only a setting
  that differs from its default, so `OutsidePlugin.keepBankForPages()`, once at the first start after the change: on a
  RuneLite profile with a page (a `stationKey` for any account in `getRSProfiles()`, or one pasted), Bank and Deathbank
  set on where never set; one switched off stays off. Then `bankKept` is set and it never runs again. A new install has
  no page yet, so both start off.
- Nothing on outside.wiki changes: a page with no bank already says the bank comes "with the Outside plugin's Bank
  setting on" (kitbank.js WHY).
- No new data, no new switch, the Hub's `warning=` unchanged (it never named the bank).

**To try** (local world, the exact cut, `-ea`): a fresh RuneLite profile shows Bank and Deathbank off; using the bank
sends nothing of it (Show what's sent); switching Bank on shows its warning, and the next update after using the bank
puts it on the page; off takes it down again. On a profile with a page that had Bank on by default (never touched):
after the update both are still on and the bank stays on the page; on one where Bank was switched off: it stays off.

Checks: the cut from outstation main reproduced eb6b59c byte for byte before the change; after it, the cut differs
from eb6b59c only in OutsideConfig.java (two defaults, two descriptions), OutsidePlugin.java (keepBankForPages) and README.md (two
lines); hub_check.py passes on both. `gradle test` and
`start_check.py` couldn't run in the cloud session (repo.runelite.net is blocked there): GitHub's tests workflow runs
them on the branch.

## Update 9 sent (12/04/2026): outside-plugin eb6b59ca330811fff1423d296231cb74db60c6dd

Jace: "send it", on eb6b59c, after his test in the game passed (below, "Before every update, done so far", 4). The
fork's `outside-update-9` (jhmcubed/plugin-hub a0b094e, from the Hub's master fc1d473) changes only `commit=`; the
`warning=` stays as the reviewer wrote it. Jace opened runelite/plugin-hub#21840 from it the same day, with this text:

Title: `Update Outside: the Encounters tab organized, !outside, the bolt pouch, the music cape's count, group boss contribution`

> Updates Outside from 650693e (update 8) to eb6b59c:
> https://github.com/jhmcubed/outside-plugin/compare/650693e...eb6b59c
>
> - **The Encounters tab organized**: a dropdown of views (Recent, Kept for good, Best times, Collection log) with their
>   counts, and a card's best time and new collection log slot marked.
> - **`!outside` in the chat** (its own switch, "Answer !outside in the chat", on): when anyone types `!outside`
>   (`!outside nex`, `!outside missing nex`, `!outside replay`), the plugin asks the Outside relay for that player's
>   page, by the name that typed it, as RuneLite's Chat Commands plugin asks its own server for `!kc`, and shows the
>   answer in place of the line. Only pages open to anyone and proven theirs answer.
> - **New data sent**, each named in its switch's description:
>   - `bolts`: the bolt pouch's four slots, read from its varbits as the pouch's own window reads them, under the
>     existing "worn and carried" switch.
>   - `music`: two numbers, the tracks unlocked and the tracks the music cape needs, under its own switch "Music
>     tracks" (on).
>   - Group boss contribution (its own switch, on): at Nex, the Hueycoatl and the Nightmare, each kill's share of the
>     damage (the player's own hitsplats over everyone's on the boss), kept with the kill counts. Only the player's
>     own share is sent, nothing about the other players.
> - The Station key setting's description points at the side tab's Copy my station key.
>
> Tested: `gradle test`, a RuneLite start with the exact commit, and in the game with `-ea` (mass Nex kills, the
> tab, the command, the pouch, the music count): nothing of the plugin's in the client log.

**Until it's merged** (12/04/2026, Jace: "do i need to use this plugin build in the dev client for the nex tracking until
update 9 is merged"): the Hub's update 8 doesn't know `counts.shares`, so its next kill count or clue line rewrites the
counts without them, in the profile and on the relay: Jace plays with `Try the plugin.bat eb6b59c` until the merge.

**Merged 12/04/2026** (Jace: "and the plugin", after the ship of sessions by login), as sent: the Hub has eb6b59c, so
Jace is back on the Hub's plugin in his own RuneLite, and the test build is no longer needed. Its revision log entry is
outside.wiki's revision 82 (81 is sessions by login, shipped just before it); it says the music cape badge comes once
every track but the holiday ones is unlocked, as revision 73 left room for.

## Update 9: the Encounters tab organized, `!outside`, the bolt pouch, the music cape's count and group boss contribution (12/03/2026; outside-plugin eb6b59c, sent 12/04/2026)

Jace (12/03/2026): "i dont mind if update 9 is big, we should put everything that weve worked on so far into it". So
update 9 carries this day's pieces, where the plan before it (Jace's "4. ok") had `!outside` as an update of its own
after the tab's, and (Jace, the same day) "yes include the bolt pouch too" and "yes add the music cape to update 9":

- **The Encounters tab organized** (the `encounters` part, submitted since update 6): the tab's dropdown of views with
  their counts, Recent (the newest 30, a trip one card), Kept for good (the featured first), Best times (by boss) and
  Collection log; "best time on your page" and "new in your log: ..." on a card; the folder's size cap sparing a best's
  and a log fight's recording as it spares a kept one's; a card for a fight the page keeps with no recording here, "on
  your page only".
- **`!outside`** (the `logcmd` part, in SUBMITTED since outstation 9f8f046): the chat command (`!outside`, `!outside
  <page>`, `!outside missing <page>`, `!outside replay [boss]`, answered over the line in everyone's chat who has the
  plugin, its switch "Answer !outside in the chat" on to begin with), and the recorder naming the slots a fight filled
  and the kill count in its upload.
- **The bolt pouch** (merged in from outstation's claude/bold-johnson-5cjgrr, a6cb7e4; 12/03/2026, Jace: "also add the
  bolt pouch as a clickable item in the inventory", then "yes include the bolt pouch too"): in no cut part. The plugin
  sends the pouch's four slots as `bolts` (docs/protocol.md), read from the game's varbits (`XBOWS_POUCH_SLOT1`–`4`,
  `NUM1`–`4`) through the game's enum 336, as the pouch's own window does; under the "worn and carried" switch, as the
  seed box and the barrel went (its description names it). The relay keeps it (deployed 12/03/2026). Hub review: a new
  kind of data, so the pull request's text names it. Its page side (the pouch's window in the page's inventory) is live on outside.wiki (merged
  with the badges and the supporter mark, 12/03/2026).
- **The music cape's count** (12/03/2026: the badges session asked for it for the page's music badge; Jace: "yes add the
  music cape to update 9"): in no cut part. The plugin sends `"music": [tracks unlocked, tracks the cape needs]`
  (docs/protocol.md), its own switch "Music tracks" on to begin with (`Progress.readMusic`). Counted as the game's music
  tab counts its "Unlocked: X / Y" (proc 9290 over the music table, `DBTableID.Music`, and `MUSICMULTI_1`–`28`), read
  from the cache's scripts in the local world's revision 242, without the holiday tracks (the table's `holiday` 1 to 3,
  the same 20 the wiki's Music cape page says the cape doesn't need; Museum Medley, `holiday` 4, counts). No script
  run: the table read through RuneLite's DB API and the varps. The relay accepts and keeps it (`game.kept.music`; deployed
  12/03/2026, 061c054f), and
  the badge that reads it is that session's (outstation's claude/bold-johnson-5cjgrr, shipped 12/03/2026). Hub review: a
  new kind of data, so the pull request's text names it.
- **Group boss contribution** (the `contribution` part; 12/04/2026). Jace (12/04/2026): "i'm only doing mass nex and the actual drop rate is much different in mass than it is if you doing
  small team nex ... is there any possible way for us to calculate many nex kills together based on the contribution",
  then "don't hide nex from dry contribution but let's try to make it as accurate as possible", and of three suggestions
  (the MVP's reading; the Hueycoatl and the Royal Titans; the Nightmare): "do all three, keep the mvp at +10 like the
  calculator"; asked whether a tracker for each
  boss is bloat: one class with a row a boss (`BossShare.BOSSES`), not code a boss. The switch "Group boss contribution"
  (on to begin with): each kill's share of the damage, the player's own hitsplats over everyone's, heals left out, closed at the game's
  "Your <boss> kill count is:" line:
  - Nex: every NPC hit in her chamber (region 11601); "You were the MVP for this fight" adds 10 points (as the Nex Droprate
    Calculator plugin, BSD 2-Clause, reads the wiki's "10% boost").
  - The Hueycoatl: hits on her head, tail and body (by name; her area's open); under 25 of the player's own on the body, a
    twentieth (the wiki: "reduced by 95%").
  - The Nightmare: hits on her and her totems, parasites, husks and sleepwalkers while she's about; the team, the players
    about at the fight's first hit, gives the second roll's chance ((team − 5)%, 0 to 75) and the pet's (one over the
    team, up to 5). Phosani's is fought alone: not counted.
  - The Royal Titans: not counted. The page doesn't overcount them now (their crowns and prayer scrolls aren't in its
    rates, and Bran's 1/3,000 is "static and thus unaffected by contribution"); counting the crowns would need which titan
    each kill was looted from (the player chooses) and their kill count line, neither known from here.
  Kept with the kill counts as `counts.shares` (docs/protocol.md). Hub review: a new kind of data (each kill's share), so
  the pull request's text names it. The relay and the page take Nex's already (shipped 12/04/2026); the Hueycoatl's, the
  Nightmare's and the pets' third number wait for the next ship (outstation 7c8389c and 9cdab6b, the relay; ghillie's
  outside.js, the page). In update 9 since 12/04/2026 (Jace: "why dont wee put it in update 9? is update
  9 already too big?", then "yes put it in update 9"): `contribution` in SUBMITTED (outstation 6c32c52). No overlay
  (12/04/2026, Jace, of the Nex Droprate Calculator's sidebar: "maybe we shouldnt include the overlay in ours and just
  use the kill info for tracking dryness"): that sidebar already shows each kill's contribution; the Hueycoatl's and the
  Nightmare's live share could come later if he does them.

The relay for the first four is live: 770cb656 (12/03/2026: the fights' `slots` and `kc`, `GET /log/<channel>`'s `got` and
`?replay=`, the old best-with-kept switch answering 410), then the other session's deploys on top of it the same day,
3be6a414 the bolt pouch (a6cb7e4), then 061c054f (`music` kept, a729aee). The cut is outside-plugin's
`claude/serene-hypatia-c5iqt8` at **8080ad8** (23becf9, the tab and `!outside`; 82e45c5, the pouch; 9dc874c and 8080ad8,
the music count and its fix), on update 8 as merged (650693e). Then (12/04/2026, Jace: "keep it secret, add the description wording to update 9", after his key was lost to a
settings box that wouldn't copy) the Station key setting's description ends "To copy it, use the side tab's Copy my
station key: this box won't let it be copied." (outstation 3f12be9): the cut is now outside-plugin's
`claude/bold-johnson-5cjgrr` at **5e1c015**, 8080ad8 and that one change. On 5e1c015: `gradle test` 190 passed,
`hub_check.py` passed, `start_check.py` passed. The local world's run on 23becf9 and 82e45c5 stands for the rest; the
change is a setting's words, seen in RuneLite's settings panel. Then (12/04/2026, Jace: "yes put it in update 9") group
boss contribution: the cut was **08d6df7**, 5e1c015 and that part (`gradle test` 197, `hub_check.py`, `hub_cut.py
--check`, `start_check.py` passed). Jace's mass Nex on it (12/04/2026): five kills (236 to 241), the counts'
`"Nex": [1, 0.0, 0.0]`, where the Nex Droprate Calculator had 4.60% to 10.08% a kill. Mass Nex is an instance (his
recordings: `"instance": true`, regions 11345, 11601, 11857), and the share read the player's raw location, whose region
isn't 11601 there (the presence reads the template's, so his page said Nex). His five recordings, replayed by the fixed
rule (each NPC hitsplat but heals, his over all): 10.08%, 6.07%, 6.04%, 4.60% (350/7612) and 7.58% (483/6376), the
calculator's own last kill, current kill and average (6.87%) to the hundredth. The fix (outstation 9d1c65e): the
location read through the instance (`here()`). The cut is now **eb6b59c** (eb6b59ca330811fff1423d296231cb74db60c6dd), 08d6df7 and that
fix. On eb6b59c: `gradle test` 197 passed (the whole plugin's 253), `hub_check.py` passed, `hub_cut.py --check`
matches, `start_check.py` passed. Jace's next mass Nex trip on eb6b59c (12/04/2026): eight kills (241 to 249), every
one an instance, all counted: `"Nex": [9, 0.5211, 0.5211]` (the one before, 0.0, from 08d6df7), and his eight recordings
replayed by the same rule sum to 0.5211 exactly (3.26% to 6.73% a kill, and kill 246 his MVP, 8.47% and the 0.1). The MVP's line, from Jace's chat: "You were the MVP for this fight!" (what the plugin
and the calculator match); everyone else is sent "The MVP for this fight was: <name>.". The alts plan, numbered update 9 before this, is now update 10 (below).

**Before every update, done so far (12/03/2026):**

1. The cut: `gradle test`, 190 tests, none failing; `hub_check.py` passed; `hub_cut.py --check` matches (the whole
   plugin's 246, with the pouch and the music count). The relay's: `npm test`, `tsc`, and tests/protocol_test.py whole
   (301).
2. `start_check.py` on outside-plugin 23becf9, on 82e45c5, on 9dc874c and again on 8080ad8: passed ("Plugin OutsidePlugin is now running", nothing of its own failing).
   In a cloud session Maven Central can answer Gradle 429: an init script in `~/.gradle/init.d/` for the run, `allprojects
   { repositories { maven { url 'https://maven-central.storage-download.googleapis.com/maven2/' } } }` (Google's mirror of
   it), gets past it.
3. The local world (ghillie's `tools/local-world`, RuneLite 1.13.7 with `-ea`; 23becf9, and 82e45c5 for the pouch):
   - Every stage passes (14: the Mole a-d, Vorkath a-e, the raid, the Inferno, the Colosseum, corp, kbd).
   - A Vorkath kill with "New item added to your collection log: Vorkath's head" sent after its count line: the line is
     in the kill's recording, and the plugin's own strip (names, strip, summary, as EncounterShelf's upload does) makes
     its meta `"slots":["Vorkath's head"],"kc":419`; the trip's walk out has neither.
   - The tab: the dropdown lists Recent (15), Kept for good (0), Best times (0), Collection log (0) (offline, the page's
     marks are none).
   - `!outside` typed in the chat, online, as a name with no page: each line becomes "No Outside page for this name.
     Make one in the Outside plugin's side tab." As "sburb" (the local world's own character of that name, its home
     without a key, so only reads): `!outside` "Outside.wiki/sburb Collection log: 654/1,738"; `!outside nex` "Nex (1/8)
     Nex KC: 236" with its item's icon; `!outside missing nex` the seven others' icons; `!outside replay` and `!outside
     replay nex` "Nex 1:14, 3 hours ago Watch it: Outside.wiki/sburb"; `!outside replay zzz` "No replay of "zzz" on this
     Outside page."
   - The bolt pouch (82e45c5): its varbits set by RS Mod's `::varbit` (2473 58, 2469 1548, 2475 78, 2471 88, 2476 82,
     2472 924), Show what's sent has `"bolts": [[21905, 1548], null, [21944, 88], [4740, 924]]`: dragon bolts, an empty
     slot, ruby dragon bolts (e), and the bolt rack as the extra ammo.
   - The music count (8080ad8): a new character's music tab said "Unlocked: 23 / 866", Show what's sent `"music": [23,
     846]`. Adventure and Alone unlocked by `::varp 20` (bits 0 and 2) and Diango's Little Helpers, a Christmas track, by
     `::varp 598` (bit 19): the tab 26 / 866, the plugin `[25, 846]`, the holiday track not counted. "Music tracks" off:
     the window shows no `music` (it leaves every null out; the post itself, `Kit.wire`, sends `"music": null`). 9dc874c
     before it sent `[846, 846]`: RuneLite gives the table's two-value `variable` a value at a time (tuple 0 the varp's
     index, tuple 1 its bit), and read as a pair at 0 every track looked as if it had no varp, which the game counts
     unlocked. 8080ad8 reads it as RuneLite gives it, and a test reads the table through a client answering that way.
   - Group boss contribution (12/04/2026, ghillie's stage `::stage shares`, on 6c32c52's cut; the hits staged as the
     player's own, hitsplat type 16, and a man's as others', 17), `counts.shares` as saved in the profile:
     - Nex: 20 of 200 each round and the MVP line two ticks after the count line: +0.2 (0.1 and the 0.1 bonus) to the
       share and the pet. Then (eb6b59c) her chamber as an instance, as mass Nex is: 30 of 300, another's MVP: +0.1.
     - The Hueycoatl: 30 on the body and 70 on the head of 400: +0.25; 10 on the body and 90 on the head: +0.0125 (a
       twentieth of 0.25).
     - The Nightmare, alone: a totem hit for 20 and her for 30, a man 50 on her: +0.5, the pet +1 (a team of one). A
       totem hit at home first, with no Nightmare about: nothing. Its first run gave 0.375: the game names the totems
       `<col=00ffff>Totem</col>`, so their hits were missed until the name was read without its tags (6c32c52).
     - A team of 30 can't be staged with one player: BossShareTest has it.
   - The client log: nothing of the plugin's failing.
4. Jace in the real game (12/04/2026, `Try the plugin.bat`, on 08d6df7 then eb6b59c, RuneLite 1.13.9 `--developer-mode`):
   mass Nex, the instance bug found and fixed (above), then eight kills matching his recordings, an MVP kill among them;
   the Encounters tab's four views (Recent 17, Kept for good 3, Best times 4, Collection log 0) and its cards ("yes
   everything works with the encounters tab and the commands"); `!outside`, `!outside nex`, `!outside missing nex`,
   `!outside replay`, `!outside replay nex` and `!outside replay zzz`, each answered as in the local world; the bolt
   pouch on his page; the music: his tab "Unlocked: 841 / 868", the plugin `[821, 848]` (all 20 holiday tracks his, so
   20 fewer each). His client.log for both runs: nothing of the plugin's failing (no `wiki.outside` warning, error or
   stack frame; the exceptions in it are other plugins'). Not tried in the game: a new collection log slot and a new
   best time (rare at mass Nex; the local world's run stands for them). Sent on his word ("Update 9 sent", above).

**When the game sends the collection log line for a drop** (12/03/2026, Jace: "the collection log is added when the item
drop appears on the ground, not when you pick it up"): as the drop lands, so inside the kill's recording, which runs
AFTER_KILL (5 ticks) past its drop. Nothing to change; the local world's Vorkath kill had it there too.

**The site's entry for it, once merged** (12/03/2026, from the badges session): revisions.js's next free id is 76
(from claude/bold-johnson-5cjgrr: 72, the encounter links' previews, 73, the badges, 74, the field researcher's mark, and
75, study under every encounter and the defender badge's tip, shipping 12/03/2026; 71 is update 8; 77 is the founders'
teal mark, from #72). 01dc8cc is on main since #71 (12/03/2026), so the relay, with the badges' routes
(PUT /admin/badges/<channel>), deploys from main. Its revision 73 leaves the music cape out on purpose, since nobody can earn it before update 9 is on
the Hub, so update 9's entry can say a page's card gets the music cape badge once every non-holiday track is
unlocked. The wording is Jace's.

**What to try in the game (Jace, `Try the plugin.bat eb6b59c`):**

1. The Encounters tab on your account: the four views and their counts match your page (Best times: the Mad Angel, Duke
   Sucellus, the Fractured Archive as the page has them today).
2. A boss you've a best for, beaten: the gold "best time on your page" moves to the new kill once the page's list is
   read again (Refresh).
3. A kill that adds a new slot to your collection log (the game's "Collection log - New addition notification" on):
   its card says "new in your log: <item>" and it's under Collection log; `!outside <its boss>` says "at <n> kc" by that item with the kill's real
   count; your page's tile says "new in the log: <item>" and the collection log's item on your page has its ▸.
4. `!outside`, `!outside nex`, `!outside missing nex`, `!outside replay`, `!outside replay <boss>` and `!outside replay
   zzz` in your chat: the lines as in the local world, from your page.
5. Nothing else in the tab changed: record, keep, feature, take down, open on the page.
6. Optional, with a friend who has the plugin: their `!outside` in a chat you share answers from their page, and a page
   made friends only answers "This Outside page is friends only."
7. The bolt pouch: put bolts in it (and extra ammo), press Update my page, then Show what's sent: `bolts` has them in
   their slots. On your page the pouch shows in the inventory once outside-wiki's claude/bold-johnson-5cjgrr is live.
8. The music tracks: Show what's sent has `"music": [<n>, <m>]`, the first your music tab's "Unlocked" less the holiday
   tracks you have, the second its total less the 20 holiday tracks (846 in revision 242's table; more if tracks have
   come since). Unlock a track (or have one unlocked by walking in), press Update my page, and the first goes up by one.
   "Music tracks" off: Show what's sent has no `music` (the window leaves nulls out; the update sends `"music": null`,
   which takes it off the page).
9. A mass Nex kill (Jace: "i can do mass nex, not the other two at the moment"): before it, Show what's sent's
   `counts.shares.Nex` (or none yet); after the kill's count line, its first number one more and the second up by your
   share (your damage over everyone's, as the Nex Droprate Calculator plugin shows it, plus 0.1 if you were the MVP). The
   Hueycoatl and the Nightmare are tried in the local world only.
10. The client log (RuneLite's `-ea`, as `run.py` starts it) has nothing of the plugin's failing.

## The side tab's encounters, sorted (11/28/2026, for update 8): outside-plugin c63d689

Jace, after his Mad Angel trip went up as one on 61df679: "would we be able to organize this section of the plugin a bit
better? especially now with kills being grouped together as trips ... feel free to use your judgement". The
Encounters tab's Recent encounters (`OutsidePanel.showFights`, `tripCard`, `part`):
- **Kept for good (n)** first, folding (▾/▸), the featured one at its top, each its own card as before.
- **Recent**, newest first: a trip of two or more one card, a lime edge down its left: the boss, "a trip · 28 Nov,
  09:49", its kills (a visits' run: "N visits, the kill") · the whole time · how it ended (left, fell, going on); "on
  your page ✓" (or "3 of 6 on your page") with **Open**, which opens the trip's page (`?trip=1`, the kills played end
  to end; the hook `openTrip`); **shown to anyone** and **take down** for the whole trip (one question); **▸ each
  kill** opens it to each recording's own card (keep, feature, take down, put up, delete) inside it. A single fight's
  card as before. A kept fight that's a trip's is in both, as the page shows it.
- The index (`EncounterShelf`) now keeps each recording's trip, its number and its end ("tripRead"); an entry from
  before is read again once for them, and kept as it was if its file won't read (EncounterQueueTest's samples).
Then (11/30/2026, Jace on c63d689: his kept Fractured Archive raid wasn't in Kept for good): the tab lists the newest 30
recordings, and that raid was older; now what's kept for good or featured on the page is listed however old
(`EncounterShelf.list`), the 30 counting only the rest. 1fca491: `hub_cut --check` matches, `hub_check` passed, `gradle
test` 166 (222), `start_check` passed.
Then (Jace on 1fca491: still one kept; Refresh "not doing anything"): the raid is the page's featured and kept fight
(UV0R_qgP1joM_F9P72cpAw, 11/21), but no index entry named it (it went up before the index kept a fight's id, or its
answer never came), so the side tab couldn't tie it to a file. `EncounterShelf.reconcile` now also takes the page's
fights' start and length (`times`), and a page fight no entry names is given to the local recording (its parts joined,
`chainSummary`) that began at that moment and ran those ticks, as the sender's look on the page already matches one
(`EncounterQueue.sameFight`). Test: EncounterQueueTest's `aPageFightNoEntryNamesIsFoundByItsStartAndLength`. 90079d9:
`hub_cut --check` matches, `hub_check` passed, `gradle test` 167 (223), `start_check` passed.
Then (Jace: "it looks like my recordings and moments only go back to 11/29"): the folder's size cap ("Keep up to (MB)",
200) had taken the raid's file, kept for good or not. Two changes (650693e): the cap never takes a recording kept for
good or featured on the page, its earlier parts with it (`EncounterShelf.spared`); and a fight kept or featured on the
page with no recording here is a row of its own in Kept for good, from the page's list (`reconcile`'s `pageOnly`,
named `page:<id>`: its foe, start and length; "on your page only: its recording's no longer on this computer"; Open,
keep, feature, shown and take down by its id; no ✕). The setting's description and both READMEs say so. Tests:
EncounterQueueTest's `aKeptFightWithNoRecordingHereIsARowOfItsOwn` and `theFoldersCapSparesWhatsKeptOnThePage`.
650693e: `hub_cut --check` matches, `hub_check` passed, `gradle test` 169 (225), `start_check` passed.
Looked at in the local world's RuneLite (the KBD trips: the cards, a trip opened to its kills). Checks on c63d689:
`hub_cut --check` matches, `hub_check` passed, `gradle test` 166 (the plugin's own 222), 0 failures, `start_check`
passed.

## Update 8 again (11/28/2026): outside-plugin 61df679584856273d189c38b974cf2146cd0dc8c

Jace's real trip on 6d74301, at the Mad Angel: "each kill is still separated and not 'one trip'" (sburb's three that
day: each its own trip, no 1, ended "killed"). Two faults, both reproduced in the local world first and fixed:
- **A boss with no area of Discord's** (the Mad Angel, Brutus, the King Black Dragon, Scurrius, the Maggot King...:
  placeless, its own place by its name): a trip began there (its start passes the place) but `tripGoesOn` asked
  `bossArea()`, null at such a boss, so no kill went on. Now `stillTripPlace`: Discord's area, or for a placeless boss
  the region the trip began in (`tripRegion`, an instance's template's). And in such a trip, leaving is out of that
  region (a few ticks, as an area's), not the boss out of sight, which the respawn's wait is too. New stage
  `::stage kbd` (the King Black Dragon's lair as an instance, two kills and out): on 6d74301 FAIL (two trips of one),
  on the fix PASS (one trip of three, the walk out "left" at once). Test: TripsTest's
  `aTripAtABossWithNoAreaGoesOnInTheSameRegion`.
- **A trip's next recording lost** (one run in two of Vorkath e, older than today's work): its writer lists the
  encounters folder to number its file, and a file going as it's read (index.json.part, the index saved beside it as
  the last recording's moment is kept) threw `UncheckedIOException` out of the walk and killed the writer: RuneLite's
  "Uncaught exception" in the client log, no file. Trips make it likely: the next begins at that very moment.
  `EncounterFiles.files` reads the folder again (5 tries); the writer and the leftovers' tidying catch it too. Vorkath
  e six times on the fix: six PASS, no uncaught exception.

On 61df679 itself: `hub_cut --check` matches, `hub_check` passed, `gradle test` 166, 0 failures, `start_check` passed;
the local world, every stage PASS (14: the Mole a-d, Vorkath a-e, the raid, the Inferno, the Colosseum, corp, kbd).
Left: Jace's real trip again (the Mad Angel), then his word.

## Update 8 made ready (11/28/2026): outside-plugin 6d74301dbb1431ab254091b636fd801529b893fd

Update 8's line (claude/zen-davinci-gq5c8b's 25fab08: trips, the bridges, a moment for every fight, Yama's fix, the
login update) with visits. On 6d74301 itself: `hub_cut --check` matches, `hub_check` passed, `gradle test` 165, 0
failures, `start_check` passed (RuneLite started it, nothing of its own failing). The plugin's own: 221, 0 failures.

**The local world** (ca05744, whose code 6d74301 is; RuneLite 1.13.7, `-ea`, offline, `stagecheck.py prepare`):
`stagecheck.py run all`, every stage PASS (13): the Mole a-d, Vorkath a-e (trips, the walk out, a death mid-trip),
the raid, the Inferno, the Colosseum, and the new **corp** (ghillie's tools/local-world `::stage corp`: the real cave,
three visits, the first two teleported out with the Beast alive, the third the kill): three recordings, each begun with
its fight, one trip "visit…" numbered 1-3 (the first's in its end line), the first two "left" and sent, the third
"killed" with the trip's end "killed".

**The README's animations** (Jace: "it made the gifs into links on the Outside hub page, maybe because they are too
big?"): not their size. runelite.net's plugin page (runelite/runelite.net, src/modules/plugin-hub.js) turns any README
image whose address ends in `.gif` into a link ("people like to use massive (50+ MiB) gifs, so turn these into links"),
whatever its size or host; Encounter Recorder's moving pictures are animated WebP. So character.gif and replay.gif are
character.webp and replay.webp in plugin/assets (lossless, every frame the GIFs' own pixel for pixel, 20 ms a frame;
1.4 MB and 4.6 MB against 2.6 and 5.2), linked from outside-plugin ca05744. They show on the Hub's page from update 8.

Left: Jace's one real trip (any instanced boss, two kills or more, then leave: one trip tile on his page, played
through), then his word to send it.

## A fix: Yama's fire wave (built 11/28/2026, not sent)

A friend of Jace's: "4 fps at Yama; turned off plugin and it went back to normal. bro, everytime Yama sent the waves, the
FPS legit went to single digit". Not fixed by update 7 (runelite/plugin-hub#21280, 2efd224): update 8's "a graphic
before its start" (above) was only part of it.

**Why.** While a fight records, the scene moment takes a frame every 2 cycles (25 a second): every moving thing within
17 tiles, each one's model asked of the client and its corners copied. Yama's wave is graphics 3265 and 3266 on each of
514 tiles in one tick, each starting 120 to 735 cycles later (salutecflagg's Yama on the relay, its ticks 109, 316 and
372: 1,028 graphics at once for about 15 seconds). So about 25,000 posed models a second built for the plugin alone, a
mesh kept for each graphic, and the frames' copies filling the 64 MB buffer. His real moment says so in its `taken`
block: 35.5 s of the client thread over a 399-tick fight, the buffer at 66 MB, one frame kept.

**The fix** (`EncounterScene`): a graphic's pose (its model at one frame of its animation, `GraphicsObject
.getAnimationFrame()`) is taken from the client once for its id and frame and kept (4,096 at most); every graphic of a
look shares one mesh; a frame holds only where each graphic stands, its corners worked out as the moment's built, off the
client's thread (`Sample.xyz()`); no graphic before its start cycle (update 8's line, now in update 7's too); and a frame
that cost more than an eighth of the time to the next puts the next further off (`SHARE`, at most 25 cycles apart), so no
boss can do this again whatever it throws.

**Measured in the local world** (ghillie's `tools/local-world`, its new `::stage yama`: the wave as salutecflagg's
recording has it, twice, in Vorkath's instance, then the kill; the client's frame rate read once a second by the helper's
new `do fps`; RuneLite 1.13.7 with `-ea`, the CPU renderer, 50 fps capped):

| build | fps through a wave | the moment's `taken` | the moment |
|---|---|---|---|
| the Hub's now (f39ae7f: update 6 and the memory fix) | 50, then 16, 10, 8, 6, 5, 4, 3 ... 3 | 23.16 ms a frame, buffer 68,652 KB (full) | 1 frame, no drop |
| update 7 with the fix (a8d3c15) | 50, dipping to 35-46 late in each wave | 0.46 ms a frame, buffer 5,141 KB | 15 frames, the wave and the drop |
| the recorder off (the game alone) | 50, dipping to 40-48 late in each wave | - | - |

The dips left are the client drawing some 500 animated fires itself. Checks: `gradle test` 216 here (148 on a8d3c15, 162 on
update 8's 72eaecd), 0 failures (new: `EncounterGfxTest`, a graphic's late corners the same as place() made them);
`hub_check.py` passed on both cuts; `start_check.py` passed on a8d3c15 itself; `hub_cut --check` matches outside-plugin
25fab08 (update 8's line with a8d3c15 merged); the fix's client log nothing from wiki.outside failing, no assertion.

Two builds on outside-plugin: **a8d3c15** (update 7, a25c70d, with only this fix) and update 8's line **25fab08**.
Sent 11/28/2026 (Jace: "add it to update 7, push it to the PR"): the fork's `outside-update-7` 75473b4 names
a8d3c153a838924b6d96cb7d38db96bcdabc8f31, so runelite/plugin-hub#21280 carries it. Still to try: Yama in the real game
(his friend's fight, or his own) on `Try the plugin.bat a8d3c15`: the frame rate through a wave, and its moment on the
page showing the fire band by band.

## Update 8: trips (built 11/23/2026, not sent; after update 7)

Jace: "let's swap update 8 for update 9. i want trips to come after update 7 ships", then "start building trips for
update 8". Built from the plan under **Trips** in "Update 7 (planned, 11/22/2026)" below.

- **The plugin** (`Encounters`): in a boss's area in an instance (`tripPlace`: Presence's kind boss, not a raid, a
  minigame, a delve or a run), a recording that ends with a kill (killed or looted) while they stay there is followed at
  once by the next (`stopAuto`, `tripGoesOn`), not waiting for the next fight; the respawn's wait and the re-gearing are
  in it. Each carries `"trip"` (12 characters of base64url, random: `newTripId`) and `"tripNo"` in its header; the one
  the trip ends with gets `"tripEnd"` (its reason) in its end line. A part past the length limit keeps its trip and
  number. The walk out after two kills or more (`tripTail`) goes up as the trip's end; after one kill it stays on the
  computer and the kill shows alone. Nothing new is sent from the game: the header's fields ride in the recording that
  already goes up, and its meta (`EncounterStrip.meta`) carries `"trip": {"id", "no", "end"?}`.
- **The relay** (`relay/src/fights.ts`, `readTrip`): keeps a fight's trip as its upload says it (the id 8 to 22 of
  `A-Za-z0-9_-`, no 1 to 999, end 40 characters at most; anything else refuses the upload). **It has to be deployed
  before update 8 goes to the Hub**, or the trips are dropped from the meta (the files keep them).
- **The page** (ghillie's `fights.js`, `fight.js`, `replay/replay.js`, `profile.css`): a trip of two or more is one
  tile in the place of its newest (its kills, the whole time, how it ended: left, fell, or "going on" within 3 hours;
  the trip and each kill alone by number), opened in place or on its own page as the whole trip
  (`/<name>/fight/<id>?trip=1`: each recording fetched and joined as the plugin joins a long recording's parts, a pink
  mark on the replay's line at each kill). A kill kept for good or featured stays its own tile too. Not yet on
  outside.wiki (it syncs with the ship).
- **The listing** (11/23/2026, Jace asking how more people would find the plugin): the description names what only
  Outside does ("Your own page at Outside.wiki: your character in 3D, your goal item and how dry you are, your boss
  fights recorded and replayed, your collection log, gear, stats, quests and diaries"), and the tags the words players
  search (3d, model, goal, dry, drop, pet, collection, clog, pb, trips, bank...; `discord` taken out: it read as a
  Discord bot). In `runelite-plugin.properties`, so it goes with update 8. The Hub's page said 8 active installs that
  day (runelite.net/plugin-hub/show/outside): the baseline to read it against.
- **The README** (11/23/2026, Jace: "we should have pictures or video of the website and plugin", after RuneProfile's
  Hub page): install and rank badges from RuneLite's own stats, a one-line pitch ("The hiscores show numbers; Outside
  shows you."), and four pictures, each with a bold line: the page (sburb's own, his character at the angle he chose),
  his Fractured Archive raid replayed in 3D, the team at its reward chest (tick 7769, his pick: the tick log's newest line "a player found something special: Ascension crossbows"), entities slain, and
  his own side tab's three tabs (his screenshots; none from the local world, his call). The pictures are in the
  plugin's `assets/` and linked by the commit that holds them (fada5e5; the Model tab Jace's newer shot), so they don't move. And two GIFs (11/23/2026, his asks): his character's captured motion (a red cape and staff, the page turning it slowly; 16 s, 5.5 MB) and Ocellus's last phase replayed in 3D (ticks 7418-7450 at his camera angle, matched from his screenshot at the void's opening and a step closer: yaw 4.7, pitch 0.7, zoom 390; 19 s, 4.1 MB), recorded from the sketch with the replay's tick log newest-first. All linked by c199762.
- **Not in it** (from the plan): what dropped on the tile (the list carries no loot yet), an open area's kills in a row.

Checked: gradle test (whole 207, the cut 151: `TripsTest`), hub_check both, hub_cut --check, start_check on the cut
(outside-plugin 93fec4d, on update 7's 8f812ad); the relay's tests and tsc. In the local world (the cut with `-ea`):
every stage passes, the expectations changed for trips (`stagecheck.py`: Vorkath's two kills one trip of three
recordings, the second begun as the first ended, the walk out the trip's end and sent; Vorkath's and the instanced
Mole's single kill followed by a walk out kept on the computer; the open lair, the raid, the Inferno and the Colosseum
as before). The real trip's three recordings played through the page against a mocked relay: 88 ticks, both kills as
chapters, the marks at 34, 73 and 88.

**The test** (since 11/24/2026 in the local world first, Jace only for what needs the real game; the build 9d7ddda, c5ac0ad with Doom's burrow fix, since 11/27/2026 4c5740a with update 7's README, the bridges' floors and objects, the login update and claude/blissful-wright-9vee14's work, once the relay's deployed; 93fec4d with the listing's new description and tags (25fe3ac) and the README's pitch, badges and pictures (59f4adc, the pictures redone at Jace's word in 8c09303, the replay at tick 7765 in 66b1d6e, the Model tab in 67a840a, the GIFs and the chest at 7769 in abc797a; the memory fix reworked and the replay GIF at his angle in c5ac0ad) on top, start_check passed on it):
1. An instanced boss with respawns (Vorkath, Zulrah, the Mole's instance, a DT2 boss): two kills or more, then leave.
   The side tab lists each kill and the walk out as their own recordings; each goes up as it ends.
2. Your page: one tile for the trip, saying the kills, the whole time and "left"; "the trip ->" plays them end to end
   with a pink mark at each kill; each number opens that kill alone.
3. A single kill and leave: the kill alone, as before (no trip tile, the walk out not sent).
4. A death mid-trip: the tile says "fell".
5. The client log: nothing from wiki.outside failing.

**Update 8's checks in the local world (11/24/2026; Claude, at Jace's word "start testing update 8 in the local world").**
outside-plugin 9d7ddda itself: `start_check` passed (RuneLite started it, nothing of its own failing). In the local
world's RuneLite with `-ea`, offline, the plugin set up by `stagecheck.py prepare`:
- 1 and 3: `stagecheck.py run all`, every stage PASS (11): Vorkath b two kills one trip of three, the walk out the trip's
  end and sent; a and the instanced Mole's d one kill, the walk out kept on the computer; the open lair, the raid, the
  Inferno and the Colosseum as before.
- 4, a death mid-trip: a new stage, Vorkath **e** (a kill, then the player dies in the next fight and respawns home 4
  ticks on, as the game does): PASS: one trip (EaIR19QxCd6s) of two, the second ended "died" with `tripEnd` "died",
  the teleport home not making it "left".
- 2, the page: the two trips' real recordings through the sketch against a stand-in relay (the list as the relay keeps
  it from their headers): two tiles, "2 kills ✼ 0:53 ✼ left" and "1 kill ✼ 0:37 ✼ fell", each with "the trip" and a
  number for each kill; the trip pages play end to end (88 ticks, marks at 34, 73 and 88 "left"; 61 ticks, 34 and 61
  "fell"); no page errors.
- Doom's burrow (the fix in this build): three delve levels, a slow descent, a quick one (a second after the window
  opened) and the claim: every level's window recorded with its items (2, 4, 6), "claimed" at the end.
- 5, the client log: nothing from wiki.outside failing, no assertion, no heap error (only RuneLite's own: no sound, no
  internet).
Left for the real game (Jace, after the relay's deployed, which goes after update 7 merges): one instanced boss, two
kills and out, to see the recordings reach his page and its tile there.

**An update a minute after logging in (11/25/2026, with update 8).** Jace: "could we update whenever someone logs in so
information is fresh rather than late? that may be breaking a runelite plugin hub rule or guideline". The reviewer's
terms were "an 'Update my page' action and an hourly sync"; what other Hub plugins do, read from their sources that
day: Wise Old Man's updates once at login (and at logout past 10k xp), RuneProfile on a 60-minute timer and level-ups
(at login only to make a new profile), WikiSync every 10 seconds while logged in (changes only). Built as the hourly
sync starting at login: a login from the login screen (not a world hop) sets its count a minute short of due
(`OutsidePlugin.loginTicks`, `LOGIN_SYNC_TICKS`), so its update comes a minute in (the game's state read by then,
held while somewhere dangerous as any update is) and the hour counts from it. LoginSyncTest; the README, the main
switch's description and warning, the bank's, and the side tab say so. Checked in the local world (the client's
proxied connections logged on port 9, nothing let out; What I'm doing off): ee601c0's line with it, the relay asked
at login and once more 60 s on; update 7 (12deb7a), at login only, nothing in the four minutes after. The whole plugin
210 tests, the cut 154, hub_check, hub_cut --check matches. Update 8's build 9e7ff31. Update 8's pull request says it:
"Also: the page updates a minute after login (the hourly sync starting at login), as Wise Old Man's plugin does."

**claude/blissful-wright-9vee14 merged into update 8 (11/27/2026, Jace: "2").** That session's work, built on this
branch: a corpse's loot as it came, a moment keeps no graphic before its start, a moment for every fight, the objects
on the tile a bridge hangs under written in the recording ("below"), the README's recording section, its picture and
the GIFs re-made at 50 fps, and the relay's newest encounters on the Array (deployed by it, eb0a55c, which carries the
trips code, 295711d: the relay that keeps trips is most likely already live). Merged clean (outstation 5062555). With
it, a moment draws those objects too (EncounterScene's `objects`, for a tile and its bridge's lower tile): at the
Leviathan the plateau's rocks stand at the player's height, the floor this branch drew under them, and the player on
them. The whole plugin 216 tests, the cut 160, hub_check, hub_cut --check matches. Update 8's build 9d712d2. The 50 fps
GIFs on outside-plugin's main too (14721a5), linked from outstation 4d3b3d7; and in update 7 (Jace: "the whole point is so the hub and github page have the new higher fps gifs asap"): a25c70d2dcb44c1705d54abcbeef533ad16ac545, 12deb7a with main's README (the two GIF links), hub_check and start_check on it passed, the fork's 467bd7f names it; update 8's build 4c5740a.

## A fix on its own: a run past 3 hours, and an encounter cut off by the time limit or a logout (12/05/2026; built, not sent)

Goji Berries (12/05/2026, Jace watched it): cleared the Colosseum's wave before Sol, waited about two hours (practising
in a simulator), then fought Sol. Nothing of it reached his page: his three runs that morning went up (deaths on waves 11,
6 and 8), and no file of his came to the relay after 16:26 UTC though the plugin was connected till 20:16. A run ends at 3
hours (`RAID_MOST`, "the time limit"), which `sendsByItself` never sent, and a run ended however wasn't started again in
the same instance (`runStopped`), so Sol's fight after it wasn't recorded at all. The run up to the time limit (or to a
logout, the other way it could have gone) should still be on his computer, in the Encounters tab, for Put on my page.

- `Encounters.sendsByItself`: "the time limit" and "logged out or hopped" go up by themselves once fought, as "left"
  does (standing rule: every fight goes up).
- A run at the time limit ends that recording and starts the run's next one on the next tick (`runStopped` stays off), so
  what comes after a long wait (Sol) is its own encounter.
- No new data, no new switch; the relay's unchanged. `EncountersTest.sendsByItselfOnlyWithAResult`.

**To try** (local world, the exact cut, `-ea`): with `RAID_MOST` lowered for the test build only, enter a run and stand
past it: the recording ends "the time limit" and goes up (index.json's `send`), and the next starts at once; a fight at a
boss, then log out: it goes up.

## A fix: a trip's walk out at Nex (12/05/2026; folded into update 10, outside-plugin e5c13ff)

Found in Jace's own recordings (79 at Nex, 12/02-12/04): every trip's last recording, the time after its last kill,
stayed on the computer (Nex_15, 23, 35, 44, 57 and 6). Nex's teleport to safety, as its instance ends, lands in the
Ancient Prison's lobby, which Discord's areas name Nex too, so the plugin never saw them leave; out of the instance, the
open area's quiet ended each 150 ticks after the last hitsplat as "the fight stopped", and only "left" sends a trip's
walk out (`tripTail`). Nex_6 went on to a log out at 103 ticks, after leaving the same way. Nothing was lost: every kill
went up; only the walk outs that close a trip didn't.

- `Encounters.leftTripInstance`: on a trip begun in the boss's instance (not a raid), out of the instance is out of the
  area whatever its name, after the row's few ticks of grace (a map load never reads as leaving). It ends "left", or
  as the kill or death already due. A walk out after two kills or more then goes up as the trip's end, as at every
  other boss.
- No new data, no new switch; the relay's unchanged. `TripsTest.outOfTheBosssInstanceIsOutOfTheTrip`.
- Not in it: the tails' foe. A walk out's foe is whatever took hitsplats in it (strip.js's foes(), everyone's hits),
  so Nex_23's reads "Blood Reaver": other players finishing Nex's blood-phase reavers before the teleport. That's the
  NPC's real name; the trip's tile shows its kills, not the tail's foe.

**To try** (local world, the exact cut, `-ea`): a trip of two kills or more in a boss's instance, then out of the
instance into a place of the same area's name: the walk out ends "left" within a few ticks and goes up (index.json's
`send`); a trip of one kill, the same, stays on the computer. Jace, in the game: a Nex trip of two kills or more, then
the teleport out to the lobby: the trip's last card says how it ended.

Checks (cloud, 12/05/2026): `gradle test` 263 passing, `hub_check.py` on the plugin and the cut passes; `start_check.py`
can't reach repo.runelite.net from the cloud: GitHub's tests workflow ran it on #94 (passed).

Jace on whether it was a bug (12/05/2026): "nex should not be an exception to the no upload rule, it should follow the same
rules as every other boss enocunter"; and "i haven't started testing update 10 yet and i am at nex so may as well fix it now
and i test it with the fix": in update 10 (below, "The Nex walk out folded in").

## Update 10: Discord from the side tab, kill times sent, glimpses, Bank off (12/04/2026, outside-plugin 79183ad, runelite/plugin-hub#21911, merged 12/14/2026)

**Merged 12/14/2026** by the Hub's bot, as sent (no reviews or asks). Its page half went live the same day (ghillie#213, outside-wiki#283, revision 136).

**Ready to send (12/04/2026).** The cut of outstation 384c023 (#85) is outside-plugin
**bd92449** (bd924498f0581b4a2c80433cbd465e713d88d119, outside-plugin#33). It sits on update 9's eb6b59c as the Hub has it,
with Bank off (487e025, da2c035) and main's README line (#32) merged in, so outside-plugin main now holds update 9 too
(it had lived only on `claude/project-thread-c0va6u`). `hub_cut.py --check` matches and `hub_check.py` passes; the
same cut passed `gradle test`, `hub_check.py` and `start_check.py` in #85's CI. The fork's `outside-update-10`
(jhmcubed/plugin-hub 687a375, from the Hub's master 2c5fc76) changes only `commit=`. The pull request's title, text and
Jace's in-game test list are in the project's files, update-10/hub-pull-request.md. Waiting on Jace's test and his OK
to send. The compare: eb6b59c...bd92449.

Jace (12/04/2026, on a lone bug fix: "i dont want the plugin hub reviewers to feel like they waste their time approving
bugs"): update 10 carries a real update. Alts under one page (below) move to update 11.

- **The Recent list counts trips** (outstation#84): Recent is the newest 30 cards, a trip's kills one card.
- **Kill times with each upload** (`EncounterTimes`, the kills half of ghillie's replay/times.js): the game's own time
  lines, already in the recording, sent as the upload's `times`, so a personal best reaches the owner's Discord as the
  fight goes up. Only times the relay takes, at most 8.
- **Timed by Outside** (status.md's "Kill times' fallback", decided 12/04/2026): a lone boss killed with no time line from
  the game (the Giant Mole, the King Black Dragon, a God Wars general) is timed from its first hit to its death,
  `by: "outside"`. The relay keeps those apart (their own group in each boss's best and the history), calls one a best
  only against the page's earlier Outside times for that boss, and never the first; the page shows the game's times
  where a boss has any, and "timed by Outside" where it has only Outside's.
- **Post my fights to Discord** in the Encounters tab (hub part `discord`): the relay's `?discord=1`, the same setting as
  Edit my page; on the player's press only; the webhook never kept in RuneLite's config.
- **Glimpses** (hub part `glimpses`; Jace named them, as "sightings" is ghillie.wiki's): a pet, a level from a setting's
  level up (99 to begin with), a collection log slot or a combat task outside a fight, each its own switch (on), recorded
  from the game's line for `GLIMPSE_TICKS` (a pet's till it's seen), with its moment, and sent as an encounter is with
  `glimpse` in its meta. The Encounters tab lists them among the encounters, marked, and alone under the Glimpses view;
  the relay keeps the kind, leaves them off the Array's fights feed, and posts them to Discord with their own tick.
- **Bank and Deathbank off to begin with** (3468c74, a1f9055; existing pages keep them on).

**Not in it, and why.** The "rolling memory" of the plan (the last seconds kept in memory always, so a death outside a
fight could be caught from before it) is left out: a pet's, a level's, a slot's and a task's moment all come with or after
the game's line, so the recording starting at the line catches them, and the Hub's reviewers needn't weigh an always-on
capture. Deaths outside fights wait for it.

**For the reviewer** (the pull request's words):

> Glimpses record nothing until the game itself says one of the ticked things happened (its own chat line: a pet, a level,
> a collection log slot, a combat task). Nothing is buffered or kept in memory beforehand. From that line the recording
> runs about 4 seconds on the player's computer and goes to their page exactly as an encounter does (other players' names
> and chat taken out, never from the Wilderness or PvP), under the same "Put each encounter on my page" switch, and each
> kind has its own switch. Kill times are read from the same recording that's already uploaded: no new data. The Discord
> box sends the webhook the player pastes to the Outside relay when they press Save, nothing else.

The manifest's `warning=` stays as the reviewer wrote it; only `commit=` changes.

**The local world (12/05/2026): passed**, on bd92449 itself in ghillie's `tools/local-world` (RuneLite 1.13.7, `-ea`,
`--offline`); the whole report and its screenshots are in the project's files, update-10/local-world-results.md.

- Every stage passes (14, as for update 9).
- Kill times, each recording's meta built as EncounterShelf builds it: Vorkath's `{"time":"1:48","pb":"1:12"}`; the
  Giant Mole's kills and the King Black Dragon's one time each, `by: "outside"`; the raid, the Inferno and the Colosseum
  only the game's own times.
- Glimpses (`glimpseLevel` 1): a level, a log slot, a combat task and the pet line each made a recording marked
  `glimpse` (level, slot, task, pet) in its header, meta and the index; the pet line with no pet still made "a pet", 9
  ticks. At 99 a level-50 line made nothing, and with `glimpses` off nothing at all.
- The tab: Recent (18, a trip one card), the dropdown's Glimpses (4) holding only them, each marked in blue; the Discord
  box's Save with a made-up webhook, offline, cleared the field and said "the relay's out of reach: try again in a bit";
  the webhook in none of RuneLite's files.
- A fresh profile: Bank and Deathbank off. The client log: nothing of `wiki.outside`'s failing.
- Found, none holding the update: "glimpse: a combat task" doesn't fit the card's row in the tab's width, so a task's
  card shows no mark (the border is there); the Discord box's buttons read "Send…" and "Remo…"; a kill not credited
  (the Mole's b) and Corp's last visit still get an Outside time, which could make a false "best (timed by Outside)";
  and RuneLite saves every default when a plugin loads (`ConfigManager.setDefaultConfiguration`), so every install
  that ran update 9 keeps Bank and Deathbank on, page or not, and `keepBankForPages` never sets anything (new installs
  start off, as wanted).

**Fixed the same night** (12/05/2026, Jace: yes to the first three; Bank's left as it is): a glimpse's mark on a line
of its own, the Discord box's Save on its own row with Send a test and Remove in full, and no Outside time for an
uncredited kill or a visits' run (outstation#90, a2ffa38). Cut as outside-plugin **db0c9c9**
(db0c9c9850d9167f8fe05249f3fd09a15da4eed1, outside-plugin#34): `gradle test` (262; the cut 206), `hub_cut.py --check`,
`hub_check.py`, `start_check.py` and the local world again (the three seen, the stage recordings' metas rebuilt, the
client log clean). The fork's `outside-update-10` now points at db0c9c9 (jhmcubed/plugin-hub 1b58f02); the pull
request's compare is eb6b59c...db0c9c9.

**Moved up the same night** (12/05/2026, Jace in his in-game test of db0c9c9: "if someone has to scroll all the way to
the bottom of the encounters tab in the plugin, i don't think a lot of people will notice that feature"): **Post my
fights to Discord** and its box now sit under Record now, above Your encounters, not under every card; the Hub README
says so (outstation 131a485 on a2ffa38, merged into main as #93). Cut as outside-plugin **da4769f**
(da4769f2125540ffc7e4bbf0b1fd4fe53072ba7b, outside-plugin#35): `gradle test`, `hub_cut.py --check`, `hub_check.py`,
`start_check.py` on the cut, and the local world (the tab with the box closed and open, Save offline failing cleanly,
the list's bottom only Copy the folder's place; the client log clean; update-10/local-world-results/discord-near-top-*.png).
The fork's `outside-update-10` now points at da4769f (jhmcubed/plugin-hub 86ce497); the compare is eb6b59c...da4769f. Main's
wording pass (#92) isn't in it: it waits for update 11.

**The Nex walk out folded in** (12/05/2026, Jace, above): outstation f5b48d4 (#94) cut as outside-plugin **e5c13ff**
(e5c13ff3fa48b94d699229318bf70fa3dea4b05b, outside-plugin#36). The cut carries main's wording pass (#92) too (the
page-access line's "its field reports"), since Jace's in-game test starts fresh on it. `gradle test` (263), `hub_check.py`,
`start_check.py` (#94's CI) and the local world on e5c13ff: every stage passes (16, the 14 and ghillie's new `nextrip` a
and b: the walk out into Nex's lobby "left" within a few ticks, sent after two kills, kept after one); the client log
clean; project files update-10/local-world-results/stagecheck-e5c13ff.txt. The fork's `outside-update-10` still points at
da4769f (86ce497): moving it to e5c13ff was refused by auto mode from the cloud, to do before the pull request is opened.

Still Jace's, in the real game: the list in update-10/hub-pull-request.md, on e5c13ff (it adds a Nex trip); before that, on da4769f (the Discord post and its test, a real
Mole or KBD twice, a real level, slot or task). What he'd already checked on db0c9c9 still counts: the move changes
only where the Discord box sits.

**The side tab's words and moment pictures folded in** (12/05/2026, Jace: "succinct and to the point while still
including all pertinent info", and the Discord post's moment as a turning picture): outstation main 8a60da3 cut as
outside-plugin **047dae9** (047dae95cd39e43cf321f9f38dc7f9efabf7b8c8, outside-plugin#37), on e5c13ff. It adds the side
tab's clarity pass (#95: each section's line short, its whole old text on hover; "best time · kept on page until beaten"
and "keep once beaten"; no keep box on a collection log fight; glimpses named; "Post to Discord"; every string in the
project files' update-10/side-tab-text.md) and the moment pictures for Discord (#96 to #99: `MomentCard` draws the
moment turning once as a GIF, 7.7 s a turn, closer on the player, sent with the upload as `card`; the relay keeps it
and the Discord post carries it). `hub_cut.py --check` matches; `gradle test` (the cut's 210), `hub_check.py` and
`start_check.py` pass on it; the local world on 047dae9: every stage passes (16), the client log clean
(update-10/local-world-results/stagecheck-047dae9.txt). The fork's `outside-update-10` needs moving to 047dae9, with
Jace's OK in the thread, before the pull request is opened. Jace's in-game list (update-10/hub-pull-request.md) is now
on 047dae9: it adds the Discord post's turning moment and the side tab's words.

**Your own drop named** (12/05/2026, Jace: yes to it in update 10): outstation main 11e0604 (#101, the picture's new
address; #102, the plugin records whose each ground item is, so the Discord moment names only the player's own drop and
new log slot) cut as outside-plugin **f28e5e1** (f28e5e174c34c2d999566758b375928d05c49c38, outside-plugin#38), on 047dae9.
`hub_cut.py --check` matches; `gradle test` (210), `hub_check.py` and `start_check.py` pass; the local world on f28e5e1:
every stage passes (16), the client log clean (update-10/local-world-results/stagecheck-f28e5e1.txt). The fork's
`outside-update-10` needs moving to f28e5e1, with Jace's OK in the thread; his in-game list is on f28e5e1.

**The final cut, with what his test found** (12/05/2026, Jace testing f28e5e1 in the game: items 7 and 8 passed):
outstation main fa2ddc5 (#106: "webhook set ✓"; the glimpse switches under their own Glimpses section, keys unchanged;
"✓ kept on page for good" on a collection log fight; every setting's hover rewritten in plain sentences, Keep up to (MB)
brought up to date. #107: an ordinary kill's Discord caption its kill count, "kc 112", not "recovered footage". #109: a
trip's bar in Recent in outside.wiki's teal, not lime) cut as outside-plugin **846fd59**
(846fd59726e16f6a05f0ef4570a0c158a2bb7be3, outside-plugin#39), on f28e5e1. `hub_cut.py --check` matches; `gradle test`
(210), `hub_check.py` and `start_check.py` pass; the local world on 846fd59: every stage
passes (16), the client log clean (update-10/local-world-results/stagecheck-846fd59.txt). The relay's half of #107 (the post's line and title name its kind)
and the bigger star picture (outside-wiki#240) are live for every version. The fork's `outside-update-10` needs moving to
846fd59, with Jace's OK in the thread; his in-game list is on 846fd59 (item 11: what's new).

**Every long hover wrapped** (12/05/2026, Jace: "there are quite a few that are very long like that across the screen"):
outstation main baa69ed (#112: a setting's description over 80 characters starts with `WRAP`, a 260 px div inside
RuneLite's own `<html>`; the side tab's hovers over 48 characters through `tip()`, 220 px; Record my encounters and Put
each encounter on my page shorter) cut as outside-plugin **fb34677** (fb346771196cd0b1bc0a3b9cc6c2e41dc42d681e,
outside-plugin#40), on 846fd59. `hub_cut.py --check` matches; `gradle test` (210), `hub_check.py` and `start_check.py`
pass; the local world on fb34677: every stage passes (16),
the client log clean (update-10/local-world-results/stagecheck-fb34677.txt). The fork's `outside-update-10`
needs moving to fb34677, with Jace's OK in the thread.

**The Nex trip fixes** (12/05/2026, Jace testing fb34677: a two-kill Nex trip with Every fight ticked; the card said 1
kill, the second kill's GIF had no drop, the teleport out posted): outstation main 2424107 (#114: a recording that ends
killed is a kill though the game sent no death for Nex; `EncounterScene.trim` lets the lead-in before the newest anchor go
when the buffer is full, so the drop still gets a frame; the relay never posts a trip's walk out as an every-fight post)
cut as outside-plugin **35f6c3f** (35f6c3ff7ec30d010d5b7677ba70f6c89b65cd68, outside-plugin#41), on fb34677. `hub_cut.py
--check` matches; `gradle test`, `hub_check.py` and `start_check.py` pass; the local world on 35f6c3f:
update-10/local-world-results/stagecheck-35f6c3f.txt.

**The way out** (12/05/2026, Jace retesting 35f6c3f: the fixes held, but the trip's walk out still showed as its own
encounter card and page, reading like a third fight): outstation main 9eaa38c (#116: an opened trip's cards are named
kill 1, kill 2, the way out, and the way out has no keep, shown, feature or take down of its own; on outside.wiki,
ghillie #165 / outside-wiki #248, its page plays the whole trip from it and its tile mark reads `out`) cut as
outside-plugin **7b757e3** (7b757e3351359714b7ae39d011fe1abcabfb14df, outside-plugin#42), on 35f6c3f. `hub_cut.py
--check` matches; `gradle test`, `hub_check.py` and `start_check.py` pass; the local world on 7b757e3:
update-10/local-world-results/stagecheck-7b757e3.txt.

**Only the boss's death, and your own hits** (12/05/2026, Jace testing 7b757e3: his trip's way out read "Nex, Blood Reaver
· kill 3": Nex respawned and others hit it as he left, hitsplat 17, and a Blood Reaver died in the corridor to someone
else): outstation main 2466ffe (#117: a recording's kill is its label's foe dying, any foe's when the label names none;
`struck` is the player's own hitsplat on that boss, a miss too; a trip's end without it is the way out, with it "left
mid-fight"; trip recordings summarized before are read again once, `bossRead`) cut as outside-plugin **79183ad**
(79183adc572c05338fc0469314c093db1dfb52ba, outside-plugin#43), on 7b757e3. `hub_cut.py --check` matches; `gradle test`,
`hub_check.py` and `start_check.py` pass; the local world on 79183ad: update-10/local-world-results/stagecheck-79183ad.txt.
The fork's `outside-update-10` moved to 79183ad (jhmcubed/plugin-hub b4506fb) 12/05/2026 with Jace's OK in the
thread ("let's just start with what we have now": the expanded glimpses wait for update 11); opened by Jace as runelite/plugin-hub#21911 (12/05/2026 17:43 UTC).

## A later update: Discord posting from the plugin (noted 12/04/2026, not scheduled)

Fights to the owner's Discord are set on the profile for now (the relay's `?discord=1`, relay/src/discord.ts; outside-wiki's
encounters box). Jace, 12/04/2026: "can we have both eventually but start with profile for now?" So a later Hub update adds:

- **The same setting in the side tab:** the webhook and the four ticks (personal bests, collection log slots, kept for
  good, every fight), saved to the relay through the same route, so the profile and the plugin show one setting. The
  webhook goes to the relay only, never kept in RuneLite's config in plain sight of other plugins' screenshots.
- **The fight's times in the upload's meta** (`times`, the shape `?times=1` takes): the plugin's Summarizer reading the
  game's time lines as replay/times.js does, so a personal best posts the moment the fight goes up instead of after a
  page has read it.

A new send (the webhook to the relay) is reviewed by the Hub: its own switch, and the README's "What it sends" says so.

## Update 11 (planned 11/22/2026 as update 8; moved to 9 on 11/23/2026, to 10 on 12/03/2026, to 11 on 12/04/2026): alts under one page

### Update 11 made ready (12/05/2026): outside-plugin's claude/project-thread-1v3m8g

`SUBMITTED` gains `kinds`, `relabel`, `webhooks` and `alts` (Jace: "let's get update 11 going"). **A fix to update 10
while it's in review** (runelite/plugin-hub#21911, 79183ad): cut with those four taken back out of `SUBMITTED`, so the
fix carries nothing of update 11's (`hub_cut.py --check` against 79183ad's tree says "matches" then).

- On the cut: `gradle test`, `hub_check.py` and `start_check.py` passed. The local world: the stage set, 14 of 14
  (the Nex trip's stages aren't on ghillie's main yet). With the whole plugin against a local relay (the Hub's cut takes
  only the real relay's keys): a clue line, a kill count line and a diary line each a glimpse (`clue`, `kc`, `diary`);
  a log slot during the clue's glimpse a mark on it; Vorkath's stage with "Kill counts every" 1 a fight marked
  `kc 419`, no glimpse of its own. Alts: Add a character on one client gave a code (shown and copied), typed in the
  other's Link to my main: "an alt of Camo Main (private)"; the main's tick then showed it in both pages' GET /game.
  Webhooks: two saved, each its own ticks, kept apart when switching; the eye showed one whole.
- Found there and fixed: once a webhook was saved, the paste box stayed under its address with its own eye (two
  addresses, two eyes). The paste box now shows only for a new webhook; a saved one's address is changed by Remove and
  adding the new one (README.hub.md says so).
- Jace's list for the real game: project files `update-11/in-game-test.md`.
- 12/06/2026, after Jace's first look ("we need to keep the plugin inuitive and cohesive between menus and text"):
  the side tab's third tab is **Recordings** (was Encounters), its list **Your recordings**, and every line naming the
  tab says so (README.hub.md, the settings' hovers, ghillie's empty profile line); "encounters" stays where it means
  fights. The settings gain a **Recordings** section above Encounters and Glimpses holding **Space for recordings
  (MB)** (was Keep up to (MB) under Encounters; the key `encounterKeepMb` kept, so a value set carries over), Jace
  "yes" to that layout. A clue's casket window is laid over its moment and its big drop named (#131). All behind
  `kinds`; update 10's cut still matches 79183ad. `gradle test` (whole and cut), `hub_check.py` and `start_check.py`
  passed on the new cut; settings and labels only, so the stage set wasn't rerun.
- 12/06/2026, Jace "sure": the side tab's cards show what else one caught as the page's tiles do (a glimpse's other
  kinds as "+n", an encounter's purple first or its first mark, "+n" for the rest, each whole on the hover). A
  raid's purple is no longer also marked as a big drop (the local world's raid read "a purple +1", the +1 the same
  scroll). Every glimpse kind's GIF made in the local world (ghillie's `::stage glimpse`, `do loot`): project files
  `update-11/glimpses/`.
- 12/06/2026, his mass Nex: the GIF's ground labels only what fell at the kill (a UIM juggles items; #133), raids
  captioned CoX/ToB/ToA/TFA, the cut-off a tick earlier (#134), then (#135) the drop only an item that's his (another
  player's bolts a tile off had been taken for it), and a full scene buffer after the kill thins its frames instead of
  stopping (his drop nine ticks after Nex died was never in the moment). Cut: outside-plugin 9b785a3.
- 12/06/2026, ghillie felt a small hitch at kills: the Discord picture churned about 700 MB of memory a kill (a
  Vorkath-sized moment; read with boxed lists, every frame's working arrays new, the JDK's GIF writer). Now one set of
  arrays for the turn, the moment read unboxed into one array, the GIF written by our own LZW (`Gif.Lzw`; every frame
  pixel for pixel the same): about 70 MB, the memory clean-ups in a 512 MB test heap 61 to 19 (MomentCardTest's
  aRealMomentDrawn prints it; the Hub refuses java.lang.management in the plugin, so the log says only the time). Not delayed further: it already waits for the
  recording's end, at the lowest priority, and a delay would only move it.

**Built 12/05/2026** (hub part `alts`; relay/src/link.ts, docs/protocol.md "Alts under one page"), as planned below,
with these particulars: the code is 8 characters (no 0/O/1/I/L), typed with any case, spaces or dashes; it lives as its
hash in the Directory beside its main, so the alt's channel finds the main from the code alone. The side tab's Page tab
has **Your characters** (one button until it's opened, read then): Add a character (the code shown and copied), Link to
my main (only while nothing's linked), each alt a tick (shown or not) and a ✕; on an alt, "an alt of <main>" and its ✕.
Names are the game's as each side last showed them. The page's switcher row: ghillie's outside.wiki, from GET /game's
`alts` / `main`. **To try in the local world:** two characters (two clients), a code from one claimed by the other, a
wrong code, the tick, the ✕ from each side, a third character's code refused on the main.

### Update 11 also: more glimpses (built 12/05/2026, hub part `kinds`, not in any cut yet)

ghillie, 12/05/2026: "maybe we could also include the option to capture a drop over a certain value? kind of similar to
dink's options", then "kc milestones, definitely purples, clues maybe but that might overlap and send more than one if
value of loot is more than threshold or you get a clog, virtual levels, or just build all of them and we can subtract
from there". Built in the whole plugin behind `kinds` (`// hub:cut kinds`, and `// hub:else kinds` lines holding update
10's words, so the cut with `kinds` out is byte for byte update 10's); add `kinds` to SUBMITTED for update 11.

- **The settings** (Glimpses section, positions 5 to 13; each starts on but Deaths): **Big drops worth at least**
  (1,000,000; one item, a stack as one, at Grand Exchange prices, as Dink's Min Loot value; NpcLootReceived,
  ServerNpcLoot, and the Loot Tracker's EVENT and PICKPOCKET loot), **Raid purples** (the Loot Tracker's raid reward,
  by the three raids' unique names), **Kill counts every** (100: the first and every 100th, from the count line),
  **Clues from** (Elite; and any tier's every 100th), **Quests** (the quest scroll's title), **Achievement diaries**
  (the message box's line), **Levels past 99** (from StatChanged's experience), **Experience every** (50 million past
  99; 200M always), **Deaths** (off; outside a fight only).
- **One moment, one recording.** A second kind while a glimpse records is a `mark` line on it (a clue whose casket is a
  big drop and a log slot goes up once, carrying all three); a kind while an encounter records is a mark on the
  encounter (a purple, a kill count milestone, a big drop at a boss), never a glimpse of its own; a drop or purple within
  `DROP_AFTER` (10) ticks of an encounter ending is that encounter's. The meta carries `marks: [{kind, what}]`.
- **The relay** keeps the new kinds and `marks` (12 at most); Discord's glimpses tick posts an encounter with marks too,
  once, its line naming every mark; its picture's words lead with a purple.
- **outside.wiki** (ghillie `claude/update-11-glimpses`, on the unshipped update 10 page branch): the new kinds' words,
  and a tile's marks in its facts and spoken label.
- **To try in the local world:** each kind's line or event once outside a fight, a kill count line inside one (a mark,
  no glimpse), a clue line then its casket's loot (one recording, marked drop), a drop just after a boss kill (none).

### Update 11 also: several Discord webhooks (built 12/05/2026, hub part `webhooks`, not in any cut yet)

ghillie deferred both to update 11 on 12/05/2026: several webhooks, each with its own ticks, as Dink has; and a webhook
shown shortened, the whole address behind an eye button.

- **The side tab** (the Discord box, additive to update 10's, so the cut with `webhooks` out is update 10's byte for
  byte): a list at the box's top, Webhook 1 … 5 and A new webhook (hidden while there's none); under it the picked one's
  address shortened (`discord.com/…5678/abcd…`) and the eye, which reads the setting again with its whole address
  (`&reveal=i`) in a field that can be selected and copied, never kept; the ticks, Save, Send a test and Remove are the
  picked one's. Save on A new webhook adds the pasted one; on a webhook, a pasted address replaces it.
- **The relay** (live once merged; an update 10 plugin and the older page see the first webhook as "the webhook"):
  `hooks` on GET and POST, `keep: i` so the plugin sends back a webhook's ticks without its address, each webhook's
  own posted list (`discordPosted:<webhook id>`; update 10's list is the first's), a deleted one marked broken alone, a
  post waiting for its picture sent to each webhook it was for. docs/protocol.md, "Several webhooks".
- **To try in the local world:** two webhooks (two stand-in Discords), different ticks, a fight that meets one and both;
  the eye; Remove the first (the second moves up); an update 10 plugin's box against the new relay.

### Update 11 also: a "Record now" named for its boss (built 12/05/2026, hub part `relabel`)

Phas3r_IM's Zulrah kills went up as "Zul-Andra", Boulder Bros' as "Poison Waste", Don Danz's Phosani's as "Sisterhood
Sanctuary": each a **Record now** pressed before going in, named after the place (the relay's FEED_AS has counted them
under their boss since 12/05/2026). Now a hand recording named for a place no boss is of takes the name of the first
boss's or raid's area of Discord's it reaches (Zulrah, Nightmare of Ashihama), or of a boss of a place of its own that
fights them, once; the end line carries it as `label`, which EncounterStrip reads over the header's, so the upload's
meta and the side tab's list name the boss. **To try:** Record now at Zul-Andra, then the boat to Zulrah.

**The order since 11/23/2026** (Jace: "let's swap update 8 for update 9. i want trips to come after update 7 ships"): update 8 is **trips** (planned in "Update 7 (planned, 11/22/2026)" below, under **Trips**), update 9 was these alts (update 10 since 12/03/2026, when update 9 became the Encounters tab organized and `!outside`).

Jace: "plan the alts linking for update 8" (after "people like might being able to have one profile that ties all of
their characters together as a package"; done without Outside.wiki accounts). Trips moved to update 9 that day, and back to 8 on 11/23/2026 (above).

- **Each character keeps its own key and page.** Updates never collide; nothing about how a character sends changes.
- **Linking by a one-time code, never the main's key.** The main's key is the whole page's control, so it never leaves
  the main's client (pasting it into an alt's, or a key derived from it, would put that control in a second place).
  - The main's side tab, Page tab: **Add a character** asks the relay for a code (6 to 8 characters, 10 minutes, one use,
    made with the main's key) and shows it with how long it lasts.
  - The alt's side tab: **Link to my main**, a box for the code. The alt's plugin sends it with the alt's own key; the
    relay checks both and records the link. Both side tabs say it's done, naming the other character.
  - At most a handful of alts a main (say 10); an alt has one main; a main can't be someone's alt.
- **Unlinking** from either side tab (Unlink this character / each alt's ✕ on the main), at once, no code.
- **Shown or not:** each link is public (both pages show it) or private (only the owner, opened from Edit my page, sees
  it), chosen on the main, private to begin with, so nobody's alts are shown by surprise.
- **The relay:** `POST /link/<channel>?key=` (the main asks for a code), `POST /link/<alt>?key=&code=` (the alt claims it),
  `DELETE /link/<channel>/<other>?key=` (either side), the links in the channel's record and on GET /game as
  `alts: [...]` / `main: "<name>"` when public. Codes kept hashed, 10 minutes, one use; tried codes limited.
- **The page:** outside.wiki/<main> gains a character switcher under the name (each character's own page, its own
  readings, as tabs or a small row of their names and account-type badges); an alt's page says "an alt of <main>" with a
  link, when public. Search by an alt's name lands on the alt's page as now.
- **For the Hub:** no new game data; two buttons and a code box; the README says what linking shares (that the
  characters are one person's, only when public). The warning stays as the reviewer wrote it.
- **Checks:** relay tests for every route (codes expire, are single-use, can't be guessed fast, can't link a main as an
  alt), the local world with two characters on one machine (two clients), the page at both widths.
- **Jace's calls (11/22/2026):** private to begin with; a switcher row under the name. Whether an alt's page lists its
  siblings wasn't answered: Claude's default, only while the link is public, the same row as the main's.

## Update 7 (planned, 11/22/2026)

**The order (11/22/2026, Jace: "yes, go with that order"):** update 7 is the collection log alone (small, one new kind
of data behind its own switch, readable in one sitting), with the "moment couldn't be made" warning made a one-line
note; update 8 is trips (the plugin's part: no gaps between an instance's kills, a trip id); meanwhile, on outside.wiki
alone with no Hub update, kill times and personal bests from the game's own lines the recordings already keep. Then the
year on areas only (on the log's diary), then a Discord post per PB. Update 7 goes to the Hub only once #21147 merges.

Added to update 7 the same day (Jace: "yes, add it to update 7"): the personal bests RuneLite already keeps (ChatCommands'
RSProfile group "personalbest", seconds by boss, written from the game's PB lines and the Adventure Log's boss times;
read as Dink does), sent with the snapshot, so a page shows its best times without fresh kills, as "the game's best,
not on file" until a recording matches it.

Jace: "plan it for update 7". The collection log read by Outside itself, for players who don't use RuneProfile
(SaluteCFlagg's page: "RuneProfile has no record of SaluteCFlagg ... the collection log's slots, drop rates and which
pets are had stay dark"). The game gives a plugin the log only while it's open (as RuneProfile, WikiSync and
TempleOSRS each find), so: a switch, Send my collection log, off to begin with; opening the log sends the slots had and
their counts (checked first in the local world: whether one open is enough, without every page); new slots from the
game's "New item added to your collection log" line; the side tab saying "open your collection log once" when the
count the plugin already sends has passed what was synced. The relay keeps it; the page uses it where RuneProfile has
nothing, or whichever is newer.

**Trips** (11/22/2026, Jace: "People consider instances with bosses that respawn a 'trip' with multiple kills in
succession over a period of 1-3 hours"; "yes plan trips for update 7"). Each kill stays its own recording (findable,
its own time and PB, the length limit's 50-minute parts never cutting a fight, a crash losing one kill), and the kills
of one instance visit are joined into a trip:
- no gaps: in an instance, the next recording starts as the last one ends (the respawn wait and re-gearing kept), so
  played end to end the trip is whole;
- a trip id on each, the same for every kill of one instance visit, ended by leaving it or dying;
- on the page, one card a trip (the boss, kills, the whole time, what dropped, how it ended), played straight through
  with a mark at each kill to jump to; a kill still shared alone;
- each kill uploaded as it ends, so a trip shows while it's going and a crash keeps what came before.
Instances first; an open area's kills in a row maybe later (others come and go, and the 90 s quiet ends one).

Moved into update 6 the same day (Jace: "include goal re-ordering in this update too", and of the levels a death
lost, "why wait for update 7 when you can just drop it now"): the goals reordered in the side tab, each row dragged by
its handle (`Goal.Kept.move`, a lime line where it'll go; the page lists the rest in that order under the one shown);
and `Delves.java` and `delve_lost` taken out (the page counts every level: each "already rolled for the loot", a unique
claimed before going deeper). The cut's `gradle test`, `hub_check.py` and `start_check.py` passed again after both.

### Update 7: built (11/22/2026; round two the same day, not sent)

The collection log, part `clog` (`Clog.java`, in `PARTS` and `SUBMITTED`): "Send my collection log", off to begin
with. What the reference plugins do (RuneProfile's plugin at b3615fc, WikiSync at 1ff4ea0, TempleOSRS at the Hub's
b8d1f89): the game hands a plugin the open log's slots by its script 4100 (args: item, how many), only the page shown
until the log's search is pressed; all three press it themselves with `Client.menuAction` (RuneProfile and TempleOSRS
as the log opens, WikiSync from a button), which `hub_check.py` forbids, so Outside asks the player to press Search
once (the chat, once a session, as the log opens while the page is behind; the side tab's line under Update my page).
The log's pages from the cache (enum 2102, params 683, 689, 690, replacements 3721, as WikiSync and TempleOSRS); the
chat's "New item added to your collection log" matched by name to the log's own items. Held for the next update in
both versions (never from anywhere dangerous). The relay's keep `clog` (docs/protocol.md, "Kept for the page"); the
page's `logGet` in ghillie's outside.js. With it, the encounter moment's "nothing drawn near the middle" is one info
line (`EncounterMoment.NoMoment`), not a warning with its stack.

Checked: gradle test (whole 194, cut 138), hub_check (both), hub_cut --check, start_check (both), the relay's tests and
tsc. In the local world (ghillie's tools/local-world, stage `clog`, the cut with `-ea`): the server's 4100 calls read
and held, the real cache's layout (5 tabs, 125 pages, 1,944 page items, about 63 KB), a short read sent as additions,
the chat's Twisted bow matched to 20997; the whole plugin against a local relay: Update my page sent the merged log,
the relay kept it, the switch off took it down; the page drew it (a player with no RuneProfile). Jace: deploy the relay,
then try it in the game (the list in the session's report).

Round two (11/22/2026, Jace's answers): RuneLite's wiki forbids `Client.menuAction` "Except for the 1 exception", and its
"Sensitive APIs" names it: "There is currently only 1 acceptable use case for this function - fetching collection log
data: client.menuAction(-1, InterfaceID.Collection.SEARCH_TOGGLE, MenuAction.CC_OP, 1, -1, "Search", null)".
`hub_check.py` now fails every other call and lists that one as sensitive (and takes a folder, so the cut is checked
itself: before, it always checked this folder whatever it was given). So, as WikiSync's and TempleOSRS's: an **Outside**
button in the log's header row (`ClogButton`, WikiSync's drawing, left of the other plugins' buttons), pressing it that
call and the log's start (2240), only on the player's press. And the log is **sent as it's read** (Jace: people would
think it broken), not held for the next update: a whole read at once (a minute apart at most), the chat's slots three
minutes apart at most, merged (`Clog.Outbox`); held anywhere dangerous and sent on leaving, said in the chat. The chat says
"your collection log is on your page: N slots"; the side tab's line says what the page has and when.

And the personal bests (11/22/2026, Jace: "yes, add it to update 7"), part `pbs` (`Pbs.java`): "Send my personal bests",
on, the bests RuneLite's Chat Commands plugin keeps (`personalbest` on the RuneLite profile, read as Dink's
`KillCountService.getPb` reads them, none while that plugin's off) as the snapshot's `pbs` when they've changed; the
relay's `gameFields` keeps them; the page's best column shows them as the game's best. The Hub's `warning=` stays as the
reviewer wrote it ("covering you for current and future uses": "The first update, merged"): update 7 changes only `commit=`.

### Update 7 made ready (11/23/2026, on the memory fix)

Jace: "get update 7 ready". outside-plugin `claude/exciting-lovelace-q14wvd` at
cf6c3399536f0611c1c88bf423fb7a84bc5a4674: the memory fix's 8b6d50c (the Hub's 6bed558 under it) with update 7's cut
(charming-wozniak's 84227d0, 0399cde, 72cfb28, 4f82bc4) merged on, no conflict. What's in it: the collection log (the
Outside button in the log's header, sent as it's read, "Send my collection log" off to begin with), the personal bests
RuneLite keeps ("Send my personal bests", on: the page's best column has had a place for them, empty till now), a
moment's ground at the world view's heights (ur_neat's Chambers of Xeric: the ground floated off flat ground), the side
tab's "The aether and registers" (notes in any register carry the lime star) and the README's register line.
hub_cut --check matches outstation's branch; gradle test 146; hub_check passed (the one menuAction listed as
sensitive); start_check passed on cf6c339 itself. The relay that keeps `clog` and `pbs` is live (deployed 11/22/2026
19:14 UTC, a9f07d6). Tried and sent 11/24/2026 ("Update 7's last checks", below): the fork's `outside-update-7`, dcc3236.

**Jace's test** (`Try the plugin.bat cf6c339`, `-ea`):
1. The side tab: Send my collection log and Send my personal bests (both on to begin with) are there; the Page tab says "The aether
   and registers".
2. Personal bests: RuneLite's Chat Commands plugin on; Update my page. On the page, the kills' best column shows his
   bests as the game's.
3. The collection log: Send my collection log on, open the log in the game: an Outside button left of the header's
   other plugins' buttons. Press it: the chat says "your collection log is on your page: N slots", N about his count;
   the page shows the log's slots.
4. Send my collection log off: the page's log goes back to RuneProfile's (or dark).
5. Any fight off flat ground (a raid room, a slope): its moment's ground sits under the models, not floating.
6. The client log: nothing from wiki.outside failing, no assertion.

Jace's test of cf6c339 (11/23/2026), so far: the collection log, Send my collection log on, Outside pressed: "your
collection log is on your page: 649 slots", and the page has it whole (outside.wiki/sburb's keep: 5 tabs, 125 pages,
649 slots, the game's count 648, its most 1,734). The line came twice, a minute apart: the press's read, then the page
the log drew as its search closed (its slots read again, sent a minute on, the same line said). Now said only for a
press's read (outstation 535a3cc's change, cut as outside-plugin b562a88: gradle test 146, hub_check, start_check). The
personal bests: none reached the relay (outside.wiki/sburb's /game has no `pbs`); asked whether Update my page was
pressed with Chat Commands on.
Then: the bests showed after Update my page. Jace: "is it possible to have send my collection log enabled by default
like the rest of the options so whenever someone opens their collection log they just see the button there": on to
begin with (outstation's OutsideConfig, the README, protocol.md), cut as outside-plugin 8f812ad (gradle test 146,
hub_check, start_check). It had been off only as the plan's choice for a new kind of data (the bank's and the model's
are off), not a rule of the Hub's; nothing goes until Outside's pressed but the chat's new slots, as the count already
sends their names. The build for the Hub: 8f812ad; since the memory fix's rework (below), 2efd224.

**Update 7's last checks, in the local world (11/24/2026; Claude, at Jace's word above).** outside-plugin 2efd224 itself
in the local world's RuneLite 1.13.7 with `-ea`, offline, the plugin set up by `stagecheck.py prepare`:
- 5, a fight off flat ground: `stagecheck.py run cox:1 vorkath:a`. The raid: PASS ("completed"). Vorkath: one
  recording, "killed" (the check's "expected 2" is update 8's trips). Both moments made (the raid's 1,058 KB in 619 ms,
  Vorkath's 1,381 KB in 446 ms). Measured from the files (ghillie scratch `feet.py`: each player's and NPC's lowest
  dots against the ground's dots under them): on Vorkath's island, whose ground spans about 860 units of height, Vorkath
  within 2-8 units of the ground at three frames and the player within 15; in the raid's room the player within 14; the
  same as 11/23's later local moments. The local world's moment of 11/23 06:41, before the fix, had models 200-440 units
  off the ground: what ur_neat saw.
- 6, the client log: nothing from wiki.outside failing, no assertion, no heap error (its only errors RuneLite's own
  requests failing offline).
- 1-4 (the side tab, the bests, the collection log): Jace's on 8f812ad (above); 2efd224 differs from it only in the
  memory budgets (`EncounterScene`), their test and hub_check, so those hold.
Araxxor (11/24/2026, Jace: "the araxxor boss arena has a floating floor", bigsneezi's two kills that day): his moments,
made by the Hub's build (update 6 with the memory fix, recorder 0.3.0, revision 243), have a second floor 240 units
under the arena's in most tiles, the models standing on the real one: the Scene heights update 7's world-view heights
replace. Reproduced in the local world (a new stage, `::stage araxxor`: region 14489 as an instance, his tile): f39ae7f
the same second floor; 2efd224 one floor, every tile at the arena's height. Moments already made keep it until they're
kept again; new ones are right once update 7 is out.
The Leviathan (11/25/2026, Jace: "happening at leviathan too", fastlars's moment): the Hub's build drew the same second
floor there (about -248 under the real -160), gone in update 7 (12deb7a, `::stage leviathan` in the local world). Not
fixed by it: the raised floor round the player had no ground in any moment the plugin made. Found (Jace: "do what you
think is best"; the local world's new `world.py do tiles`): those tiles are bridges, the level above moved down with an
invisible floor of its own and the floor seen there the lower tile under it, which the plugin never drew; and a tile's
heights are its render level's, not its place in the tile array's (RuneLite's GPU plugin, SceneUploader.uploadZoneTile,
read from the 1.13.7 jar). Fixed for update 8 (outstation's EncounterScene and the captured model's ground,
OutsidePlugin.groundJson): each floor at its render level's heights, a bridge's lower floor drawn too. In the local
world the Leviathan's moment now has the rock whole (about -110 round the player, -160 beyond), tile for tile as the
browser's build of the same fight. The player stands about 100 above that rock in both, as the GPU plugin's own heights
put them (the player at the bridge's level, the rock at the lower tile's).

Sent 11/24/2026 (Jace: "send update 7"): the fork's `outside-update-7` (jhmcubed/plugin-hub dcc3236, from the Hub's
master d244b66, the memory fix's merge) names 2efd2241b8953f3f4767ef7ad11207ff6e385134 (on outside-plugin's main); it
built and passed its 146 tests against RuneLite 1.13.8 (revision 243, out that day), every game id it uses unchanged
from 1.13.7. Jace opened it the same day: runelite/plugin-hub#21280 (labels plugin change, size-l), watched every two hours.
The README's pictures with it (11/25/2026, Jace: "can you instead add the pictures to update 7? i want them to be on the
pluginhub asap"): outside-plugin ac0bf97131197730d617d3c10fcd269a990c424b, 2efd224 with update 8's README (the badges,
the pitch, the pictures and GIFs, linked by commit) and its two lines on Send my collection log put right (on to begin
with since 8f812ad; outstation 7193ff4); the code unchanged. hub_check, gradle test 146 and start_check on ac0bf97
itself passed; no game test (nothing the game runs changed). The fork's `outside-update-7` names it (652659f), so
#21280 carries it. Merged into outside-plugin's working branch: update 8's build ee48909 (9d7ddda with the same README;
hub_cut --check matches). Then the listing too (Jace: "yes add the listing to update 7 too"): 15c07cb7243a5a1be26a36ddb0f19a433caf8df2,
ac0bf97 with update 8's description and tags less "trips" (hub_check, gradle test 146, start_check on it passed); the
fork's 4cb53b7 names it. Merged into the working branch with update 8's own listing kept: update 8's build ee601c0
(hub_cut --check matches). Then the README's Never sent line (11/25/2026, a friend of Jace's: "it says never sent but,
bank and deathbank sharing starts enabled"): it also said chat, the exact location and world, and hitpoints and prayer
were never sent, where an encounter on the page keeps the player's own public chat, the game's messages, every tile and
the world, and each update sends the skills' boosted levels; rewritten (outstation c093ee2) to say what's true: never
the screen, private, friends or clan chat (never recorded), or other players' names; the chat otherwise read only for the
game's own messages; the tile and world only in an encounter; the bank and deathbank while their switches are on, as
they are to begin with. 8ae70c9276519af6c1e3abc48ceebd1889df9be4: 15c07cb with that line (hub_check and start_check on
it passed); the fork's 9fe2230 names it (Jace: "go, push it to the PR"). Update 8's build 1c6d7bb (hub_cut --check
matches). Then the whole README checked against the code (Jace: "check the rest of the readme for anything else
misleading"; outstation's README.hub.md): four more put right: the edit link's 12 hours (it said 2 in one place), the
theme's ten SoundCloud links and the visitors' own controls (it said they had none), Players around you (it said "on
your computer only"; an encounter on the page carries them unnamed), Ground under my model on to begin with. The rest
held: the 60 an hour, the 12 kept for good, 10 goals, once a minute, a click's mark, the account hash kept only as a
hash, Dink's Wilderness and other players dropped. 12deb7a6995ec895837562cc498527402a83dad3: 8ae70c9 with them
(hub_check and start_check passed); the fork's b36f03e names it (Jace: "go, push it to the PR"); the same README on outside-plugin's main, the repository's front page, 11/27/2026 (3affa9c; Jace: "update the outside plugin github repo with the new readme"); update 8's build 49e0298 (hub_cut
--check matches).

**Merged 11/28/2026** (runelite/plugin-hub#21280, 10:48 UTC; the fork's `outside-update-7` at 75473b4, naming
outside-plugin a8d3c153a838924b6d96cb7d38db96bcdabc8f31: 12deb7a with the 50 fps GIFs (a25c70d) and Yama's fix ("A fix:
Yama's fire wave", below)). The Hub's page now has the README's pictures, the 50 fps GIFs and the new listing. Moments made
before it keep Araxxor's and the Leviathan's second floor until they're kept again. Next: update 8 (outside-plugin 25fab08).

### A fix: the moment's memory (11/23/2026; on update 6 as the Hub has it, before update 7)

Jace: "figure out why only one of salutecflagg's doom encounters has a thumbnail", then "yes build the fix".
SaluteCFlagg's ten Doom of Mokhaiotl delves on the relay: two with moments, eight with `moment_missing` "it couldn't
be made: Java heap space" (twice "failed reallocation of scalar replaced objects"). The plugin's moment thread ran the
client's Java out of memory: the stretch's frames (up to 96 MB kept), every frame's corners copied again into floats
(twice as big), then every moving model's track made whole at 25 frames a second before `fit` made the file smaller; a
delve's dozens of models over 34 ticks came to hundreds of MB, and the game keeps its own share of the client's memory.
An `OutOfMemoryError` on the plugin's thread can starve the client's own thread too, so this is a fix, on its own.

What changed (`EncounterMoment.java`, `EncounterScene.java`, `EncounterShelf.java`'s log line):
- `Pose` reads a frame's corners where the frame keeps them (whole units in shorts) instead of a float copy: the same
  numbers, so the same dots.
- Before the tracks are made, `Builder.dotsAbout` works out each run's dots without drawing any chances, and the build
  holds its tracks to `trackBudget()`: a third of what the client's Java has free (its most less what's in use, garbage
  and all), 256 MB at most, 16 MB at least. Over it, the frames are taken further apart (`Spaced`, 2, 4, 8 times: fit's
  own "thin" taken first), then each model's dots fewer in proportion (`Builder.trackMost`: fit's "sparse"). A moment
  that fits in what's free is built as before.
- The frame buffer's cap is `bufferMost()`: 96 MB, or an eighth of the client's most if that's less.
- Memory read through `java.lang.management` (`hub_check.py` keeps `Runtime` for starting programs).
- The log's moment line says what the tracks would have held, what they held, how far apart the frames were and the
  dots a model.

Checked: `EncounterMemoryTest` (a scene of 60 large moving models over a whole stretch built within a 32 MB budget, its
frames taken further apart and its models sparser, a moment all the same; a light scene built at 2 cycles a frame as
ever; the budget and the buffer's cap inside their bounds); gradle test (202); hub_check. A delve-sized scene built in a
768 MB Java (ghillie's claude/outstation.md, "The moment's memory"): before, "Java heap space" with 20 models and a
12 MB buffer, or 30 and 300 MB held elsewhere; after, made each time (1-4 s). With room to spare a moment's the same as
the old build's (still dots, colours, frames and tracks; only `made` differs) when built the same way: the order of
models arriving on the same frame follows Java's identity hashes (an IdentityHashMap, as before), so two builds of one
scene can order them, and their random dots, differently; that was so before this fix too.

Cut into outside-plugin on `claude/exciting-lovelace-q14wvd`: 8b6d50c, the Hub's own 6bed558 (update 6 as merged,
runelite/plugin-hub's `plugins/outside` read 11/23/2026; the Mole's fix 50837e2, the boss audit and "only a fight with a
result goes to the page by itself" are in it) with only this fix on top, without update 7. (It was first cut on
50837e2, from this file's note that the fork stayed at daf45c6 until the Mole's fix was tried: that was out of date,
the Hub had 6bed558.) Checked on 8b6d50c: gradle test (134), hub_check, start_check. Before the fork: Jace's test in the
game (below), then commit= on the fork.

**Jace's test** (`Try the plugin.bat 8b6d50c`: `py run.py client` in outside-plugin at the fix's commit, `-ea`):
1. A Doom of Mokhaiotl delve (or any long fight with lots going on: a raid room, Zulrah) with Record my encounters on.
   When it ends, the side tab's row for it shows a moment (no "couldn't be made"), and the client log has
   `outside: ...'s moment: N KB, built in ... ms; ... the tracks about X KB, built at Y KB (frames Zx apart, D dots a
   model at most)`, and no `OutOfMemoryError` or "Java heap space" anywhere.
2. The client stays smooth while the moment's built (a second or a few after the fight ends): no freeze, no stutter
   worse than before.

Jace's test of 8b6d50c (11/23/2026, `-ea`, his client log): the Giant Mole in the open lair, recorded from his first
hit to the kill, its moment made: `1484 KB, built in 410 ms; the client thread's share 168 ms over 1036 frames (162 us a
frame) ... the tracks about 12841 KB, built at 12841 KB (frames 1x apart, 6000 dots a model at most)`, nothing thinned;
the day before's Mole moments on 6bed558 took 254-359 ms at 153-182 us a frame, so no slower. Nothing from wiki.outside
failing, no assertion, no heap error. The fork's `outside-memory-fix` (from the Hub's master, `plugins/outside` the
only change): commit=8b6d50ca497f98a61fe5cc2cadcdfc7233d0a1fb, jhmcubed/plugin-hub ffa8784. Jace opened it 11/23/2026: runelite/plugin-hub#21195, "Update Outside: fix out-of-memory when making a long fight's thumbnail" (plugin change, size-m).

**The reviewer's answer and the rework (11/23/2026).** rsbfox on #21195: "Sorry all of java.lang.management is a
Forbidden language feature just not listed yet. You will need to do this is another way." The fix had read the client's
heap through it (`heapMost`, `trackBudget`), as Runtime is forbidden too; there's no allowed way to ask how much memory
is free. Reworked (outstation 221b655): fixed budgets, the tracks 32 MB and the frame buffer 64 MB (from 96), no memory
read at all; `hub_check.py` now forbids java.lang.management (it finds the old code at both places). Measured with the
same delve-sized scene in a 768 MB Java (scratchpad OomRun): with 300 MB held elsewhere (the game's share), 20, 30 and 60
large models each made (1.1-1.3 MB moments, the frames 8x apart and the dots fewer); a 64 MB track budget ran out at 30
models, as the file's raw copy is about as big again while it's written. At 350 MB held the frames alone filled what
was left (a 1 MB budget ran out too): past what any budget mends, and the free-memory version couldn't have either. An
ordinary fight's tracks are far under 32 MB (his Mole kill 12.8 MB), so they're made as before.
- The fix alone, on what the Hub has: outside-plugin f39ae7f0a798f8a616f6a9e464bfdbe1462442f8 (8b6d50c with the rework, nothing of update 7): gradle
  test 134, hub_check, start_check. **Jace's test before the fork** (`Try the plugin.bat f39ae7f`, `-ea`): any fight
  with Record my encounters on; its moment made (no "couldn't be made"), the log's moment line saying `built at` and
  no java.lang.management anywhere; nothing from wiki.outside failing. Then the fork's `outside-memory-fix` names
  f39ae7f0a798f8a616f6a9e464bfdbe1462442f8 and #21195 is answered.
- **Jace's test of f39ae7f passed** (11/23/2026, `-ea`, his client log; the build told apart from update 8's by its listeners,
  none of the collection log's): the Giant Mole, its moment made (1,715 KB in 436 ms; the tracks 15 MB, under the 32 MB
  budget, nothing thinned); nothing from wiki.outside failing, no assertion, no heap error. The fork's
  `outside-memory-fix` names f39ae7f0a798f8a616f6a9e464bfdbe1462442f8 (jhmcubed/plugin-hub 41b03da), so #21195 has it.
  (His first try ran update 8: Try the plugin.bat, double-clicked, took the newest branch; it asks which since.)
  Jace replied on #21195 the same day (fixed budgets, no heap read); waiting on rsbfox's next look.
  rsbfox: "Thanks. It has been added to the rejected page now." (java.lang.management on the wiki's list.) How the Hub
  reviews (read off both pull requests 11/23/2026): update 6 (#21147, size-xl) had no human review at all, its checks
  passed and runelite-github-app[bot] merged it itself within the hour; #21195 got a reviewer's comment and the
  "waiting for author" label, and once flagged a person has to clear it, so it waits on a volunteer's time.
- **Merged 11/24/2026, 19:08 UTC.** Nothing moved for 31 hours (45 other updates merged meanwhile, many opened after
  it); Jace asked on it whether anything else was needed, as it fixes an out-of-memory error making clients unstable
  on long fights (SaluteCFlagg's had been since update 6), and it merged soon after. The Hub has f39ae7f: update 6
  with the fix. Update 7 (2efd224, which carries it) is next.
- Update 7 with it: outside-plugin 2efd2241b8953f3f4767ef7ad11207ff6e385134 (8f812ad and f39ae7f merged): gradle test 146, hub_check, start_check.
- Update 8 with it: outside-plugin c5ac0ad (with the README's replay GIF at Jace's angle): gradle test 151, hub_check,
  start_check, hub_cut --check matches. Then 9d7ddda (11/24/2026): c5ac0ad with Doom's burrow fix (outstation 079da5a:
  the burrow's offer read from DOM_LOOTPILE_DURING, 935, the pile between levels, its picture 8 cycles in and again a
  second on if still open; SaluteCFlagg's delve had shown no window between levels): gradle test 151, hub_check, hub_cut
  --check matches; start_check with update 8's other checks.
3. Put it on your page: its tile turns as a moment on your profile.
4. A short fight (a GWD boss, Vorkath): its moment as before (frames 1x apart, 6000 dots a model at most in the log).

### Update 6 to the Hub (11/22/2026)

Jace's test of e6da89f: it starts and its tabs work; the key kept and copied; more than one goal, the model's choice and
"No 3D model"; goals reordered by dragging ("goal re-ordering works"); encounters kept for good, featured and taken
down (a raid with a death in this exact build not tried: his call to send it as it is); Edit my page. The delve's
levels are SaluteCFlagg's to try once it's out (the page counts every level now). The fork's branch
`outside-update-6` (jhmcubed/plugin-hub 320de11, from the Hub's master): `plugins/outside` commit= daf45c63ca48 (e6da89f with the description and tags naming the encounters, and itemdef lines carrying GE and HA prices for the viewer's ground item names), the
warning as the reviewer last wrote it; Jace opens the pull request. His client logs from the test (11/21 and 11/22, `-ea`):
nothing failing in wiki.outside and no client-thread assertion; the only uncaught exceptions are the loot tracker's, the
agility plugin's and Dude Where's My Stuff's. After it merges: the page's `ON_THE_HUB.goals` on
and the revision log's entry for the plugin.

The Mole (11/22/2026, Jace's test of daf45c6): in the lair, which isn't an instance, a recording began on entering, and
his first kill (someone else hit first: no kill credit, no count line) never ended it; the second, with credit, did. Fixed
in outside-plugin 50837e2 (outstation 61b0078): in a boss area that isn't an instance a recording starts with the fight
(a hit either way, or the attack on its boss), the boss fought dying ends it with or without the count line, and 90 s
with no hits ends a fight given up. Its checks pass; the fork stays at daf45c6 until he's tried 50837e2 in the game. (11/23/2026: it went to the Hub after all: `plugins/outside` is at 6bed558, which holds it.)

The boss audit (outstation ab804a7, outside-plugin c89762c) and then the upload rule (11/22/2026, Jace: "upload by
itself only when the fight had a result"; leaving "when the boss is alive" is "a failure"): `Encounters.sendsByItself`,
outstation cb3b172, outside-plugin 8b4e3f7. A kill (with or without credit), a completion, a chest, a death, a failed run,
leaving once fought, and anything from Record now go by themselves; the open area's quiet, an instance left before any
fight, watched NPCs gone, the three-hour limit, logging out or hopping, the client closed and the plugin turned off stay
on the computer for Put on my page. Checks on 8b4e3f7: gradle test (both), hub_check passed, start_check passed; the local
world's twelve stages pass (ghillie's tools/local-world/stagecheck.py, the Mole's instance and Vorkath left before and
after a fight new), and with uploads on the plugin queued exactly the kill and the fought-then-left one. The fork stays at
daf45c6 until Jace has tried 8b4e3f7 in the game with `-ea`.

Jace's test of 8b4e3f7 (11/22/2026, `-ea`, his client logs): the public lair's quiet fight stayed on his computer, its kill
went up, the Mole's instance started on entering, an instance entered and left with no fight stayed, its kill went up
(the relay's list: exactly the two kills). Nothing failing in wiki.outside, no assertion; the only uncaught exceptions
the loot tracker's and Dude Where's My Stuff's. Then the Hub README's theme song made SoundCloud only (it still said
YouTube, SoundCloud or Spotify; they went 11/21): outside-plugin 6bed558, its only difference from 8b4e3f7 the README;
hub_cut --check, hub_check, gradle test and start_check passed on it. The fork's `outside-update-6`: commit=
6bed5584623c (jhmcubed/plugin-hub 5332153). Jace opened it 11/22/2026: runelite/plugin-hub#21147, "Update Outside: encounters, more than one goal, Edit my page". **Merged 11/22/2026**, within the hour, size-xl and all. The page's `ON_THE_HUB.goals` on and the revision log's entry 37 (outside-wiki#164). After it merges: the page's `ON_THE_HUB.goals` on, the revision log's plugin entry, the update 6 image for Discord.

## The scene's frames taken as far apart as needed (built 12/06/2026, hub part `spacing`, in update 11)

Jace (12/06/2026): "make everything in the ecosystem as efficient and optimal as possible". His client log of a Nex
trip (12/06, kills 258 to 269): each kill's scene took a frame every 2 cycles for the whole fight, about 1 ms of the
client's thread each (about 3 s over a 2-minute kill), held a 64 MB buffer, and its moment was built from one frame in 8
(or 4) of them, for the tracks' budget. Now `EncounterScene.SPACED` remembers, for this run of the client, how far apart
each kind of fight's (its recording's name) last moment was built, and the next one's frames are taken that far apart
from its start, its build beginning there: about an eighth of the client's time and of the buffer at Nex. The first of
each kind is taken as ever; a build with room to spare (its tracks under a quarter of the budget) halves the spacing for
the next. Out of the cut, `this.spaced = 1` (`// hub:else spacing`), so update 10's and 11's cuts don't change.
`EncounterMemoryTest.aFightsFramesAreTakenAsFarApartAsItsLastMomentNeeded`. Checks: `gradle test` 283 (whole) and 227
(the cut), `hub_check.py` passed on the cut. Still to do before it goes: `start_check.py` on the exact cut with
`spacing` in SUBMITTED, the local world's Nex stage (two kills in a row: the second's log line says "frames 8x apart"
with a far smaller client thread share), and Jace's OK. Jace (12/06/2026): "shouldnt the plugins lighter capture be part of
update 11?": it is, `spacing` in SUBMITTED.

## The side tab's Discord and GitHub buttons (built 12/07/2026, hub part `links`, in update 11 since 12/08/2026)

Jace (12/07/2026): "we should add a discord button to the plugin and maybe a github button too like the runeprofile
plugin has". Beside the side tab's title, as RuneProfile's `HeaderPanel` has its own: the Outside Discord
(https://discord.gg/GCYzWYwawz, its never-expiring invite) and jhmcubed/outside-plugin, each a 16 px logo (Simple
Icons' marks, white, in `src/main/resources/wiki/outside/`), dimmed till pointed at, with a tooltip; opened with
`LinkBrowser.browse` through the panel's `openLink` hook. README.hub.md says so under The side tab, and Questions and
problems names the Discord. Left out of `SUBMITTED`, so update 11's cut is unchanged (`hub_cut.py --check` against
the cut before it: matches).

- Checked: `gradle test` (whole); `hub_check.py` passed on the whole plugin and on a cut with `links` in, which
  `gradle build` built and tested. The header drawn under RuneLite's look in a throwaway test: the title left, the two
  logos right, the one pointed at lit.
- Still to do before it goes: put `links` in `SUBMITTED` for the update Jace picks, then `start_check.py` on that
  exact cut, and a look in the game (both buttons open the browser).
- The Discord's own rules keep it plugin-only: the plugin now points players there, so nothing in it should point them
  at the trail camera's .exe (the reviewer on runelite/plugin-hub#20811).

Update 11's warning= (12/08/2026): `rename` sends the account hash again when the name changes. Checked 12/14/2026: the
Hub's file has carried its reviewer's short warning ("This plugin submits your IP address, and may submit various account
information, to a 3rd-party server not controlled or verified by Runelite developers. Your Outside page shows them
publicly.") since update 1 (11/17/2026), which covers it, so update 11 changes only `commit=` (the long warning under "The
file" above is the first submission's).

## A fix: the friends' link carries the relay's code (12/07/2026, outstation#143, not behind a hub part)

A player on Discord: a friends-only page opened with the plugin's friends' link showed the public view. Copy the
friends' link built the link from the watch code kept with the RuneLite profile, never the relay's, so a code set
elsewhere (another RuneLite, a page made again) left the link refused (403). `readAccess` and `copyFriendsLink` now
read `GET /code/<channel>?key=` and keep its code; if the relay can't say, as before. Its site half: outside.wiki
takes `?code=` without `?channel=` (ghillie #197, revision 126, live). Not behind a part, so it's in update 11's cut
unless Jace wants it sent on its own first (a fix goes on its own); either way `start_check.py` and the local-world test
on that cut before it's sent.

## Update 11 also: the buttons, the friends' link fix, and a page moved to a new name (12/08/2026)

Jace (12/08/2026): "add the discord and github buttons too" (`links` in SUBMITTED); the friends' link fix (outstation#143,
not behind a part) rides in update 11's new cut rather than going alone; and "put it into update 11" for name changes:

- **A page moved to a new name** (hub part `rename`, in SUBMITTED): once a session, when the key kept with the account
  (the RuneLite profile's, never a pasted one) is for another name than the game shows, the plugin asks the relay's
  `POST /move/<old>?key=` with the new name and the account hash (docs/protocol.md "A page moved to a new name"), and
  keeps the code that comes back. The relay moves it only for the account the page was made with, and only onto a free
  name; refused, the side tab says as before that the key is another page's. README.hub.md says so (A new name; what's
  sent, When your name changes). The relay's half: outstation#146. dru's two pages were merged by the keeper's
  `/admin/move`.
- Checked 12/08/2026 on the new cut (with `links`, `rename` and #143): `gradle build` (tests), `hub_check.py` and
  `start_check.py` passed. The local world: the stage set 16 of 16 (mole a–d, vorkath a–e, cox, inferno, colosseum,
  corp, kbd, Nex trip a–b); with the whole plugin against a local relay, a character whose account kept a page under
  another name logged in and its page moved (`POST /move` 200, the side tab and the chat naming the new page, the old
  name's one read `{moved}`); both side tab buttons drawn beside the title. Still to do: Jace's try in the real game
  (`update-11/in-game-test.md`, plus: both buttons open the browser) and his OK to send.

## Update 11 cut (12/14/2026): outside-plugin 25a33a7

Jace, 12/14/2026, after update 10 merged: "rebuild #11 but don't make a PR for it to the hub fork". Cut from outstation
104d5c8 (the plugin unchanged since 6cf53ad, so the same tree as 12/08's checked cut) as outside-plugin
**25a33a7899313cc281636ed2e6bebfd1399f6d8b** (outside-plugin#45, merged into main as 8639607). Over the Dec 6 cut
(cec833d) it adds `links`, `rename` and #143. `hub_cut.py --check` matches; `hub_check.py` passes on the checkout; this
repository's plugin job on 104d5c8 ran `gradle test`, `hub_check.py` and `start_check.py` on the same cut, all passing.
The stage set ran 16 of 16 on 12/08's cut. Still to do: Jace's try in the real game (project files
`update-11/in-game-test.md`, plus both side tab buttons open the browser), the announcement image (step 5), his OK, then
only `commit=` on the fork. Its page half is ghillie's `claude/project-thread-1v3m8g` (from before ghillie's history was
rewritten; to be re-applied by hand, its webhooks part now overlapping ghillie#211).

## A fix before update 11 goes (12/15/2026): the side tab's pictures in `run.py client`

Jace's try of 25a33a7 (`Try the plugin.bat`): Outside wouldn't start, `IllegalArgumentException: discord.png` from
`OutsidePanel.linkButton`. `run.py` compiles with javac into `build/javac` and never copied `src/main/resources`, which
update 11's `links` brought in (the plugin's first resources), so the pictures weren't on its classpath. The Hub's build
(Gradle) and `start_check.py` (Gradle too) carry them, so the Hub's build itself was sound. Now `run.py` copies the
resources beside the classes, and `linkButton` leaves a picture it can't read as its word ("discord", "github") instead
of stopping the plugin.

Cut again from outstation ae02658 (#152) as outside-plugin **77cd91cd9652bc6d63682d97264c6f87510569ca**
(outside-plugin#46, merged into main as 76ec690): `hub_cut.py --check` matches, `hub_check.py` passes, and this
repository's plugin job on ae02658 (`gradle test`, `hub_check.py`, `start_check.py` on the cut) passed. 77cd91c is now
the commit Jace tries and, once he's said to send it, the `commit=` the Hub would get. The real-game list's #5 (a big
drop, the setting at 1, a kill outside a boss's area) and #7 (Record now on the God Wars Dungeon's surface, then down
the rope) were reworked so he can do them from Nex. Found doing #7: the dungeon's main hall is the four generals' areas
in Discord's map, so a Record now there, or one pressed on the surface before a Nex trip, takes a general's name, never
Nex's.

## A new log slot told by the game's pop-up (12/16/2026, hub part `popup`, in update 11)

Jace, on Oran Berries' Iasor seed (Hespori's first kill, 12/16/2026 02:39 UTC): "can you help me figure out why a glimpse
for Oran Berry's new collection log was not recorded as a glimpse". The relay had it as a field report of the count
alone (`clog`, 116, no name), and the Hespori fight had no `slots`: the plugin never saw the game's chat line ("New item
added to your collection log: …"). Every use of a new slot (a glimpse, a fight's slots, the next update's names, the
goal item, the log's own read, the field reports) read only that line, and the game sends it only with its setting
"Collection log - New addition notification" on chat; with the pop-up alone, nothing.

The fix (`SlotPopup`, its test `SlotPopupTest`): the pop-up read as Dink's CollectionNotifier reads it (`ScriptID`
NOTIFICATION_START, then NOTIFICATION_DELAY with `VarClientID` NOTIFICATION_TITLE "Collection log" and NOTIFICATION_MAIN
"New item: …"), held two ticks, and taken as the chat line's own words wherever that line goes, unless the chat named the
same item within five ticks (both on: once, the chat line's way). In a fight it goes in the recording as a `chat` line
marked `"popup": true`, so the fight's slots name it. In update 11 (Jace, 12/16/2026: "Add to update 11"; `popup` in SUBMITTED), so update 11
is cut again. Before it goes: the local world's test of a pop-up slot (the setting on pop-up only) outside a fight and in
one, and update 11's in-game list's item for it.

Cut again from outstation b5d3af4 (#155) as outside-plugin **70234760a721230082e3538ae5edc064cbf4d5fa** (outside-plugin#47, merged into main as 6cebdb9):
`hub_cut.py --check` matches, `hub_check.py` passes, and this repository's plugin job on #155's last commit (465e6ff:
`gradle test`, `hub_check.py`, `start_check.py` on the cut) passed. The first try at it failed to compile the cut:
`VarClientID` was imported only inside a part the cut drops, so it's named in full now. 7023476 replaces 77cd91c as the
commit Jace tries (update 11's in-game list, item 11 is the pop-up) and, once he's said to send it, the `commit=` the
Hub would get. Update 11 has since been cut again, for the Agility laps (2529d98) and for outside-plugin#44 (34e6527), and for the other
account's recordings (89c89a6, the commit to try now; all below). The local world's pop-up test passed on 34e6527 (12/23/2026).

## Agility laps in update 11 (12/16/2026)

Jace, 12/16/2026, of the coordinator's three lap changes: "Add them to update 11". The game's lap line ("Your Prison of
Ræun lap count is: 100.") matched the kill count pattern, so a Hub player's laps went into `counts.kills` as "Prison of
Ræun lap" and the relay told one more every lap. `Counts` (in the Hub's version) now keeps laps and the Agility Arena's
tickets apart, in `counts.laps`, only at a multiple of 100, and drops a lap kept as a kill before; `Reports` (not in the
Hub's version) names a lap "lap count" and sends one only at those numbers; the year leaves laps out. The relay
(live from main) reads `counts.laps` and tells an older plugin's laps only at a multiple of 100. The page already shows
a lap as skilling (ghillie #215, outside-wiki #285).

## Drops deep into long raids (outside-plugin#44, 12/22/2026): two changes, in update 11

A player with several accounts on one PC: only the client running Outside was dropped, 40 to 50 minutes and more into
raids, and had to log in again. A commenter suspected the recording's split at 5,000 ticks (`split()`, `startingState()`,
the packing). **The recording of one dropped raid says it isn't the split** (Chambers of Xeric, 10,292 ticks): the ticks
at 5,000 and 10,000 came on time (587 to 635 ms), the drop was 292 ticks (about 3 minutes) after the second split, and
the longest late ticks (about 1.1 s) were map loads, thousands of ticks earlier for the most part. At the drop the client
ran at full speed (50 cycles a second, his clicks recorded) while no game tick came for 752 cycles, 15 s, then the login
screen: the server's side of the connection went silent. Three other long raids of theirs crossed the split and
finished. Nothing found in the plugin explains the silence (it sends the game nothing but the collection log's Search,
on a press; no hourly update or fight upload fell near it). **The cause is still unknown and this isn't a fix for it.**

What changed:
- `Encounters.lostLine`: a login screen (or a lost connection) 10 s or more after the last game tick is said in
  `client.log` at info, with the recording's part and tick, the longest it held the client's thread, and what was being
  packed. The next report has it.
- `EncounterShelf`: two RuneLites on one recordings folder no longer lose each other's entries in `index.json` (the same
  issue's second finding, reproduced): each job reads what the other wrote, a save merges by recording and field, under a
  lock (`index.json.lock`). `EncounterQueueTest.twoClientsOneIndex`.

**In update 11** (ghillie, 12/23/2026: "yes into update 11"). Cut again from outstation 06ec95e (#163) as outside-plugin
**34e6527de88181260eca35d55b0fa649f92a6ac3**, which replaces 2529d98 as the commit to try and, once he's said to send
it, the `commit=` the Hub would get. On that commit: `hub_cut.py --check` matches, `gradle test` (236 tests),
`hub_check.py` and `start_check.py` pass. In the local world with `-ea`: the stage set 16 of 16; the server frozen
mid-raid gave the reporter's 15 s of silence and the new log line; another writer's marks in `index.json` survived the
client's saves; a pop-up slot outside a fight (a glimpse) and in one (named in the recording), the notification script's
events played by the helper (`do varcstr`, then scripts 3346 and 3347), since the pop-up's own window doesn't open there.
Nothing of `wiki.outside` failed. Still his: the real-game try (project files `update-11/in-game-test.md`) and the OK.

## Whose recording a card is (12/25/2026, in update 11)

ghillie, in his try of 34e6527 with two accounts open: "it looks like the recordings are being shown for both accounts on
both accounts". The list is one folder's, so every account played on the computer is in it, on purpose; but the other
account's card said "on your page", and its Open built an address on the wrong page (in update 10 too). Now
(`OutsidePanel.ofMe`): "on sburb's page ✓", "going up to sburb's page…" or "recorded on sburb: log in there to put it up"
(no button); Open goes to that account's page, and is off for one kept to that account alone; ✕'s question names the
page. A page moved to a new name takes its fights' entries with it (`EncounterShelf.reconcile`), so they stay the
player's own. `EncounterQueueTest.whoseRecordingItIs`, `aMovedPagesFightsFollowIt`. ghillie, on the decision card: "Put
it in update 11".

Cut again from outstation 00d2840 (#167) as outside-plugin **89c89a696068d4dcaad065adcc73db1336bcdc22** (#50), which
replaces 34e6527 as the commit to try and, once he's said to send it, the `commit=` the Hub would get. On it:
`hub_cut.py --check` matches, `gradle test` (238 tests), `hub_check.py` and `start_check.py` pass; the local world's
stage set passes whole with `-ea` and nothing of `wiki.outside` in the log. ghillie's try, 12/25/2026: two RuneLites
(both recordings kept after restarting both; on 34e6527), an alt linked and shown, and on 89c89a6 the names on the cards,
Open, and the Discord and GitHub buttons. The rest passed the same day (below).

## Update 11 sent (12/25/2026): runelite/plugin-hub#23142

ghillie tried 89c89a6 in the game on 12/25/2026 (two RuneLites at once with a recording from each account, an alt linked
and shown, the names on the cards, Open, the Discord and GitHub buttons, Nex kills going up by themselves, two webhooks),
nothing of `wiki.outside`'s in the client log, and chose "Yes, send 89c89a6". The fork's branch `outside-update-11` (64a3246)
changes only `commit=`; ghillie opened **runelite/plugin-hub#23142** the same day. The Hub's build passed (12/25), labels
"plugin change" and "size-l". Waiting on the Hub's review. When it merges: outside.wiki's page half goes live (ghillie and
outside-wiki, held as draft pull requests until then), the guide's `HUB` goes to 11, and its announcement image is posted.

## The README's pictures and text again (12/25/2026, after update 11 was sent)

ghillie: "update our screenshots for the hub page and our github page if any are outdated like my profile page view", "and any
stale text on either page". On outside-plugin's main, not in 89c89a6: the Hub's page shows the README of the commit it
builds, pictures linked by commit, so it has them only when a later `commit=` does.

**Added to update 11 the same day** (ghillie chose "Add them to update 11 now"): runelite/plugin-hub#23142 then got (until the smaller build, below) outside-plugin
**510ad29c9673845517316eea5afd154c05ecc8d6** (the fork's `outside-update-11`, d58f283). Between 89c89a6 and it only README.md
and assets/ differ, so ghillie's try in the game stands. On 510ad29 itself: `gradle test` (238), `hub_check.py`, `start_check.py`
and `hub_cut.py --check` passed.

- **Pictures** (outside-plugin 17e3acd): page.png (sburb's page at 1220 wide, the model's `start` set to 3.55 and `turn` to 0
  for the shot, the angle the old one had), replay.png (tick 7767, where the crossbows now show), encounter-page.png (tick
  7440), entities-slain.png (Nex opened), side-tab.png (89c89a6's panel painted by a throwaway JUnit test, its rows his own
  index.json). The two animations still look as the page does and stay.
- **Text:** an alt's page can be linked; seven settings headings, with what starts off; Music tracks, personal bests and
  **Group boss contribution** under On your page, the last also under what each update sends (it had been missing since
  update 9); study this fight and play from here.

## The Hub's size limit (12/25/2026): the same plugin in fewer tokens

RuneLite's bot on #23142 (update 11, 89c89a6): "Plugins larger than 200k tokens are not eligible for automatic review,
this plugin has 214k tokens." Comments, resources, tests and the README aren't counted. A maintainer said there's no room
in 2026 for reviewing over-limit plugins by hand (runelite/plugin-hub#18857), and the reviewer's advice on another
(#20666) was to reduce "without minifying or obfuscating". So, nothing a player sees changed:

- the areas and the bosses tables moved from Java to the resources (`areas.txt`, `bosses.txt`, read by `Table.java`),
  every row the same (about 11k);
- imports by package, except java.io, java.net, java.nio and java.security, kept one by one so a reviewer sees what's used;
- `OutsidePlugin.ask`: one place that asks the relay, for the 28 callbacks written out before; small helpers in the side
  tab (`wrap`, `said`, `tall`, `gap`);
- the one-webhook Discord box of update 10 gone, which the relay's `hooks` answer had made unreachable; a few methods
  only tests used; EncounterStrip reads JSON with Gson's JsonReader rather than a reader of its own;
- docs/ no longer in the cut.

`hub_cut.py` now prints the size (about 193k; the bot's way of counting isn't published, so it's scaled from its one
answer). Keep it under 195k: an update that adds code has about that much room. Lombok constructors were tried and left
out: `run.py` compiles with no annotation processor, and they'd save under 1k.

The cut: outside-plugin de27298 (on 510ad29, so the README's new pictures stay). Its `gradle test` (237), `hub_check.py`
and `start_check.py` pass, and so do the local world's 16 stages. Then the same cut, let talk to a local copy of the relay
with a stand-in for Discord: a page made, updated and proof asked for, two fights recorded and uploaded, one kept for good
and one hidden, a webhook added, ticked, shown whole, tested, posted to with the GIF and removed. EncounterStrip gives
the same bytes as 89c89a6 on 7 real recordings and 10 local ones. ghillie tried it in the game (12/25)
and said to move it: runelite/plugin-hub#23142 has it since 21:55 UTC (the fork's `outside-update-11`, c098fec).

Since 22:07 UTC #23142 is at outside-plugin **5ee8d57** (the fork's dc21fa4), at ghillie's ask: de27298's code exactly, with
`assets/entities-slain.png` retaken (the kill times' wide line, ghillie#231) and the README's link to it. On that commit
`gradle test` (237), `hub_check.py`, `start_check.py` and `hub_cut.py --check` pass.

To try in the game: the area on the page as you move between places, a boss's recording started and ended by itself,
the Discord box (a webhook added, ticked, tested, shown whole with the eye, removed), Refresh in the list, and
"copy" for the key and the friends' link.

## The seconds before a glimpse (12/23/2026, hub part `lead`, for the update after 11)

Jace, of drux's Carpenter's trousers: "the glimpse replay also starts with his collection log item already in his inventory,
rather than starting from a couple seconds before". A glimpse started at the game's own line, so what it's of had already
happened.

- `GlimpseLead`: while nothing records, glimpses are on and one may start, the last 4 ticks (about 2.4 seconds) are kept in
  memory: where everyone stood, the animations and graphics begun, the items landed, what was carried and worn, the skills.
  A glimpse writes them as its first ticks and says how many in its header's `lead`; its own few ticks after the line are as
  they were. Hitsplats, projectiles and sounds aren't kept.
- Nothing kept is written or sent unless a glimpse starts. It's emptied when a map loads, on logging out or hopping, and
  in the Wilderness, a PvP area or world; other players only with their switch on. No new switch.
- The scene moment (the dots and the Discord picture) still begins at the line.
- **Not in update 11**: the part isn't in `SUBMITTED`, and `hub_cut.py --check` still matches outside-plugin 89c89a6.
- The page needs nothing for it: a glimpse with no `lead` shows its first tick as it began (ghillie#222).

Checked (cloud, 12/23/2026): `gradle test` passes, `GlimpseLeadTest` with it; in the local world, the whole plugin with
`-ea`: a sword given and a log line two ticks later, walking: the file has the player's four ticks of walking, the sword
arriving at tick 2 and the line at tick 4, and the page plays it so.
**To try before it's sent**: a pet, a level (the old level in the first ticks), a drop (landing, not already lying there),
and a glimpse just after a teleport (a shorter `lead`, or none).
