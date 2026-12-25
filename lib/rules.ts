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

// Flight readiness
export const ZONES = ['nose', 'avionics', 'tanks', 'engine', 'wings', 'gear'] as const;
export type Zone = (typeof ZONES)[number];
export const PHASES = [['safe', 30], ['inspect', 70], ['fix', 60], ['refuel', 50], ['decide', 30]] as const;
export const TURN_MINUTES = PHASES.reduce((s, p) => s + p[1], 0);
export const FIX_MINUTES = 15;
export type LifePart = { id: string; used: number; lim: number; plan_after: number | null };

/** Why a vehicle cannot be cleared. An empty list means two people may now decide. */
export function flightBlockers(f: { status: string; late: boolean; openChecks: number; problems: string[]; parts: LifePart[] }) {
  const out: string[] = [];
  if (f.status === 'nogo') out.push('nogo');
  if (f.late) out.push('late');
  if (f.openChecks) out.push(`checks:${f.openChecks}`);
  f.problems.forEach(p => out.push(`problem:${p}`));
  f.parts.filter(p => p.used + 1 > p.lim).forEach(p => out.push(`part:${p.id}`));
  return out;
}

/** The last flight this part may make, counting the next flight as `next`. */
export const lastFlight = (p: LifePart, next: number) => next - 1 + p.lim - p.used;

/** Flights used after each coming flight, with a planned change taken into account. */
export function lifeAhead(p: LifePart, next: number, count = 6) {
  let used = p.used, over = false;
  return Array.from({ length: count }, (_, i) => {
    const flight = next + i, changed = p.plan_after !== null && flight === p.plan_after + 1;
    if (changed) used = 0;
    used++;
    const state = used > p.lim ? (over ? 'over' : 'first') : changed ? 'new' : 'ok';
    over = used > p.lim;
    return { flight, used, state };
  });
}

/** The four-hour plan against the clock. */
export function phaseStates(elapsed: number, done: Partial<Record<(typeof PHASES)[number][0], boolean>>) {
  let at = 0;
  return PHASES.map(([id, minutes]) => {
    const from = at; at += minutes;
    const over = !done[id] && elapsed > at ? Math.floor(elapsed - at) : 0;
    return { id, from, minutes, over, state: done[id] ? 'done' : elapsed >= from ? 'now' : 'todo' };
  });
}
