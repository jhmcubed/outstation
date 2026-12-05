// wrangler.jsonc without its Workers AI line, as .wrangler-local.jsonc beside it (12/05/2026): wrangler dev asks for a
// Cloudflare account for any AI binding, even with "remote": false, and a local run has none. npm run dev uses it; the
// protocol tests make the same copy (tests/protocol_test.py). Without the binding, a recap answers 503.
import { readFileSync, writeFileSync } from "node:fs";
const lines = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").split("\n");
writeFileSync(new URL("../.wrangler-local.jsonc", import.meta.url), lines.filter((l) => !l.trim().startsWith('"ai":')).join("\n"));
