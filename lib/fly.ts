import { q, tx, type Q } from './db.ts';
import { checkDraft } from './drafts.ts';
import { FIX_MINUTES, flightBlockers, inLimits, lastFlight, TURN_MINUTES, type Zone } from './rules.ts';
import { log, Refused, signer, type Person } from './store.ts';

export type Check = { id: string; zone: Zone; title_en: string; title_mi: string; ask_en: string; kind: 'look' | 'test' | 'measure'; minutes: number; measure: string | null; lo: number | null; hi: number | null; part: string | null; signer: string | null; value: number | null; snag: string | null };
export type Part = { id: string; name_en: string; name_mi: string; used: number; lim: number; spares: number; spare_lot: string | null; change_minutes: number; plan_after: number | null; ordered: string | null };
export type Snag = { id: string; check_id: string; zone: Zone; title_en: string; title_mi: string; part: string | null; measure: string | null; data: any; draft: string; decision: 'repaired' | 'replaced' | 'accept' | null; signer: string | null };
type Turn = { flight: number; vehicle: string; status: 'open' | 'go' | 'nogo' | 'flown'; reason: string | null; starts: number; departs: number; now: number };

// Untouched sample data has no stored times: it always reads 106 minutes in, 134 to go.
const START = `coalesce(starts_at, now() - interval '106 minutes')`, DEPART = `coalesce(departs_at, now() + interval '134 minutes')`;
const ms = (e: string) => `(extract(epoch from ${e}) * 1000)::float8`;
const current = async (t: Q) => (await t<Turn>(`select flight, vehicle, status, reason, ${ms(START)} starts, ${ms(DEPART)} departs, ${ms('now()')} now from turnarounds order by flight desc limit 1`))[0];
const PART = 'select id, name_en, name_mi, used, lim, spares, spare_lot, change_minutes, plan_after, ordered_on::text ordered from life_parts';

export const crew = (role?: Person['role']) => q<Person>(`select * from people where $1::text is null or role = $1 order by role, name`, [role ?? null]);

export async function turnaround(t: Q = q) {
  const turn = await current(t);
  const checks = await t<Check>(`select c.id, c.zone, c.title_en, c.title_mi, c.ask_en, c.kind, c.minutes, c.measure, c.lo, c.hi, c.part, p.name signer, r.value, s.id snag
    from checks c left join check_runs r on r.check_id = c.id and r.flight = $1 and r.ok and not r.void left join people p on p.id = r.signer
    left join snags s on s.check_id = c.id and s.flight = $1 and s.decision is null order by c.sort`, [turn.flight]);
  const snags = await t<Snag>(`select s.id, s.check_id, c.zone, c.title_en, c.title_mi, c.part, c.measure, s.data, s.draft, s.decision, p.name signer
    from snags s join checks c on c.id = s.check_id left join people p on p.id = s.signed_by where s.flight = $1 order by s.opened_at desc, s.id`, [turn.flight]);
  const parts = await t<Part>(`${PART} order by lim - used, id`);
  const signoffs = await t<{ role: 'engineer' | 'lead'; name: string; at: number }>(`select s.role, p.name, ${ms('s.at')} at from signoffs s join people p on p.id = s.person where flight = $1 order by s.role`, [turn.flight]);
  const open = checks.filter(c => !c.signer), problems = snags.filter(s => !s.decision), late = turn.status !== 'go' && turn.now > turn.departs;
  return {
    ...turn, checks, snags, parts, signoffs, open, problems, late, minutesLeft: Math.round((turn.departs - turn.now) / 60_000), elapsed: (turn.now - turn.starts) / 60_000,
    work: open.filter(c => !c.snag).reduce((s, c) => s + c.minutes, 0) + problems.length * FIX_MINUTES,
    blockers: flightBlockers({ status: turn.status, late, openChecks: open.length, problems: problems.map(p => p.id), parts }),
  };
}
export type Turnaround = Awaited<ReturnType<typeof turnaround>>;

/** Every change to a flight goes through here, one at a time. */
const change = <T>(fn: (t: Q, turn: Turn) => Promise<T>) => tx(async t => {
  await t('select pg_advisory_xact_lock(771205)');
  const turn = await current(t);
  await t(`update turnarounds set starts_at = ${START}, departs_at = ${DEPART} where flight = $1`, [turn.flight]);
  return fn(t, turn);
});
const ref = (t: Turn) => `flight-${t.flight}`;
/** Anything new about the vehicle takes back signatures given before it was known. */
async function unsettle(t: Q, turn: Turn) {
  const gone = await t('delete from signoffs where flight = $1 returning role', [turn.flight]);
  if (turn.status === 'go') await t(`update turnarounds set status = 'open' where flight = $1`, [turn.flight]);
  if (gone.length) await log(t, null, 'go.withdrawn', ref(turn));
}

export type CheckIn = { id: string; flight: number; check: string; ok: boolean; value: number | null; signer: string; taken_at: string };
export const addCheck = (r: CheckIn) => change(async (t, turn) => {
  const [seen] = await t<{ ok: boolean }>('select ok from check_runs where id = $1', [r.id]);
  if (seen) return { pass: seen.ok, repeat: true }; // the tablet sent it twice
  const p = await signer(t, r.signer);
  if (r.flight !== turn.flight) throw new Refused('flight_gone');
  const [c] = await t<Check>('select * from checks where id = $1', [r.check]);
  if (!c) throw new Refused('not_found', 404);
  if (c.measure && r.value === null && r.ok) throw new Refused('value_missing', 400);
  const value = c.measure ? r.value : null, pass = c.measure && value !== null ? inLimits(value, c.lo, c.hi) : r.ok;
  const [snag] = await t<{ id: string }>('select id from snags where flight = $1 and check_id = $2 and decision is null', [turn.flight, c.id]);
  if (pass) {
    if (turn.status === 'go') throw new Refused('locked');
    if (snag) throw new Refused('check_stopped');
    if ((await t('select 1 from check_runs where flight = $1 and check_id = $2 and ok and not void', [turn.flight, c.id])).length) throw new Refused('already_signed');
  }
  // Damage is always accepted, even after a signature or a Go. It is the one thing that must never be turned away.
  else await t('update check_runs set void = true where flight = $1 and check_id = $2 and ok', [turn.flight, c.id]);
  await t('insert into check_runs (id, flight, check_id, ok, value, signer, taken_at) values ($1,$2,$3,$4,$5,$6,$7)', [r.id, turn.flight, c.id, pass, value, p.id, r.taken_at]);
  await log(t, p.id, pass ? 'check.signed' : 'check.failed', ref(turn), { check: c.title_en, value });
  if (pass) return { pass, repeat: false };
  let problem = snag?.id;
  if (!problem) {
    const [part] = c.part ? await t<Part>(`${PART} where id = $1`, [c.part]) : [];
    [{ id: problem }] = await t<{ id: string }>(`insert into snags (id, flight, check_id, data, draft) values ('F-' || nextval('snag_no'), $1, $2, $3, $4) returning id`,
      [turn.flight, c.id, JSON.stringify({ value }), checkDraft(c, value, part ?? null, turn.flight - 1)]);
    await log(t, null, 'snag.opened', ref(turn), { id: problem, check: c.title_en });
  }
  await unsettle(t, turn);
  return { pass, repeat: false, problem };
});

async function fitSpare(t: Q, turn: Turn, id: string, who: string) {
  const [p] = await t<Part>(`${PART} where id = $1`, [id]);
  if (!p) throw new Refused('not_found', 404);
  if (turn.status === 'go') throw new Refused('locked');
  if (!p.spares) throw new Refused('no_spare');
  await t('update life_parts set used = 0, spares = spares - 1, plan_after = null where id = $1', [id]);
  // A new part has not been checked, so its checks open again.
  await t('update check_runs set void = true where flight = $1 and ok and check_id in (select id from checks where part = $2)', [turn.flight, id]);
  await unsettle(t, turn);
  await log(t, who, 'part.changed', ref(turn), { part: p.name_en, lot: p.spare_lot });
}
export const decideSnag = (id: string, decision: 'repaired' | 'replaced' | 'accept', who: string) => change(async (t, turn) => {
  const p = await signer(t, who, true);
  const [s] = await t<{ flight: number; check_id: string; decision: string | null; part: string | null; data: any }>('select s.flight, s.check_id, s.decision, s.data, c.part from snags s join checks c on c.id = s.check_id where s.id = $1', [id]);
  if (!s) throw new Refused('not_found', 404);
  if (s.decision) throw new Refused('already_signed');
  if (s.flight !== turn.flight) throw new Refused('flight_gone');
  if (decision === 'replaced') { if (!s.part) throw new Refused('bad_input', 400); await fitSpare(t, turn, s.part, p.id); }
  await t('update snags set decision = $2, signed_by = $3, closed_at = now() where id = $1', [id, decision, p.id]);
  // Accepting it as it is signs the check. After a repair the check has to be repeated.
  if (decision === 'accept') await t('insert into check_runs (id, flight, check_id, ok, value, signer, taken_at) values ($1,$2,$3,true,$4,$5,now())', [crypto.randomUUID(), turn.flight, s.check_id, s.data.value ?? null, p.id]);
  await log(t, p.id, 'snag.signed', ref(turn), { id });
});

export const signFlight = (who: string) => change(async (t, turn) => {
  const [p] = await t<Person>('select * from people where id = $1', [who]);
  if (!p) throw new Refused('unknown_person', 400);
  if (p.role === 'technician') throw new Refused('wrong_role', 403);
  if (turn.status === 'go' || turn.status === 'flown') throw new Refused('locked');
  if ((await turnaround(t)).blockers.length) throw new Refused('not_ready');
  const had = await t<{ role: string; person: string }>('select role, person from signoffs where flight = $1', [turn.flight]);
  if (had.some(s => s.role === p.role)) throw new Refused('already_signed');
  if (had.some(s => s.person === p.id)) throw new Refused('same_person');
  await t('insert into signoffs (flight, role, person) values ($1,$2,$3)', [turn.flight, p.role, p.id]);
  await log(t, p.id, 'go.signed', ref(turn));
  const go = had.length === 1;
  if (go) { await t(`update turnarounds set status = 'go' where flight = $1`, [turn.flight]); await log(t, null, 'go.given', ref(turn), { flight: turn.flight }); }
  return { go };
});
async function leader(t: Q, who: string) {
  const [p] = await t<Person>('select * from people where id = $1', [who]);
  if (!p) throw new Refused('unknown_person', 400);
  if (p.role !== 'lead') throw new Refused('lead_only', 403);
  return p;
}
export const noGo = (who: string, reason: 'weather' | 'vehicle' | 'crew') => change(async (t, turn) => {
  const [p] = await t<Person>('select * from people where id = $1', [who]);
  if (!p) throw new Refused('unknown_person', 400);
  if (p.role === 'technician') throw new Refused('wrong_role', 403);
  if (turn.status === 'nogo') throw new Refused('already_signed');
  await t('delete from signoffs where flight = $1', [turn.flight]);
  await t(`update turnarounds set status = 'nogo', reason = $2 where flight = $1`, [turn.flight, reason]);
  await log(t, p.id, 'go.refused', ref(turn), { reason });
});
/** After a no-go or a missed slot, the flight lead sets a new time. Signed checks stand, because the vehicle has not flown. */
export const retime = (who: string) => change(async (t, turn) => {
  const p = await leader(t, who);
  if (turn.status !== 'nogo' && !(turn.status === 'open' && turn.now > turn.departs)) throw new Refused('not_late');
  await t('delete from signoffs where flight = $1', [turn.flight]);
  await t(`update turnarounds set status = 'open', reason = null, starts_at = now(), departs_at = now() + make_interval(mins => $2) where flight = $1`, [turn.flight, TURN_MINUTES]);
  await log(t, p.id, 'flight.moved', ref(turn));
});
/** The vehicle is back. Every part has one more flight on it, and every check starts again. */
export const landed = (who: string) => change(async (t, turn) => {
  const p = await leader(t, who);
  if (turn.status !== 'go') throw new Refused('not_cleared');
  await t(`update turnarounds set status = 'flown' where flight = $1`, [turn.flight]);
  await t('update life_parts set used = used + 1');
  await t(`insert into turnarounds (flight, vehicle, starts_at, departs_at) values ($1, $2, now(), now() + make_interval(mins => $3))`, [turn.flight + 1, turn.vehicle, TURN_MINUTES]);
  await log(t, p.id, 'flight.landed', `flight-${turn.flight + 1}`, { flight: turn.flight });
  return { flight: turn.flight + 1 };
});

export const partAction = (id: string, action: 'plan' | 'order' | 'receive' | 'change', who: string) => change(async (t, turn) => {
  const p = await signer(t, who);
  if (action === 'change') return fitSpare(t, turn, id, p.id);
  const [x] = await t<Part>(`${PART} where id = $1`, [id]);
  if (!x) throw new Refused('not_found', 404);
  if (action === 'plan') {
    if (!x.spares) throw new Refused('no_spare');
    if (x.plan_after !== null) throw new Refused('already_signed');
    await t('update life_parts set plan_after = $2 where id = $1', [id, lastFlight(x, turn.flight)]);
  } else if (action === 'order') {
    if (x.ordered) throw new Refused('already_signed');
    await t('update life_parts set ordered_on = current_date where id = $1', [id]);
  } else {
    if (!x.ordered) throw new Refused('not_ordered');
    await t(`update life_parts set ordered_on = null, spares = spares + 1, spare_lot = coalesce(spare_lot, upper(left(id, 2)) || '-' || to_char(current_date, 'MMDD')) where id = $1`, [id]);
  }
  await log(t, p.id, `part.${action}`, ref(turn), { part: x.name_en });
});
