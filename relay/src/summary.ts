// A stream's summary (11/06/2026): what the stream's done, from Dink's numbers and the plugin's, the same for every viewer
// and late joiner; kept off air as the recap (ended), carried on by a quick return. Its rules, apart from the channel
// that keeps it so they can be tested (test/summary_test.mts, 12/04/2026): fold (one report in), and when a stream goes
// on and off air and a report comes (onAir, offAir, reportIn).
//
// (12/04/2026, Jace: "i started and stopped my livestream in the outstation app client and it looks like it made my
// current session stuff … disappear": going on air had put a new summary, empty, in the last one's place, and a stream
// with nothing in it left the page nothing. Now the last one stays, the recap, till the new stream has something of its
// own: a stream begun (next, when it began) whose summary is still the last one's starts its own with the first report
// it can read.)
export const SUMMARY_GAP = 15 * 60_000, SUMMARY_PETS = 5;
export interface Summary {
  since: number; ended?: number; boss?: string;
  kc?: Record<string, { name: string; first: number; last: number; pb?: boolean }>;
  loot?: number; best?: { name: string; value: number; id?: number };
  levels?: Record<string, number>; total?: number;
  log?: { item?: string; id?: number; done?: number; total?: number };
  pets?: string[];
}
// a summary with nothing in it (a stream that began and ended with no report it could read)
export function summaryEmpty(sm: Summary): boolean {
  return !sm.kc && !sm.loot && !sm.levels && !sm.log && !(sm.pets && sm.pets.length);
}
// One field report into a summary: false when it isn't one a summary reads.
export function fold(sm: Summary, report: any): boolean {
  const d = report && report.data;
  if (!d || typeof d !== "object") return false;
  const kind = report.type;
  if (kind === "KILL_COUNT" && d.boss && Number.isInteger(d.count)) {
    const k = (sm.kc = sm.kc || {});
    const key = String(d.boss).toLowerCase();
    const b = (k[key] = k[key] || { name: d.boss, first: d.count - 1, last: d.count });
    b.last = Math.max(b.last, d.count);
    if (d.pb) b.pb = true;
    sm.boss = d.boss;
  } else if (kind === "LOOT" && Number.isInteger(d.value) && d.value > 0) {
    sm.loot = (sm.loot || 0) + d.value;
    for (const i of d.items || []) {
      const v = (i.quantity || 0) * (i.price || 0);
      if (v > (sm.best ? sm.best.value : 0)) sm.best = i.id ? { name: i.name, value: v, id: i.id } : { name: i.name, value: v };
    }
  } else if (kind === "LEVEL" && d.skills && typeof d.skills === "object") {
    sm.levels = Object.assign(sm.levels || {}, d.skills);
    if (d.total) sm.total = d.total;
  } else if (kind === "COLLECTION" && d.total) {
    const log: any = {};
    for (const k of ["item", "id", "done", "total"]) if (d[k] !== undefined && d[k] !== null) log[k] = d[k];
    sm.log = log;
  } else if (kind === "PET" && d.pet) {
    sm.pets = (sm.pets || []).slice(-(SUMMARY_PETS - 1)).concat([d.pet]);
  } else return false;
  return true;
}

// on air: a new summary, unless it went off air only a little while ago (the same stream carried on); a last one with
// something in it stays as it is, the recap, till this stream's first report (next)
export function onAir(sm: Summary | null | undefined, next: number | undefined, now: number): { summary: Summary; next?: number } {
  if (sm && sm.ended && now - sm.ended > SUMMARY_GAP && !summaryEmpty(sm)) return { summary: sm, next: now };
  if (!sm || (sm.ended && now - sm.ended > SUMMARY_GAP)) return { summary: { since: now } };
  if (!next) delete sm.ended;
  return { summary: sm, next };
}
// off air: the summary ended, unless this stream's hasn't begun (the last one's end stays as it was); true when changed
export function offAir(sm: Summary | null | undefined, next: number | undefined, now: number): boolean {
  if (!sm || next) return false;
  sm.ended = now;
  return true;
}
// a report: into the summary, or, a stream's own not yet begun, its first (ended already if it's come off air)
export function reportIn(sm: Summary | null | undefined, next: number | undefined, report: unknown, live: boolean, now: number):
    { summary: Summary | null; next?: number; summed: boolean } {
  if (next) {
    const fresh: Summary = { since: next };
    let summed = false;
    try { summed = fold(fresh, report); } catch { /* not one it can read */ }
    if (!summed) return { summary: sm || null, next, summed: false };
    if (!live) fresh.ended = now;
    return { summary: fresh, summed: true };
  }
  let summed = false;
  if (sm) try { summed = fold(sm, report); } catch { /* not one it can read */ }
  return { summary: sm || null, summed };
}
