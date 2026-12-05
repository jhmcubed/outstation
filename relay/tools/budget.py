#!/usr/bin/env python3
"""The day's Cloudflare request budget, read early (12/05/2026; the hardening audit: "an automatic warning before
Cloudflare's daily limit, rather than relying on their 90% email").

The account is on Workers' Free plan: 100,000 Worker requests and 100,000 Durable Object requests a day for the whole
account (the relay, outside.wiki's Worker, the field), reset at 00:00 UTC. Static files don't count. On 12/02/2026 the
Durable Objects reached 109,788; 12/04/2026, 68,754 (Cloudflare's GraphQL Analytics, read 12/05/2026).

This reads today's (UTC) totals from Cloudflare's GraphQL Analytics API and warns, by a GitHub issue in this
repository (GitHub emails the owner), when either:
  - the day has used WARN (70%) of a budget, or
  - four hours or more into the day, the pace so far would spend all of it before 00:00 UTC.
One issue a day, labelled "budget"; a later run comments on it only when it's gone up a level (70, 85, 95, 100%), so
it says each thing once. With BUDGET_DISCORD_WEBHOOK set, the same line goes to that Discord channel too.

Run by .github/workflows/budget.yml every hour. Needs two repository secrets: CF_API_TOKEN (a Cloudflare API token
with only Account → Account Analytics → Read) and CF_ACCOUNT_ID. Without them it says so and does nothing.

  python3 relay/tools/budget.py            (today's numbers; with GITHUB_TOKEN and GITHUB_REPOSITORY, the issue too)
  python3 relay/tools/budget.py --dry-run  (the numbers and what it would say; nothing posted)
"""
import datetime, json, os, sys, urllib.request

LIMIT = {"workers": 100_000, "durable objects": 100_000}
WARN, LEVELS, PACE_AFTER_H = 0.70, [0.70, 0.85, 0.95, 1.0], 4
GRAPHQL = "https://api.cloudflare.com/client/v4/graphql"
QUERY = """query($a: String!, $d: Date!) { viewer { accounts(filter: {accountTag: $a}) {
  w: workersInvocationsAdaptive(limit: 1000, filter: {date: $d}) { sum { requests } dimensions { scriptName } }
  d: durableObjectsInvocationsAdaptiveGroups(limit: 1000, filter: {date: $d}) { sum { requests } }
} } }"""


def post(url, body, headers):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"content-type": "application/json", **headers}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")


def github(path, body=None, method=None):
    req = urllib.request.Request("https://api.github.com/repos/" + os.environ["GITHUB_REPOSITORY"] + path,
                                 data=None if body is None else json.dumps(body).encode(), method=method or ("POST" if body is not None else "GET"),
                                 headers={"authorization": "Bearer " + os.environ["GITHUB_TOKEN"], "accept": "application/vnd.github+json", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")


def usage(token, account, day):
    got = post(GRAPHQL, {"query": QUERY, "variables": {"a": account, "d": day}}, {"authorization": "Bearer " + token})
    if got.get("errors"):
        sys.exit("budget: Cloudflare's analytics said: %s" % got["errors"])
    acc = got["data"]["viewer"]["accounts"][0]
    by_script = {}
    for row in acc["w"]:
        by_script[row["dimensions"]["scriptName"]] = by_script.get(row["dimensions"]["scriptName"], 0) + row["sum"]["requests"]
    return {"workers": sum(by_script.values()), "durable objects": sum(r["sum"]["requests"] for r in acc["d"])}, by_script


def verdict(used, now):
    """[(budget, share used, projected share by midnight, level reached or None)], the worst first."""
    hours = now.hour + now.minute / 60
    out = []
    for name, limit in LIMIT.items():
        share = used[name] / limit
        pace = share * 24 / hours if hours >= PACE_AFTER_H else None
        level = max([lv for lv in LEVELS if share >= lv], default=None)
        if level is None and pace is not None and pace >= 1.0:
            level = "pace"
        out.append((name, share, pace, level))
    return sorted(out, key=lambda x: -x[1])


def words(day, rows, by_script, now):
    lines = ["%s (UTC), as of %s UTC:" % (day, now.strftime("%H:%M"))]
    for name, share, pace, level in rows:
        lines.append("- %s: %s of %s (%d%%)%s" % (name, format(round(share * LIMIT[name]), ","), format(LIMIT[name], ","), round(share * 100),
                                                 "" if pace is None else ", on pace for %d%% by 00:00 UTC" % round(pace * 100)))
    lines.append("- by Worker: " + ", ".join("%s %s" % (k, format(v, ",")) for k, v in sorted(by_script.items(), key=lambda x: -x[1])))
    lines.append("")
    lines.append("Over 100% of either, the Free plan turns requests away until 00:00 UTC (fights don't upload, pages don't load). "
                 "What spends it and what's been cut: ghillie's claude/outside-launch.md section 1. relay/tools/budget.py wrote this.")
    return "\n".join(lines)


def main():
    dry = "--dry-run" in sys.argv
    token, account = os.environ.get("CF_API_TOKEN", ""), os.environ.get("CF_ACCOUNT_ID", "")
    if not token or not account:
        print("budget: no CF_API_TOKEN or CF_ACCOUNT_ID (repository secrets), so nothing's read. relay/tools/budget.py's head says how.")
        return 0
    now = datetime.datetime.now(datetime.timezone.utc)
    day = now.strftime("%Y-%m-%d")
    used, by_script = usage(token, account, day)
    rows = verdict(used, now)
    text = words(day, rows, by_script, now)
    print(text)
    levels = [r[3] for r in rows if r[3] is not None]
    if not levels:
        print("\nbudget: under %d%% and not on pace to run out: nothing to say" % (WARN * 100))
        return 0
    top = max((lv for lv in levels if lv != "pace"), default="pace")
    mark = "on pace to run out" if top == "pace" else "%d%%" % round(top * 100)
    if dry or not os.environ.get("GITHUB_TOKEN"):
        print("\nbudget: would warn (%s)%s" % (mark, "; --dry-run" if dry else "; no GITHUB_TOKEN"))
        return 0
    title = "Cloudflare budget %s: %s" % (day, "%s of a day's requests used" % mark if top != "pace" else mark + " before 00:00 UTC")
    open_issues = github("/issues?state=all&labels=budget&per_page=20")
    today = next((i for i in open_issues if i["title"].startswith("Cloudflare budget " + day)), None)
    said = []
    if today:
        said = [today["body"] or ""] + [c["body"] for c in github("/issues/%d/comments?per_page=100" % today["number"])]
    marker = "<!-- budget level: %s -->" % mark
    if any(marker in s for s in said):
        print("\nbudget: already said %s today" % mark)
        return 0
    body = text + "\n" + marker
    if today:
        github("/issues/%d/comments" % today["number"], {"body": body})
        github("/issues/%d" % today["number"], {"title": title, "state": "open"}, method="PATCH")
        print("\nbudget: commented on #%d" % today["number"])
    else:
        made = github("/issues", {"title": title, "body": body, "labels": ["budget"]})
        print("\nbudget: opened #%d" % made["number"])
    hook = os.environ.get("BUDGET_DISCORD_WEBHOOK", "")
    if hook.startswith("https://discord.com/api/webhooks/"):
        try:
            post(hook, {"content": "**" + title + "**\n" + "\n".join(text.splitlines()[1:3]), "username": "Outside budget", "allowed_mentions": {"parse": []}}, {})
        except Exception as e:  # (the issue is the warning; Discord's only a copy)
            print("budget: Discord didn't take it: %s" % e)
    return 0


if __name__ == "__main__":
    sys.exit(main())
