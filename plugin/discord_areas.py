#!/usr/bin/env python3
"""Presence.java's table of areas (src/main/resources/wiki/outside/areas.txt), written from RuneLite's own Discord plugin (11/16/2026; ghillie's
claude/outstation.md, "What RuneLite's Discord plugin shares"): each area's name, its group and its regions, exactly as
runelite/runelite's runelite-client/src/main/java/net/runelite/client/plugins/discord/DiscordGameEventType.java has
them, so what the Hub's plugin says of where a player is never says more than Discord's status does.

    python3 plugin/discord_areas.py DiscordGameEventType.java     rewrite the table
    python3 plugin/discord_areas.py --check DiscordGameEventType.java   say whether it matches; write nothing

Fetch the file from RuneLite's repository (raw.githubusercontent.com/runelite/runelite/master/...) when it changes.
hub_cut.py never copies this script into outside-plugin (only the table it writes goes).
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
AREAS = os.path.join(HERE, "src", "main", "resources", "wiki", "outside", "areas.txt")
KINDS = {"BOSSES": "boss", "CITIES": "city", "DUNGEONS": "dungeon", "MINIGAMES": "minigame", "RAIDS": "raid",
         "REGIONS": "region"}
ENTRY = re.compile(r'^\s*([A-Z0-9_]+)\("([^"]+)"\s*,\s*DiscordAreaType\.([A-Z]+)((?:\s*,\s*\d+)*)\)\s*[,;]', re.M)


def table(src):
    lines = []
    for const, name, kind, ids in ENTRY.findall(src):
        regions = re.findall(r"\d+", ids)
        lines.append("%s | %s | %s" % (name, KINDS[kind], " ".join(regions)))
    if not lines:
        raise SystemExit("no areas found: is that DiscordGameEventType.java?")
    return lines


def main():
    args = sys.argv[1:]
    check = "--check" in args
    args = [a for a in args if a != "--check"]
    if len(args) != 1:
        raise SystemExit(__doc__)
    with open(args[0], encoding="utf-8") as fh:
        rows = table(fh.read())
    with open(AREAS, encoding="utf-8") as fh:
        text = fh.read().split("\n")
    new = [t for t in text if t.startswith("#")] + rows + [""]
    if check:
        same = new == text
        print("discord_areas: %s (%d areas)" % ("matches" if same else "differs", len(rows)))
        sys.exit(0 if same else 1)
    with open(AREAS, "w", encoding="utf-8", newline="") as fh:
        fh.write("\n".join(new))
    print("discord_areas: %d areas written" % len(rows))


if __name__ == "__main__":
    main()
