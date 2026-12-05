// The D1 schema's migrations (sql.ts), in order: each file in ../migrations, imported as text (wrangler.jsonc's
// "rules"). A new one goes at the end, under the next number; one that's been applied is never edited (the Worker and
// `wrangler d1 migrations apply` both skip a name already in d1_migrations). test/sql_test.mts checks this list
// against the folder.
import m0001 from "../migrations/0001_hiscores.sql";
import type { Migration } from "./sql";

export const MIGRATIONS: Migration[] = [
  { name: "0001_hiscores.sql", sql: m0001 },
];
