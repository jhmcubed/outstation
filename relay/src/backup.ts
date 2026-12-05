// The relay's backups (12/05/2026; Jace approved the hardening audit: "a scheduled export of the relay's stored fights
// and settings, including the new Discord webhooks").
//
// Once a day (the Cron Trigger's first tick after BACKUP_HOUR UTC, index.ts's scheduled) the Directory writes a copy of
// every Durable Object's storage that matters into the CLIPS bucket, under backups/<YYYY-MM-DD>/:
//   directory.obk            the Directory: the channels handed out, the open list, the Array's feed, the requests,
//                            the reports, supporters and founders, the stars and the almanac
//   aether.obk               the aether's room and its bans
//   channels/<channel>.obk   each channel handed out: its key's hash, its page (title, layout, the kept bank, model and
//                            log's rows), its fights' list and times, the chat and register, its Discord webhook and
//                            what goes to it, its tokens' hashes...: everything in its storage
//   r2.obk                   the bucket's inventory: every file's key, size and etag (not the files themselves)
//   manifest.json            what was written, each file's size and key count, and what failed (plain JSON, no data)
// Each .obk is the storage's entries as JSON (structured values kept: bytes, Maps, Sets, Dates), gzipped and sealed with
// AES-256-GCM under a key drawn from ADMIN_TOKEN (HKDF-SHA-256), so a copy downloaded anywhere is useless without the
// token: the Discord webhooks, which post as their owner's server, and every key's hash stay secret. A day's backup is
// kept BACKUP_DAYS (14) days.
//
// Not copied: the fights' and clips' files themselves (already in R2, about 1 GB on 12/04/2026; a second copy would
// double what counts against R2's free 10 GB: the inventory says what was there), the year's records (record.ts:
// encrypted by the plugin, whose own copy is the original) and the lookups (a cache).
//
// The keeper's (the admin token):
//   GET  /admin/backups                                   every day kept: [{day, manifest}]
//   POST /admin/backups                                   one now (today's, written over)
//   GET  /admin/backups/<day>/<file>                      a sealed file (open it with relay/tools/backup.mjs)
//   POST /admin/backups/<day>/channels/<channel>/restore  what restoring would do; ?confirm=1 does it: the channel's
//                                                         storage replaced by the backup's, and the channel restarted
// Costs (the Free plan's day): one Directory request, one for the aether and one per channel handed out (25 on
// 12/05/2026), a few R2 writes each; no Worker requests beyond the cron's own tick.

export const BACKUP_PREFIX = "backups/";
export const BACKUP_HOUR = 9; // UTC: 2 AM in Denver, the quietest hour
export const BACKUP_DAYS = 14;
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAGIC = [0x4f, 0x42, 0x4b, 0x31]; // "OBK1"

export function backupDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Whether this cron tick is the day's backup: the first tick (every 5 minutes) at or after BACKUP_HOUR. */
export function backupDue(scheduled: number, hour = BACKUP_HOUR): boolean {
  const d = new Date(scheduled);
  return d.getUTCHours() === hour && d.getUTCMinutes() < 5;
}

/** A structured value as JSON can hold it (bytes, Maps, Sets and Dates tagged, so they come back as they were). */
export function toJson(v: unknown): unknown {
  if (v instanceof Uint8Array) return { $bytes: b64(v) };
  if (v instanceof ArrayBuffer) return { $buffer: b64(new Uint8Array(v)) };
  if (ArrayBuffer.isView(v)) return { $bytes: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
  if (v instanceof Map) return { $map: [...v.entries()].map(([k, x]) => [toJson(k), toJson(x)]) };
  if (v instanceof Set) return { $set: [...v].map(toJson) };
  if (v instanceof Date) return { $date: v.getTime() };
  if (Array.isArray(v)) return v.map(toJson);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = toJson(x);
    return out;
  }
  return v;
}

/** toJson's inverse. */
export function fromJson(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(fromJson);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>, keys = Object.keys(o);
    if (keys.length === 1) {
      if (keys[0] === "$bytes") return unb64(o.$bytes as string);
      if (keys[0] === "$buffer") return unb64(o.$buffer as string).buffer;
      if (keys[0] === "$map") return new Map((o.$map as [unknown, unknown][]).map(([k, x]) => [fromJson(k), fromJson(x)]));
      if (keys[0] === "$set") return new Set((o.$set as unknown[]).map(fromJson));
      if (keys[0] === "$date") return new Date(o.$date as number);
    }
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) out[k] = fromJson(x);
    return out;
  }
  return v;
}

function b64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

function unb64(s: string): Uint8Array {
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Everything in a Durable Object's storage, a page at a time: {key: value}. */
export async function dump(storage: DurableObjectStorage): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  let start: string | undefined;
  for (;;) {
    const page = await storage.list(start === undefined ? { limit: 512 } : { startAfter: start, limit: 512 });
    for (const [k, v] of page) out[k] = v;
    if (page.size < 512) return out;
    start = [...page.keys()].pop();
  }
}

/** The storage put back as the backup had it (everything else in it deleted first), 128 keys a write. */
export async function restore(storage: DurableObjectStorage, entries: Record<string, unknown>): Promise<number> {
  await storage.deleteAll();
  const keys = Object.keys(entries);
  for (let i = 0; i < keys.length; i += 128) {
    const batch: Record<string, unknown> = {};
    for (const k of keys.slice(i, i + 128)) batch[k] = entries[k];
    await storage.put(batch);
  }
  return keys.length;
}

async function sealKey(token: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(token), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("outside relay backup"), info: new TextEncoder().encode("obk1") },
                                 base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

/** A backup file: "OBK1", a 12-byte nonce, then the gzipped JSON sealed with AES-GCM under the token's key. */
export async function seal(token: string, value: unknown): Promise<Uint8Array> {
  const plain = await through(new TextEncoder().encode(JSON.stringify(toJson(value))), new CompressionStream("gzip"));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sealKey(token), plain));
  const out = new Uint8Array(4 + 12 + sealed.length);
  out.set(MAGIC, 0);
  out.set(iv, 4);
  out.set(sealed, 16);
  return out;
}

/** seal's inverse; throws on a file that isn't one, or a token that isn't the one it was sealed with. */
export async function unseal(token: string, file: Uint8Array): Promise<unknown> {
  if (file.length < 16 + 16 || MAGIC.some((b, i) => file[i] !== b)) throw new Error("not a relay backup (OBK1)");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: file.subarray(4, 16) }, await sealKey(token), file.subarray(16));
  return fromJson(JSON.parse(new TextDecoder().decode(await through(new Uint8Array(plain), new DecompressionStream("gzip")))));
}

/** One file's line in the manifest. */
export interface Written { file: string; bytes: number; keys?: number; error?: string }

/** A day's object keys under backups/, and the days to let go (older than `keep` days before `today`). */
export function daysToDrop(days: string[], today: string, keep = BACKUP_DAYS): string[] {
  const cut = Date.parse(today + "T00:00:00Z") - keep * 86_400_000;
  return days.filter((d) => DAY_RE.test(d) && Date.parse(d + "T00:00:00Z") <= cut);
}

/** A Durable Object's whole storage, sealed into backups/<day>/<file> in the bucket: its line for the manifest. */
export async function backupStorage(storage: DurableObjectStorage, env: { ADMIN_TOKEN?: string; CLIPS?: R2Bucket }, day: string, file: string): Promise<Written> {
  if (!DAY_RE.test(day)) return { file, bytes: 0, error: "no day" };
  if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 16 || !env.CLIPS) return { file, bytes: 0, error: "no ADMIN_TOKEN or bucket" };
  const entries = await dump(storage), bytes = await seal(env.ADMIN_TOKEN, entries);
  await env.CLIPS.put(BACKUP_PREFIX + day + "/" + file, bytes, { httpMetadata: { contentType: "application/octet-stream" } });
  return { file, bytes: bytes.length, keys: Object.keys(entries).length };
}

/** A sealed file from backups/, opened: null when there's none. */
export async function backupRead(env: { ADMIN_TOKEN?: string; CLIPS?: R2Bucket }, day: string, file: string): Promise<unknown> {
  if (!env.ADMIN_TOKEN || !env.CLIPS || !DAY_RE.test(day)) return null;
  const obj = await env.CLIPS.get(BACKUP_PREFIX + day + "/" + file);
  return obj ? unseal(env.ADMIN_TOKEN, new Uint8Array(await obj.arrayBuffer())) : null;
}
