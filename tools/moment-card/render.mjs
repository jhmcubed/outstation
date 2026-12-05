// A fight's moment drawn as a 1200 by 630 PNG for its link's preview (12/05/2026; README.md beside this file; the
// relay's src/discord.ts, "The picture"). Run by .github/workflows/moment-card.yml when the relay asks for one.
//
//   node render.mjs <channel> <id> <what> <line> <out.png>
//
// The moment comes from the relay (/fights/<channel>/<id>/moment.bin, as anyone with the fight's link has it), and the
// drawing from outside.wiki's own moment.js and fonts, fetched as the page asks for them, so the picture is the moment as
// the site draws it. card.html is served here with them on one address. Headless Chromium draws WebGL2 in software.
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");

const [channel, id, what, line, out] = process.argv.slice(2);
const SITE = process.env.SITE || "https://outside.wiki", RELAY = process.env.RELAY || "https://relay.ghillie.workers.dev";
if (!/^[a-z0-9_-]{1,40}$/.test(channel || "") || !/^[A-Za-z0-9_-]{22}$/.test(id || "") || !out) {
  console.error("node render.mjs <channel> <id> <what> <line> <out.png>");
  process.exit(2);
}
const page = await readFile(new URL("./card.html", import.meta.url));
const r = await fetch(RELAY + "/fights/" + channel + "/" + id + "/moment.bin");
if (!r.ok) { console.error("no moment: " + r.status); process.exit(1); }
const moment = Buffer.from(await r.arrayBuffer());

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path === "/card.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(page); }
  if (path === "/moment.bin") { res.writeHead(200, { "content-type": "application/octet-stream" }); return res.end(moment); }
  if (path.startsWith("/_outside/") && !path.includes("..")) {
    const f = await fetch(SITE + path).catch(() => null);
    if (f && f.ok) { res.writeHead(200, { "content-type": f.headers.get("content-type") || "application/octet-stream" }); return res.end(Buffer.from(await f.arrayBuffer())); }
  }
  res.writeHead(404); res.end();
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const errors = [];
  tab.on("pageerror", (e) => errors.push(e.message));
  await tab.goto(`http://127.0.0.1:${port}/card.html?` + new URLSearchParams({ what: what || "", line: line || "", addr: "outside.wiki/" + channel }));
  await tab.evaluate(() => window.done);
  if (errors.length) throw new Error(errors.join("; "));
  await writeFile(out, await tab.locator("#c").screenshot({ type: "png" }));
  console.log("drawn: " + out);
} finally {
  await browser.close();
  server.close();
}
