// The relay's backups from this PC (src/backup.ts, 12/05/2026): list them, fetch one day's files, open them.
//
//   npm run backup                       the days kept, each day's manifest in a line
//   npm run backup -- now                a backup made now (today's, written over)
//   npm run backup -- get <day> [dir]    every file of that day, opened, into dir (backups/<day>/ by default) as JSON
//   npm run backup -- open <file.obk>    one sealed file, opened, printed as JSON
//
// The admin token comes from ADMIN_TOKEN, or relay/.dev.vars's ADMIN_TOKEN= line. RELAY sets another relay
// (https://relay.ghillie.workers.dev by default). The opened files hold the Discord webhooks and every key's hash:
// keep them off GitHub and delete them when you're done (backups/ is in .gitignore).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { toJson, unseal } from "../src/backup.ts";

const RELAY = process.env.RELAY || "https://relay.ghillie.workers.dev";
function token(): string {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN;
  const vars = join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", ".dev.vars");
  const line = existsSync(vars) ? readFileSync(vars, "utf8").split(/\r?\n/).find((l) => l.startsWith("ADMIN_TOKEN=")) : undefined;
  if (!line) throw new Error("no admin token: set ADMIN_TOKEN, or put ADMIN_TOKEN=... in relay/.dev.vars");
  return line.slice("ADMIN_TOKEN=".length).trim().replace(/^"|"$/g, "");
}
async function ask(path: string, method = "GET"): Promise<Response> {
  const r = await fetch(RELAY + path, { method, headers: { authorization: "Bearer " + token() } });
  if (!r.ok) throw new Error(method + " " + path + ": HTTP " + r.status + " " + (await r.text()).slice(0, 200));
  return r;
}
const pretty = (v: unknown) => JSON.stringify(toJson(v), null, 1);

const [what, a, b] = process.argv.slice(2);
if (!what) {
  const { backups } = (await (await ask("/admin/backups")).json()) as { backups: { day: string; manifest: { channels: number; bytes: number; failed: number } | null }[] };
  for (const x of backups) console.log(x.day, x.manifest ? `${x.manifest.channels} channels, ${(x.manifest.bytes / 1e6).toFixed(2)} MB, ${x.manifest.failed} failed` : "(no manifest)");
  if (!backups.length) console.log("no backups yet");
} else if (what === "now") {
  console.log(JSON.stringify(await (await ask("/admin/backups", "POST")).json(), null, 1));
} else if (what === "get" && a) {
  const out = b || join("backups", a);
  const manifest = (await (await ask(`/admin/backups/${a}/manifest.json`)).json()) as { files: { file: string; error?: string }[] };
  for (const f of manifest.files) {
    if (f.error) { console.log("skipped (failed that day):", f.file, f.error); continue; }
    const sealed = new Uint8Array(await (await ask(`/admin/backups/${a}/${f.file}`)).arrayBuffer());
    const dest = join(out, f.file.replace(/\.obk$/, ".json"));
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, pretty(await unseal(token(), sealed)));
    console.log("opened", dest);
  }
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 1));
} else if (what === "open" && a) {
  console.log(pretty(await unseal(token(), new Uint8Array(readFileSync(a)))));
} else {
  console.log("npm run backup [-- now | get <day> [dir] | open <file.obk>]");
  process.exit(2);
}
