import test, { beforeEach } from 'node:test'; import assert from 'node:assert/strict';
import { reset, q } from '../lib/db.ts'; import * as f from '../lib/fly.ts'; import * as s from '../lib/store.ts';
import { flightBlockers, lastFlight, lifeAhead, phaseStates } from '../lib/rules.ts';
beforeEach(reset);
const refused = (code: string) => (e: any) => e.code === code;
const check = (id: string, o: Partial<f.CheckIn> = {}): f.CheckIn => ({ id: crypto.randomUUID(), flight: 66, check: id, ok: true, value: null, signer: 'jv', taken_at: new Date().toISOString(), ...o });
const mid = (c: f.Check) => (c.measure ? (c.lo! + c.hi!) / 2 : null);
async function finish() {
  const t = await f.turnaround();
  for (const p of t.problems) await f.decideSnag(p.id, 'repaired', 'am');
  for (const c of t.open) await f.addCheck(check(c.id, { flight: t.flight, value: mid(c) }));
}
const clear = async () => { await finish(); await f.signFlight('am'); await f.signFlight('rt'); };

test('part life: last flight, first over, and a planned change', () => {
  const ig = { id: 'igniter', used: 19, lim: 20, plan_after: null };
  assert.equal(lastFlight(ig, 66), 66);
  assert.deepEqual(lifeAhead(ig, 66, 3).map(c => [c.used, c.state]), [[20, 'ok'], [21, 'first'], [22, 'over']]);
  assert.deepEqual(lifeAhead({ ...ig, plan_after: 66 }, 66, 3).map(c => [c.used, c.state]), [[20, 'ok'], [1, 'new'], [2, 'ok']]);
});
test('blockers: a part at its limit stops the next flight, one flight left does not', () => {
  const base = { status: 'open', late: false, openChecks: 0, problems: [] };
  assert.deepEqual(flightBlockers({ ...base, parts: [{ id: 'a', used: 19, lim: 20, plan_after: null }] }), []);
  assert.deepEqual(flightBlockers({ ...base, parts: [{ id: 'a', used: 20, lim: 20, plan_after: null }] }), ['part:a']);
  assert.deepEqual(flightBlockers({ status: 'nogo', late: true, openChecks: 2, problems: ['F-1'], parts: [] }), ['nogo', 'late', 'checks:2', 'problem:F-1']);
});
test('plan: a phase that runs past its time says by how much', () => {
  const p = phaseStates(106, { safe: true }); assert.deepEqual(p.map(x => x.state), ['done', 'now', 'now', 'todo', 'todo']); assert.equal(p[1].over, 6);
});
test('sample flight: 22 checks, 8 open, one problem, clock at 2 h 14 min', async () => {
  const t = await f.turnaround();
  assert.deepEqual([t.flight, t.checks.length, t.open.length, t.problems.length, t.minutesLeft, t.work], [66, 22, 8, 1, 134, 50]);
  assert.deepEqual(t.blockers, ['checks:8', 'problem:F-12']);
});
test('nobody can sign while something is open, and it takes both roles', async () => {
  await assert.rejects(f.signFlight('am'), refused('not_ready'));
  await finish();
  await assert.rejects(f.signFlight('jv'), refused('wrong_role'));
  assert.deepEqual(await f.signFlight('am'), { go: false });
  await assert.rejects(f.signFlight('am'), refused('already_signed')); await assert.rejects(f.signFlight('tw'), refused('already_signed'));
  assert.equal((await f.turnaround()).status, 'open');
  assert.deepEqual(await f.signFlight('rt'), { go: true }); assert.equal((await f.turnaround()).status, 'go');
  await assert.rejects(f.signFlight('hb'), refused('locked')); await assert.rejects(f.addCheck(check('nozzle')), refused('locked')); await assert.rejects(f.partAction('igniter', 'change', 'jv'), refused('locked'));
});
test('one person cannot hold both signatures, even in the database', async () => {
  await q(`insert into signoffs (flight, role, person) values (66, 'engineer', 'am')`);
  await assert.rejects(q(`insert into signoffs (flight, role, person) values (66, 'lead', 'am')`));
});
test('damage found after Go is accepted and takes the Go back', async () => {
  await clear(); const r = await f.addCheck(check('nozzle', { ok: false })); assert.equal(r.pass, false); assert.equal((r as any).problem, 'F-13');
  const t = await f.turnaround(); assert.equal(t.status, 'open'); assert.equal(t.signoffs.length, 0); assert.deepEqual(t.blockers, ['checks:1', 'problem:F-13']);
});
test('damage on a measured check needs no reading, and none is invented', async () => {
  await clear(); await f.addCheck(check('mount-bolts', { ok: false })); const s = (await f.turnaround()).problems[0]; assert.equal(s.data.value, null); assert.ok(s.draft.includes('did not pass'));
});
test('damage after one signature removes that signature', async () => {
  await finish(); await f.signFlight('am'); await f.addCheck(check('skins', { ok: false })); assert.equal((await f.turnaround()).signoffs.length, 0);
});
test('repair means the check is repeated, accept signs it', async () => {
  await assert.rejects(f.addCheck(check('radio-link')), refused('check_stopped')); await assert.rejects(f.decideSnag('F-12', 'repaired', 'jv'), refused('engineer_only'));
  await f.decideSnag('F-12', 'repaired', 'am'); assert.ok((await f.turnaround()).open.some(c => c.id === 'radio-link')); assert.equal((await f.addCheck(check('radio-link'))).pass, true);
  await assert.rejects(f.decideSnag('F-12', 'accept', 'am'), refused('already_signed'));
  await f.addCheck(check('tyres', { ok: false })); await f.decideSnag('F-13', 'accept', 'am'); assert.ok(!(await f.turnaround()).open.some(c => c.id === 'tyres'));
});
test('a reading is judged by the server, and a resend is not a second check', async () => {
  await assert.rejects(f.addCheck(check('brake-pin')), refused('value_missing'));
  const bad = check('brake-pin', { value: 1.4, ok: true }); assert.equal((await f.addCheck(bad)).pass, false); assert.equal((await f.addCheck(bad)).repeat, true); assert.equal((await f.turnaround()).problems.length, 2);
  await assert.rejects(f.addCheck(check('tyres', { flight: 65 })), refused('flight_gone'));
});
test('two tablets signing one check at once: one wins', async () => {
  const r = await Promise.allSettled([f.addCheck(check('tyres')), f.addCheck(check('tyres', { signer: 'sk' }))]); assert.equal(r.filter(x => x.status === 'fulfilled').length, 1);
});
test('fitting a spare: needs stock, resets life, opens its checks again', async () => {
  await assert.rejects(f.partAction('tyres', 'change', 'jv'), refused('no_spare')); await assert.rejects(f.partAction('tyres', 'plan', 'jv'), refused('no_spare')); await assert.rejects(f.partAction('tyres', 'receive', 'jv'), refused('not_ordered'));
  await f.partAction('tyres', 'order', 'jv'); await f.partAction('tyres', 'receive', 'jv');
  await f.addCheck(check('tyres', { ok: false })); await f.decideSnag('F-13', 'replaced', 'am');
  const t = await f.turnaround(), ty = t.parts.find(p => p.id === 'tyres')!; assert.deepEqual([ty.used, ty.spares], [0, 0]); assert.ok(t.open.some(c => c.id === 'tyres'));
  await f.partAction('igniter', 'change', 'jv'); assert.ok((await f.turnaround()).open.some(c => c.id === 'igniter-spark'));
});
test('landing adds a flight to every part, and a used-up part stops the next one', async () => {
  await assert.rejects(f.landed('rt'), refused('not_cleared')); await f.partAction('igniter', 'plan', 'jv'); await clear();
  await assert.rejects(f.landed('am'), refused('lead_only')); assert.deepEqual(await f.landed('rt'), { flight: 67 });
  let t = await f.turnaround(); assert.equal(t.open.length, 22); assert.ok(t.blockers.includes('part:igniter')); assert.equal(t.parts.find(p => p.id === 'tyres')!.used, 12);
  await finish(); await assert.rejects(f.signFlight('am'), refused('not_ready'));
  await f.partAction('igniter', 'change', 'jv'); await finish(); await f.signFlight('tw'); assert.deepEqual(await f.signFlight('hb'), { go: true });
});
test('no-go at any time, then a new time keeps the signed checks', async () => {
  await assert.rejects(f.noGo('jv', 'weather'), refused('wrong_role')); await assert.rejects(f.retime('rt'), refused('not_late'));
  await clear(); await f.noGo('rt', 'weather'); let t = await f.turnaround(); assert.equal(t.status, 'nogo'); assert.equal(t.signoffs.length, 0); await assert.rejects(f.signFlight('am'), refused('not_ready'));
  await assert.rejects(f.retime('am'), refused('lead_only')); await f.retime('hb'); t = await f.turnaround(); assert.deepEqual([t.status, t.open.length, t.minutesLeft], ['open', 0, 240]);
});
test('a missed slot blocks the Go until it is moved', async () => {
  await finish(); await q(`update turnarounds set departs_at = now() - interval '5 minutes'`); assert.deepEqual((await f.turnaround()).blockers, ['late']); await assert.rejects(f.signFlight('am'), refused('not_ready')); await f.retime('rt'); assert.deepEqual((await f.turnaround()).blockers, []);
});
test('flight leads cannot sign hardware work', async () => {
  assert.ok((await s.people()).every(p => p.role !== 'lead')); await assert.rejects(f.addCheck(check('tyres', { signer: 'rt' })), refused('wrong_role')); await assert.rejects(s.decide('P-1041', 'accept', 'rt'), refused('wrong_role'));
});
