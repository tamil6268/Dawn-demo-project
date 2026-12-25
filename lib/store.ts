import { q, tx, type Q } from './db.ts';
import { blockers, inLimits, judge, openSignatures, type Point, type Step, type TestKind } from './rules.ts';
import { lotDraft, noticeBody, readingDraft, testDraft, type Source } from './drafts.ts';

export class Refused extends Error {
  code: string; status: number;
  constructor(code: string, status = 409) { super(code); this.code = code; this.status = status; }
}
export type Person = { id: string; name: string; role: 'technician' | 'engineer' | 'lead' };
export type Unit = { serial: string; family: string; design_rev: string; customer: string; stage: number; days: number; due: string | null; kit_done: number; kit_total: number };
export type Problem = { id: string; serial: string; family: string; lot: string | null; kind: 'reading' | 'leak' | 'hotfire' | 'lot'; data: any; draft: string; sources: Source[]; opened: string; days: number; decision: 'accept' | 'rework' | null; signer: string | null; closed: string | null };
export type Item = { id: number; parent_id: number | null; position: string; part: string; rev: string; lot: string; lot_status: string; qty: number; signer: string; deviation: string | null };
export type Test = { kind: TestKind; points: Point[]; result: number; pass: boolean; at: string };

const UNIT = `u.serial, u.family, u.design_rev, u.customer, u.stage, (current_date - u.stage_since)::int as days, u.due::text, u.kit_done, u.kit_total`;
const PROBLEM = `select p.id, p.serial, u.family, p.lot, p.kind, p.data, p.draft, p.sources, p.opened_at::date::text opened, (current_date - p.opened_at::date)::int days,
  p.decision, s.name signer, p.closed_at::date::text closed from problems p join units u using (serial) left join people s on s.id = p.signed_by`;

export const people = () => q<Person>(`select * from people where role <> 'lead' order by role desc, name`);
export const steps = (t: Q = q) => t<Step>('select * from steps order by n');
export const problems = () => q<Problem>(`${PROBLEM} order by p.closed_at desc nulls first, p.opened_at, p.id`);
export const problem = async (id: string) => (await q<Problem>(`${PROBLEM} where p.id = $1`, [id]))[0];
export const log = (t: Q, who: string | null, what: string, ref: string, detail = {}) =>
  t('insert into audit (who, what, ref, detail) values ($1,$2,$3,$4)', [who, what, ref, JSON.stringify(detail)]);

export async function signer(t: Q, id: string, engineer = false) {
  const [p] = await t<Person>('select * from people where id = $1', [id]);
  if (!p) throw new Refused('unknown_person', 400);
  if (p.role === 'lead') throw new Refused('wrong_role', 403); // flight leads decide on flights, not on hardware
  if (engineer && p.role !== 'engineer') throw new Refused('engineer_only', 403);
  return p;
}
async function openProblem(t: Q, serial: string, kind: Problem['kind'], data: object, d: { draft: string; sources: Source[] }, lot: string | null = null) {
  const [{ id }] = await t<{ id: string }>(`insert into problems (id, serial, lot, kind, data, draft, sources)
    values ('P-' || nextval('problem_no'), $1,$2,$3,$4,$5,$6) returning id`, [serial, lot, kind, JSON.stringify(data), d.draft, JSON.stringify(d.sources)]);
  await log(t, null, 'problem.opened', serial, { id, kind });
  return id;
}

export async function record(serial: string, t: Q = q) {
  const [unit] = await t<Unit>(`select ${UNIT} from units u where serial = $1`, [serial]);
  if (!unit) return null;
  // One at a time: inside a transaction every query shares a connection.
  const all = await steps(t);
  const signed = await t<{ step: number; part: 'first' | 'second'; value: number | null; signer: string; signer_id: string; at: string }>(
    `select r.step, r.part, r.value, p.name signer, p.id signer_id, to_char(r.taken_at, 'YYYY-MM-DD') at from readings r join people p on p.id = r.signer where serial = $1 and pass order by step, part`, [serial]);
  const items = await t<Item>(`select i.id, i.parent_id, i.position, i.part, i.rev, i.lot, l.status lot_status, i.qty, p.name signer, i.deviation
    from items i join people p on p.id = i.signed_by join lots l on l.id = i.lot where serial = $1 order by i.id`, [serial]);
  const design = await t<{ position: string; part: string; rev: string }>('select position, part, rev from design where family = $1 order by sort', [unit.family]);
  const tests = await t<Test>(`select distinct on (kind) kind, points, result, pass, to_char(at, 'YYYY-MM-DD') at from tests where serial = $1 order by kind, tests.id desc`, [serial]);
  const issues = await t<Problem>(`${PROBLEM} where p.serial = $1 order by p.opened_at desc`, [serial]);
  const test = (k: TestKind) => tests.find(x => x.kind === k);
  const ok = (k: TestKind) => !!test(k) && (test(k)!.pass || issues.find(i => i.kind === k)?.decision === 'accept');
  const open = issues.filter(i => !i.decision), left = openSignatures(all, signed), top = items.filter(i => i.parent_id === null);
  const leakOk = ok('leak'), hotfireOk = ok('hotfire');
  const signatures = all.length + all.filter(s => s.second).length;
  const total = signatures + 2 + design.length;
  const have = signatures - left.length + +leakOk + +hotfireOk + top.length;
  return {
    unit, steps: all, signed, items, design, tests, issues, open, left, leakOk, hotfireOk, pack: { have, total },
    match: { ok: design.filter(d => top.some(i => i.position === d.position && i.part === d.part && i.rev === d.rev)).length, of: design.length },
    blockers: blockers({ stage: unit.stage, stopped: open.length > 0, steps: all, signed, leakOk, hotfireOk, fitted: top.length, positions: design.length }),
  };
}
export type Rec = NonNullable<Awaited<ReturnType<typeof record>>>;

export async function floor() {
  const units = await q<Unit & { problem: string | null; left: number }>(`select ${UNIT},
      (select p.id from problems p where p.serial = u.serial and p.decision is null order by opened_at limit 1) problem
    from units u where stage < 6 order by stage desc, due`);
  for (const u of units) if (u.stage === 5) { const r = (await record(u.serial))!; u.left = r.pack.total - r.pack.have; }
  return units;
}

export type Lot = { id: string; part: string; name: string; supplier: string; received: number; received_on: string; status: 'ok' | 'flagged' | 'held'; note: string | null; fitted: number };
const LOT = `select l.id, l.part, l.name, l.supplier, l.received, l.received_on::text, l.status, l.note,
  coalesce((select sum(qty) from items where lot = l.id), 0)::int fitted from lots l`;
export const lots = () => q<Lot>(`${LOT} order by array_position(array['held','flagged','ok'], l.status), l.id`);

/** Walk up the parts tree from every piece of the lot until it reaches a unit. */
export async function trace(id: string, t: Q = q) {
  const [lot] = await t<Lot>(`${LOT} where l.id = $1`, [id]);
  if (!lot) return null;
  const units = await t<{ serial: string; family: string; stage: number; days: number; qty: number; via: string | null }>(`
    with recursive up as (
      select id, parent_id, serial, position, qty, null::text via from items where lot = $1
      union all
      select p.id, p.parent_id, p.serial, p.position, up.qty, p.position from items p join up on p.id = up.parent_id
    )
    select u.serial, u.family, u.stage, (current_date - u.stage_since)::int days, sum(up.qty)::int qty, max(up.via) via
    from up join units u using (serial) where up.parent_id is null group by u.serial order by u.stage, u.serial desc`, [id]);
  const notices = await t<{ serial: string; body: string; signer: string | null }>(
    'select n.serial, n.body, p.name signer from notices n left join people p on p.id = n.signed_by where lot = $1 order by n.serial desc', [id]);
  return { lot, units, notices };
}

export async function holdLot(id: string, who: string) {
  return tx(async t => {
    const p = await signer(t, who);
    const [l] = await t<{ status: string }>('select status from lots where id = $1 for update', [id]);
    if (!l) throw new Refused('not_found', 404);
    if (l.status === 'held') throw new Refused('already_held');
    const { lot, units } = (await trace(id, t))!;
    await t(`update lots set status = 'held' where id = $1`, [id]);
    let stopped = 0, notices = 0;
    for (const u of units) {
      if (u.stage < 6) {
        const [dup] = await t(`select 1 from problems where serial = $1 and lot = $2 and decision is null`, [u.serial, id]);
        if (!dup) { await openProblem(t, u.serial, 'lot', { qty: u.qty }, lotDraft(u.serial, id, lot.name, u.qty, lot.note), id); stopped++; }
      } else {
        const [leak] = await t<{ result: number }>(`select result from tests where serial = $1 and kind = 'leak' order by id desc limit 1`, [u.serial]);
        await t('insert into notices (lot, serial, body) values ($1,$2,$3) on conflict do nothing', [id, u.serial, noticeBody(u.serial, u.family, id, lot.name, u.qty, leak?.result ?? null)]);
        notices++;
      }
    }
    await log(t, p.id, 'lot.held', id, { stopped, notices });
    return { stopped, notices };
  });
}
export async function signNotice(lot: string, serial: string, who: string) {
  return tx(async t => {
    const p = await signer(t, who, true);
    const done = await t('update notices set signed_by = $3, signed_at = now() where lot = $1 and serial = $2 and signed_by is null returning serial', [lot, serial, p.id]);
    if (!done.length) throw new Refused('already_signed');
    await log(t, p.id, 'notice.signed', serial, { lot });
  });
}

export type ReadingIn = { id: string; serial: string; step: number; part: 'first' | 'second'; value: number | null; signer: string; taken_at: string };
export async function addReading(r: ReadingIn) {
  return tx(async t => {
    // Lock the unit so two tablets cannot sign the same step at once.
    const [u] = await t<{ stage: number }>('select stage from units where serial = $1 for update', [r.serial]);
    if (!u) throw new Refused('not_found', 404);
    const [seen] = await t<{ pass: boolean }>('select pass from readings where id = $1', [r.id]);
    if (seen) return { pass: seen.pass, repeat: true }; // the tablet sent it twice
    const p = await signer(t, r.signer);
    if (u.stage > 5) throw new Refused('shipped');
    if ((await t('select 1 from problems where serial = $1 and decision is null', [r.serial])).length) throw new Refused('stopped');
    const s = (await steps(t)).find(x => x.n === r.step);
    if (!s) throw new Refused('not_found', 404);
    const signed = await t<{ step: number; part: string; signer: string; value: number | null }>('select step, part, signer, value from readings where serial = $1 and pass', [r.serial]);
    const first = signed.find(x => x.step === r.step && x.part === 'first');
    if (signed.some(x => x.step === r.step && x.part === r.part)) throw new Refused('already_signed');
    if (r.part === 'first' && Array.from({ length: r.step - 1 }, (_, i) => i + 1).some(n => !signed.some(x => x.step === n && x.part === 'first'))) throw new Refused('out_of_order');
    if (r.part === 'second') {
      if (!s.second || !first) throw new Refused('out_of_order');
      if (first.signer === p.id) throw new Refused('same_person');
    }
    if (s.measure && r.part === 'first' && r.value === null) throw new Refused('value_missing', 400);
    const value = !s.measure ? null : r.part === 'second' ? first!.value : r.value;
    const pass = inLimits(value, s.lo, s.hi);
    await t('insert into readings (id, serial, step, part, value, pass, signer, taken_at) values ($1,$2,$3,$4,$5,$6,$7,$8)', [r.id, r.serial, r.step, r.part, value, pass, p.id, r.taken_at]);
    await log(t, p.id, pass ? 'step.signed' : 'step.failed', r.serial, { step: r.step, part: r.part, value });
    const problem = pass ? undefined : await openProblem(t, r.serial, 'reading', { step: s.n, value, lo: s.lo, hi: s.hi, measure: s.measure }, readingDraft(r.serial, s, value!));
    return { pass, repeat: false, problem };
  });
}

export async function addTest(serial: string, kind: TestKind, points: Point[], who: string) {
  return tx(async t => {
    const p = await signer(t, who);
    const [u] = await t<{ stage: number }>('select stage from units where serial = $1 for update', [serial]);
    if (!u) throw new Refused('not_found', 404);
    if (u.stage !== (kind === 'leak' ? 3 : 4)) throw new Refused('wrong_stage');
    if ((await t('select 1 from problems where serial = $1 and decision is null', [serial])).length) throw new Refused('stopped');
    const j = judge(kind, points);
    await t('insert into tests (serial, kind, points, result, pass) values ($1,$2,$3,$4,$5)', [serial, kind, JSON.stringify(points), j.result, j.pass]);
    await log(t, p.id, j.pass ? 'test.passed' : 'test.failed', serial, { kind, result: j.result });
    const problem = j.pass ? undefined : await openProblem(t, serial, kind, { result: j.result }, testDraft(serial, kind, j.result));
    return { ...j, problem };
  });
}

export async function decide(id: string, decision: 'accept' | 'rework', who: string) {
  return tx(async t => {
    const p = await signer(t, who, true);
    const [x] = await t<{ serial: string; kind: string; lot: string | null; decision: string | null; status: string | null }>(
      'select p.serial, p.kind, p.lot, p.decision, l.status from problems p left join lots l on l.id = p.lot where p.id = $1 for update of p', [id]);
    if (!x) throw new Refused('not_found', 404);
    if (x.decision) throw new Refused('already_signed');
    await t('update problems set decision = $2, signed_by = $3, closed_at = now() where id = $1', [id, decision, p.id]);
    // An out-of-limit reading that is accepted becomes the signed value for that step.
    if (x.kind === 'reading' && decision === 'accept')
      await t(`update readings set pass = true where id = (select id from readings where serial = $1 and not pass order by received_at desc limit 1)`, [x.serial]);
    // Reworking a lot problem means fitting parts from a good lot of the same part.
    if (x.kind === 'lot' && decision === 'rework') {
      const [good] = await t<{ id: string }>(`${LOT.replace('select l.id,', 'select l.id, l.received - coalesce((select sum(qty) from items where lot = l.id), 0) spare,')}
        where l.status = 'ok' and l.part = (select part from lots where id = $1)
        and l.received - coalesce((select sum(qty) from items where lot = l.id), 0) >= (select sum(qty) from items where serial = $2 and lot = $1) order by l.received_on desc limit 1`, [x.lot, x.serial]);
      if (!good) throw new Refused('no_good_lot');
      await t('update items set lot = $1, signed_by = $2 where serial = $3 and lot = $4', [good.id, p.id, x.serial, x.lot]);
      await log(t, p.id, 'parts.replaced', x.serial, { from: x.lot, to: good.id });
    }
    await log(t, p.id, 'problem.signed', x.serial, { id, decision });
    return { serial: x.serial };
  });
}

export async function advance(serial: string, who: string) {
  return tx(async t => {
    const p = await signer(t, who);
    await t('select 1 from units where serial = $1 for update', [serial]);
    const r = await record(serial, t);
    if (!r) throw new Refused('not_found', 404);
    if (r.blockers.length) throw new Refused('blocked');
    await t('update units set stage = stage + 1, stage_since = current_date, kit_done = kit_total where serial = $1', [serial]);
    // Leaving the kit stage issues the tanks for welding; leaving weld issues the rest.
    if (r.unit.stage < 2) {
      await t(`insert into items (serial, position, part, rev, lot, qty, signed_by)
        select $1, d.position, d.part, d.rev, (select l.id from lots l where l.part = d.part and l.status = 'ok' order by received_on desc limit 1), 1, $2
        from design d where d.family = $3 and (d.position in ('oxidiser','fuel')) = $4 order by d.sort`, [serial, p.id, r.unit.family, r.unit.stage === 0]);
      if (r.unit.stage === 1) await t(`insert into items (serial, parent_id, position, part, rev, lot, qty, signed_by)
        select serial, id, 'seal', 'SL-9', 'A', (select id from lots where part = 'SL-9' and status = 'ok' order by received_on desc limit 1), $3, $2 from items where serial = $1 and position = 'valve'`,
        [serial, p.id, ({ 'Kea 5': 5, 'Tūī': 4 } as Record<string, number>)[r.unit.family] ?? 6]);
    }
    await log(t, p.id, 'unit.moved', serial, { to: r.unit.stage + 1 });
    return { stage: r.unit.stage + 1 };
  });
}
export const history = (ref: string) => q<{ at: string; who: string | null; what: string; detail: any }>(
  `select to_char(a.at, 'YYYY-MM-DD') at, p.name who, a.what, a.detail from audit a left join people p on p.id = a.who where ref = $1 order by a.id desc limit 12`, [ref]);
