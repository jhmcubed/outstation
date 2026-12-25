#!/usr/bin/env python3
"""The Plugin Hub's Outside, cut from the whole plugin (11/16/2026, Jace: "lean, as the table has it": the first
submission with what makes a page worth having, the rest brought in as updates, each small enough to read at once).

This folder (outstation's plugin/) stays the one plugin, everything in it. The Hub builds jhmcubed/outside-plugin, and
this script writes that repository's tree from here, leaving out the parts not submitted yet:

  - whole files, by PART_FILES below;
  - regions of a file between marker lines, the markers' own lines with them:
        Java, Gradle:   // hub:cut <part>[,<part>…]       …       // hub:end <part>
        Markdown:       <!-- hub:cut <part> -->          …       <!-- hub:end <part> -->
    a region goes when every part it names is out (code two parts share stays while either is in); regions nest (since
    11/16/2026: a line goes when any region round it goes, so the live part can hold the globe's and the year's);
  - `// hub:only` lines: kept only in the cut, their marker taken off (a line the lean plugin needs in place of a
    region, e.g. a default), and dropped from nothing else: in the whole plugin they're comments;
  - `// hub:else <part>[,<part>…] <code>` lines: a `// hub:only` line for while every part it names is out (its marker
    taken off), dropped once one is in (12/05/2026, update 11's big drops: the glimpses' list of kinds says "a big drop"
    only once drops is submitted, though glimpses is in already);
  - Markdown's words for the cut alone, hidden in an HTML comment in the whole plugin's own:
        <!-- hub:else <part>[,<part>…]
        …the cut's wording…
        -->
    kept (its comment taken off) while every part it names is out, dropped once one is in.

The Hub's README is its own (11/16/2026, the reviewer on runelite/plugin-hub#20811: "make the README end-user focused,
since it's published on the RuneLite website at the pinned commit. Remove anything about the plugin not yet being approved
or the submission process, and move any build instructions into a CONTRIBUTING.md"; and "don't link to or mention [the
exe] in the README"): README.hub.md becomes the cut's README.md and CONTRIBUTING.hub.md its CONTRIBUTING.md (HUB_FILES);
this folder's README.md, the whole plugin's developer notes, never goes. Both .hub.md files take the markers too. When an
update brings a part in, say what it does in README.hub.md, for players, and never name the outstation there.

The Hub's version is the snapshot (11/16/2026, the Hub's answer on runelite/plugin-hub#20811: "An 'Update my page'
action and an hourly sync should be okay, as should matching Discord activity"; ghillie's claude/outstation.md, "The
Hub's answer, and the snapshot version"): gear, stats, quests, diaries, combat achievements and the slayer task on
"Update my page" and hourly, and what they're doing as Discord shows it (Presence), posted; claiming, proving, who sees
it. The whole plugin (developer mode) keeps everything below as well.

The parts left out (SUBMITTED: those in the Hub's version now; add a part's name to it when its update is submitted):
  live    never, as things stand: the game socket, the kit and vitals every tick, the world, and every tie to the
          outstation ({"app"}, "while transmitting", Copy my station key): "Hub plugins can't interface with external
          programs outside of Hub review". Every part below but reports needs it.
  reports to ask the reviewers about once the snapshot is in: levels, kills, drops and log slots (Reports, Dink's route)
  globe   following, the world with it, the two-minutes-late activity, shooting stars, "In the Wilderness too"
  delve   the Doom of Mokhaiotl's board
  year    your year and its exact path
  model   the character's model, its motions, the live view, the boss fought, effects, the ground
  bank    the bank on the page
  deathbank the deathbank (the Item Retrieval Service's) on the page, as they last looked in it
  talk    the page's chat in the game (::o, /o) and emotes
  goal    the goal item (update 3): the item search, its model, got by the collection log's line
  encounters  (update 6, 11/21/2026) fights at bosses and raids recorded to the player's computer (Encounter Recorder's
          recorder folded in, BSD 2-Clause, NOTICE), and one put on their page on their press, stripped first
  logcmd  (update 9, 12/03/2026) the chat's !outside: a page of the typer's collection log, its kill counts
          and what they've had, written over the line in each Outside player's chat, as RuneProfile's !log
  arrange (update 6, 11/21/2026) "Edit my page": the page opened with a link that arranges it and sets its theme song
  spacing (update 11, 12/06/2026) a fight's scene frames taken as far apart as its last moment of that kind was
          built at (EncounterScene.SPACED): out, every frame taken every 2 cycles as before
  rename  (update 11, 12/08/2026) the page moved to the player's new name when the game shows another (POST /move,
          the same account only): out, the side tab says the key is another page's, as before
          (a SoundCloud, YouTube or Spotify link), for 2 hours; Jace: "Build it, they should be a part of update 6"
  clog    (update 7, 11/22/2026) "Send my collection log", off to begin with: the log's slots read when the player
          presses Outside in its header (the log's search, as WikiSync's button presses it), and the slots the chat
          names after, sent as they're read, never from anywhere dangerous; for players who don't use RuneProfile
  pbs     (update 7, 11/22/2026) "Send my personal bests", on: the personal bests RuneLite's Chat Commands plugin keeps,
          with the snapshot when they've changed
  contribution (12/04/2026, update 9) "Group boss contribution", on: each kill's share of the damage at Nex (her
          chamber), the Hueycoatl and the Nightmare (the player's own hitsplats on their NPCs over everyone's), Nex's MVP
          line and the Nightmare's team, kept with the kill counts as counts.shares, so the page counts their drops by
          the player's share of each kill's chance (BossShare)
  discord (12/04/2026, update 10) "Post to Discord" in the Encounters tab: the page's Discord webhook and its
          four ticks (personal bests, collection log slots, kept for good, every fight) read and saved on the relay
          (?discord=1, the same setting as Edit my page), on the player's press only; the webhook never kept in RuneLite
  glimpses (12/04/2026, update 10) moments outside a fight (a pet, a level from a setting's level up, a collection log
          slot, a combat task), each its own switch: recorded from the game's own line for a few ticks with their scene
          moment, and sent as an encounter is, marked a glimpse (Jace named them)
  kinds   (12/05/2026, for update 11) the glimpses' new kinds, each its own setting: a big drop (one item, a stack as
          one, worth at least the setting at the Grand Exchange's prices: Dink's Min Loot value), raid purples, kill
          counts, clues, quests, diaries, past 99, experience, deaths; one moment one recording, the rest marks on it;
          needs glimpses in too
  relabel (12/05/2026, for update 11) a "Record now" pressed at a place no boss is of (Zul-Andra, the Sisterhood
          Sanctuary) renamed for the boss's area it reaches or the boss of a place of its own that fights them, in its
          end line's "label"
  webhooks (12/05/2026, for update 11) several Discord webhooks (at most 5), each with its own ticks, picked from a
          list in the Discord box; each shown shortened, whole behind the eye button (the relay's ?reveal=); needs
          discord in too
  popup   (12/16/2026, update 11) a new collection log slot told by the game's pop-up, not its chat line
          (the setting "Collection log - New addition notification"), read as Dink reads it and taken as the chat
          line is: a glimpse, the fight's slots, the next update's names (SlotPopup); out, the chat line alone
  lead    (12/23/2026, for the update after 11; not submitted) the few seconds before a glimpse: while nothing records,
          the last ticks kept in memory and written as the glimpse's first (GlimpseLead), so a new item is seen
          arriving; needs glimpses and popup in too
  alts    (12/05/2026, for update 11) "Your characters" in the Page tab: alts linked under one page by a one-time code
          (Add a character on the main, Link to my main on the alt), each link shown on both pages or kept private,
          unlinked from either side (relay/src/link.ts); read and changed only on the player's press

    python3 plugin/hub_cut.py ../outside-plugin           write the cut there (its .git and build left alone)
    python3 plugin/hub_cut.py --check ../outside-plugin   say whether it matches; write nothing
    python3 plugin/hub_cut.py --list                      the parts, what each takes out, and what's submitted
"""
import argparse
import filecmp
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PARTS = ["live", "reports", "globe", "delve", "year", "model", "bank", "deathbank", "talk", "goal", "encounters", "arrange", "clog", "pbs", "logcmd", "contribution", "discord", "glimpses", "kinds", "relabel", "webhooks", "alts", "spacing", "links", "rename", "popup", "lead"]
SUBMITTED = ["delve", "model", "bank", "deathbank", "goal", "encounters", "arrange", "clog", "pbs", "logcmd", "contribution", "discord", "glimpses", "kinds", "relabel", "webhooks", "alts", "spacing", "links", "rename", "popup"]   # (12/16/2026, update 11: "popup", a log slot's pop-up taken as its chat line, Jace: "Add to update 11"; 12/08/2026, update 11: "links", Jace: "add the discord and github buttons too", and "rename", the page moved to a new name, Jace: "put it into update 11"; 12/06/2026, update 11: "spacing", Jace: "shouldnt the plugins lighter capture be part of update 11?"; 12/05/2026, update 11: "kinds", "relabel", "webhooks" and "alts", Jace: "let's get update 11 going"; 12/04/2026, update 10: "discord" and "glimpses", the coordinator's update 10 plan, Jace: "yes sounds like a good idea to me"; 12/04/2026, update 9: "contribution", Jace: "yes put it in update 9"; 12/03/2026, update 9: "logcmd", Jace: "i dont mind if update 9 is big, we should put everything that weve worked on so far into it"; 11/21/2026: "arrange", Edit my page, for update 6 too; the parts in the Hub's version beyond the snapshot; 11/16/2026: the delve board; 11/17/2026, update 2: the model, the bank and the deathbank, the bank's and the deathbank's held for the next update; 11/18/2026, update 3: the goal item, its "got" held for the next update; 11/21/2026, update 6: the encounters, Jace: "include it in update 6 along with our other changes")

# whole files that belong to a part (paths under this folder)
J = "src/main/java/wiki/outside/"
T = "src/test/java/wiki/outside/"
R = "src/main/resources/wiki/outside/"
PART_FILES = {
    "globe": [J + "Follow.java", J + "Behind.java", J + "Activity.java", J + "Stars.java", J + "Sites.java",
              T + "FollowTest.java", T + "ActivityTest.java", T + "StarsTest.java"],
    "year": [J + "Record.java", J + "Track.java", T + "RecordTest.java", T + "TrackTest.java", "src/test/resources"],
    "model": [],
    "arrange": [],
    "talk": [J + "Talk.java", J + "Emotes.java", T + "TalkTest.java", T + "EmotesTest.java"],
    "reports": [J + "Reports.java", T + "ReportsTest.java"],
    "goal": [J + "Goal.java", T + "GoalTest.java"],
    "clog": [J + "Clog.java", J + "ClogButton.java", T + "ClogTest.java"],
    "pbs": [J + "Pbs.java", T + "PbsTest.java"],
    "logcmd": [J + "LogCommand.java", T + "LogCommandTest.java"],
    "contribution": [J + "BossShare.java", T + "BossShareTest.java"],
    "delve": [],   # (Delves.java, the levels a death lost, taken out 11/22/2026)
    "encounters": [J + "Encounters.java", J + "EncounterSnap.java", J + "EncounterFiles.java", J + "EncounterStrip.java", J + "EncounterTimes.java",
                   J + "EncounterShelf.java", J + "EncounterMoment.java", J + "EncounterScene.java", J + "EncounterQueue.java",
                   T + "EncounterStripTest.java", T + "EncounterTimesTest.java", T + "EncounterFilesTest.java", T + "EncountersTest.java",
                   T + "EncounterMomentTest.java", T + "EncounterQueueTest.java", T + "RunsTest.java", "NOTICE",
                   # (the boss audit's table, its test and write-up, 11/22/2026)
                   J + "EncounterBosses.java", T + "EncounterBossesTest.java", R + "bosses.txt"],
    "glimpses": [T + "GlimpsesTest.java"],
    "popup": [J + "SlotPopup.java", T + "SlotPopupTest.java"],
    "lead": [J + "GlimpseLead.java", T + "GlimpseLeadTest.java"],
    # (the side tab's Discord and GitHub buttons, 12/07/2026: their two logos are the only pictures it ships)
    "links": [R + "discord.png", R + "github.png"],
}
# never copied: what's built, and what only this repository needs
# (docs, the encounter table's write-up, and its test, since 12/25/2026: the Hub's build needs neither)
SKIP = {"docs", "EncounterBossesDocTest.java", "build", ".gradle", ".git", "hub_cut.py", "discord_areas.py", "__pycache__", "README.md"}
# the cut's own files, written under another name there (this folder's README.md, in SKIP, is the whole plugin's)
HUB_FILES = {"README.hub.md": "README.md", "CONTRIBUTING.hub.md": "CONTRIBUTING.md"}
TEXT = (".java", ".md", ".gradle", ".properties", ".py", ".txt", ".json")

CUT = re.compile(r"^\s*(?://|<!--)\s*hub:cut\s+([a-z,]+)\s*(?:-->)?\s*$")
END = re.compile(r"^\s*(?://|<!--)\s*hub:end\s+([a-z,]+)\s*(?:-->)?\s*$")
ONLY = re.compile(r"^(\s*)//\s*hub:only\s?(.*)$")
ELSE = re.compile(r"^\s*<!--\s*hub:else\s+([a-z,]+)\s*$")
JELSE = re.compile(r"^(\s*)//\s*hub:else\s+([a-z,]+)\s(.*)$")


def out_parts():
    return [p for p in PARTS if p not in SUBMITTED]


def cut_text(text, out, name="?"):
    """The text with every region naming a part that's out taken away, and the markers of those kept taken off."""
    lines, keep, stack, else_ = text.split("\n"), [], [], None
    for n, line in enumerate(lines, 1):
        if else_ is not None:
            if line.strip() == "-->":
                else_ = None
            elif else_:
                keep.append(line)
            continue
        el = ELSE.match(line)
        if el:
            parts = el.group(1).split(",")
            bad = [p for p in parts if p not in PARTS]
            if bad:
                raise SystemExit("%s:%d: no such part %s" % (name, n, bad))
            else_ = all(p in out for p in parts) and not any(gone for _, gone, _ in stack)
            continue
        c, e = CUT.match(line), END.match(line)
        if c:
            parts = c.group(1).split(",")
            bad = [p for p in parts if p not in PARTS]
            if bad:
                raise SystemExit("%s:%d: no such part %s" % (name, n, bad))
            stack.append((parts, all(p in out for p in parts), n))
            continue
        if e:
            if not stack or e.group(1).split(",") != stack[-1][0]:
                raise SystemExit("%s:%d: hub:end %s doesn't close the hub:cut before it" % (name, n, e.group(1)))
            stack.pop()
            continue
        if any(gone for _, gone, _ in stack):
            continue
        je = JELSE.match(line)
        if je:
            parts = je.group(2).split(",")
            bad = [p for p in parts if p not in PARTS]
            if bad:
                raise SystemExit("%s:%d: no such part %s" % (name, n, bad))
            if all(p in out for p in parts):
                keep.append(je.group(1) + je.group(3))
            continue
        o = ONLY.match(line)
        keep.append(o.group(1) + o.group(2) if o else line)
    if stack:
        raise SystemExit("%s:%d: a hub:cut never ended" % (name, stack[-1][2]))
    # (what a cut region leaves behind: two blank lines or more, one)
    tidy = []
    for line in keep:
        if line.strip() == "" and len(tidy) >= 1 and tidy[-1].strip() == "":
            continue
        tidy.append(line)
    return "\n".join(tidy)


def gone_files(out):
    return {f for p in out for f in PART_FILES.get(p, [])}


def write(dest, out):
    gone = gone_files(out)
    for root, dirs, files in os.walk(HERE):
        rel_root = os.path.relpath(root, HERE)
        dirs[:] = [d for d in dirs if d not in SKIP and os.path.normpath(os.path.join(rel_root, d)).replace(os.sep, "/") not in gone]
        for f in files:
            rel = os.path.normpath(os.path.join(rel_root, f)).replace(os.sep, "/")
            if f in SKIP or rel in gone:
                continue
            src = os.path.join(HERE, rel)
            dst = os.path.join(dest, HUB_FILES.get(rel, rel))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if f.endswith(TEXT):
                with open(src, encoding="utf-8") as fh:
                    text = cut_text(fh.read(), out, rel)
                with open(dst, "w", encoding="utf-8", newline="") as fh:
                    fh.write(text)
            else:
                shutil.copy2(src, dst)


def clear(dest):
    for f in os.listdir(dest):
        if f in (".git", "build", ".gradle"):
            continue
        p = os.path.join(dest, f)
        shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)


def same(a, b):
    c = filecmp.dircmp(a, b, ignore=[".git", "build", ".gradle"])
    if c.left_only or c.right_only or c.diff_files or c.funny_files:
        return False
    return all(same(os.path.join(a, d), os.path.join(b, d)) for d in c.common_dirs)


def size(dest):
    """About how many tokens the Hub's bot counts in a cut's Java (comments, tests, resources and the README out). Its
    own way of counting isn't published: words and marks counted, on the scale of its one answer (12/25/2026, #23142:
    214k for 89c89a6, 215.9k here). Its automatic review takes 200k at most."""
    n = 0
    for root, _, files in os.walk(os.path.join(dest, "src", "main", "java")):
        for f in files:
            with open(os.path.join(root, f), encoding="utf-8") as fh:
                code = re.sub(r'''("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|/\*.*?\*/|//[^\n]*''', lambda m: m.group(1) or "", fh.read(), flags=re.S)
            n += len(re.findall(r"\w+|[^\w\s]", code))
    return n * 214 / 215.9


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dest", nargs="?")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    out = out_parts()
    if a.list or not a.dest:
        print("submitted beyond the first: %s" % (", ".join(SUBMITTED) or "none"))
        print("left out: %s" % (", ".join(out) or "none"))
        for p in PARTS:
            print("  %-6s %s" % (p, ", ".join(os.path.basename(f) for f in PART_FILES.get(p, [])) or "(regions only)"))
        return
    if a.check:
        with tempfile.TemporaryDirectory() as t:
            write(t, out)
            ok = same(t, a.dest)
        print("hub_cut: %s" % ("matches" if ok else "differs from the cut (run it without --check)"))
        sys.exit(0 if ok else 1)
    os.makedirs(a.dest, exist_ok=True)
    clear(a.dest)
    write(a.dest, out)
    print("hub_cut: written to %s, leaving out %s" % (a.dest, ", ".join(out) or "nothing"))
    print("hub_cut: about %.0fk tokens as the Hub's bot counts them (200k at most for its automatic review)" % (size(a.dest) / 1000))


if __name__ == "__main__":
    main()
