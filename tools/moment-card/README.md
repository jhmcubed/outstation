# moment-card: a fight's moment, drawn for its Discord post

When a page's fight goes to its owner's Discord (relay/src/discord.ts) and it has a scene moment, the post waits for the
moment to be drawn, so Discord's preview shows the moment itself with what happened written over it ("new personal
best", "new collection log slot", a pet, a level...) instead of the page's card. Jace, 12/05/2026: "being able to see
the glimpse or encounter moment in discord directly would be cooler than having to go to the profile/link to see it."

How it goes:

1. The relay (src/channel.ts, `cardAsk`) asks GitHub to run `.github/workflows/moment-card.yml` (repository_dispatch
   `moment-card`, with the page, the fight's id and the words from discord.ts's `cardWords`). That needs the relay
   secret `CARD_DISPATCH`: a fine-grained GitHub token for jhmcubed/outstation alone, with "Contents: Read and write"
   (what repository_dispatch asks for). Without it the relay posts at once, as before.
2. The workflow runs `render.mjs`: `card.html` in headless Chromium, the moment from the relay (`moment.bin`, as anyone
   with the link has it) drawn by outside.wiki's own `moment.js` and fonts (fetched from outside.wiki as the page asks),
   from the camera it was kept with, at its anchor frame, 1200 by 630.
3. It sends the PNG to `POST /admin/fights/<channel>/<id>/card` with the repository secret `CARD_TOKEN` (the relay's
   secret of the same name). The relay keeps it in R2 next to the moment, marks the fight `card`, and posts.
4. outside.wiki's fight preview (outside-wiki's src/worker.js, fightPreview) uses `relay…/fights/<channel>/<id>/card.png`
   as its picture when the fight has one, the page's card otherwise.

A post whose picture hasn't come within five minutes (the relay's `CARD_WAIT`) goes without it. A run takes about a
minute; a public repository's runs cost nothing. Which fights go to Discord, and every upload, are untouched.

By hand: `node render.mjs <channel> <id> "<what>" "<line>" out.png` (Playwright and its Chromium installed), or Actions →
moment-card → Run workflow, which keeps the picture as the run's artifact and sends nothing.
