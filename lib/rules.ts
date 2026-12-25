// Engineering rules with no database and no UI, so they can be tested alone.
export const STAGES = ['kit', 'weld', 'assemble', 'leak', 'hotfire', 'ship', 'shipped', 'orbit'] as const;
export const LEAK_LIMIT = 0.1; // bar lost over the hold
export const THRUST = { lo: 19, hi: 21 }; // newtons
export type Point = [number, number];
export type TestKind = 'leak' | 'hotfire';

export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export function inLimits(value: number | null, lo: number | null, hi: number | null) {
  if (lo === null || hi === null) return true; // a check, not a measurement
  return value !== null && Number.isFinite(value) && value >= lo && value <= hi;
}

export function judge(kind: TestKind, points: Point[]) {
  if (kind === 'leak') {
    const lost = round(points[0][1] - points[points.length - 1][1], 3);
    // A pressure that rises means the sensor drifted, so it is not a pass either.
    return { result: lost, pass: lost <= LEAK_LIMIT && lost >= -0.02 };
  }
  const mean = round(points.reduce((s, p) => s + p[1], 0) / points.length, 2);
  return { result: mean, pass: mean >= THRUST.lo && mean <= THRUST.hi };
}

export function parseCsv(text: string): Point[] {
  const rows = text.trim().split(/\r?\n/).filter(Boolean);
  const body = rows.length && /[a-z]/i.test(rows[0].replace(/e[+-]?\d/gi, '')) ? rows.slice(1) : rows;
  const points = body.map((r, i) => {
    const cells = r.split(',').map(c => c.trim());
    const p = cells.map(Number);
    if (cells.length !== 2 || cells.includes('') || !p.every(Number.isFinite)) throw new Error(`line:${i + 1 + rows.length - body.length}`);
    return p as Point;
  });
  if (points.length < 10) throw new Error('short');
  if (points.length > 5000) throw new Error('long');
  for (let i = 1; i < points.length; i++) if (points[i][0] <= points[i - 1][0]) throw new Error('order');
  return points;
}

export type Signed = { step: number; part: 'first' | 'second' };
export type Step = { n: number; title_en: string; title_mi: string; measure: string | null; lo: number | null; hi: number | null; second: boolean };

export function openSignatures(steps: Step[], signed: Signed[]) {
  const has = (n: number, part: string) => signed.some(s => s.step === n && s.part === part);
  return steps.flatMap(s => [
    ...(has(s.n, 'first') ? [] : [{ step: s.n, part: 'first' as const }]),
    ...(s.second && !has(s.n, 'second') ? [{ step: s.n, part: 'second' as const }] : []),
  ]);
}

/** What still blocks a unit from leaving its stage. An empty list means it can move. */
export function blockers(u: { stage: number; stopped: boolean; steps: Step[]; signed: Signed[]; leakOk: boolean; hotfireOk: boolean; fitted: number; positions: number }) {
  const out: string[] = [];
  if (u.stage > 5) return ['done'];
  if (u.stopped) out.push('stopped');
  const need = [[1], [2, 3], [4, 5, 6, 7, 8, 9], [], [10, 11], [12]][u.stage];
  const first = new Set(u.signed.filter(s => s.part === 'first').map(s => s.step));
  need.filter(n => !first.has(n)).forEach(n => out.push(`step:${n}`));
  if (u.stage === 3 && !u.leakOk) out.push('leak');
  if (u.stage === 4 && !u.hotfireOk) out.push('hotfire');
  if (u.stage === 5) {
    openSignatures(u.steps, u.signed).filter(o => o.part === 'second' || o.step < 12).forEach(o => out.push(`${o.part === 'second' ? 'second' : 'step'}:${o.step}`));
    if (!u.leakOk) out.push('leak');
    if (!u.hotfireOk) out.push('hotfire');
    if (u.fitted < u.positions) out.push('parts');
  }
  return out;
}
