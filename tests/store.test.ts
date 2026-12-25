import test, { beforeEach } from 'node:test'; import assert from 'node:assert/strict';
import { reset, q } from '../lib/db.ts'; import { curve, thrust } from '../lib/seed.ts';
import * as s from '../lib/store.ts';
beforeEach(reset);
const refused = (code: string) => (e: any) => e.code === code;
const read = (o: Partial<s.ReadingIn> = {}): s.ReadingIn => ({ id: crypto.randomUUID(), serial: '0147', step: 10, part: 'first', value: 12, signer: 'jv', taken_at: new Date().toISOString(), ...o });

test('lot trace walks seal to valve to unit and the counts add up', async () => {
  const t = (await s.trace('NB-2291'))!;
  assert.equal(t.units.length, 6); assert.equal(t.units.reduce((a, u) => a + u.qty, 0), 31); assert.equal(t.lot.fitted, 31);
  assert.equal(t.units.filter(u => u.stage === 7).length, 2); assert.ok(t.units.every(u => u.via === 'valve'));
  assert.equal(await s.trace('nope'), null);
});
test('no lot has more fitted than received', async () => { for (const l of await s.lots()) assert.ok(l.fitted <= l.received, l.id); });
test('sample units are consistent with the stage gates', async () => {
  const f = await s.floor(); assert.equal(f.length, 9); assert.equal(f.filter(u => u.problem).length, 2);
  const r = (await s.record('0147'))!; assert.deepEqual(r.match, { ok: 5, of: 6 }); assert.equal(f.find(u => u.serial === '0149')!.left, 2);
  for (const u of ['0144', '0131', '0079']) { const x = (await s.record(u))!; assert.equal(x.pack.have, x.pack.total, u); }
});
test('holding a lot stops floor units once and drafts notices', async () => {
  assert.deepEqual(await s.holdLot('NB-2291', 'jv'), { stopped: 2, notices: 3 });
  await assert.rejects(s.holdLot('NB-2291', 'jv'), refused('already_held'));
  assert.equal((await s.floor()).filter(u => u.problem).length, 3);
  await assert.rejects(s.signNotice('NB-2291', '0131', 'jv'), refused('engineer_only'));
  await s.signNotice('NB-2291', '0131', 'am'); await assert.rejects(s.signNotice('NB-2291', '0131', 'am'), refused('already_signed'));
});
test('a bad reading stops the unit, a resend does not duplicate it', async () => {
  const bad = read({ value: 99 }), a = await s.addReading(bad); assert.equal(a.pass, false); assert.ok(a.problem);
  assert.equal((await s.addReading(bad)).repeat, true);
  assert.equal((await s.record('0147'))!.open.length, 1);
  await assert.rejects(s.addReading(read()), refused('stopped'));
  await assert.rejects(s.decide(a.problem!, 'rework', 'jv'), refused('engineer_only'));
  await s.decide(a.problem!, 'rework', 'am'); assert.equal((await s.addReading(read())).pass, true);
});
test('second signature needs a different person, steps go in order', async () => {
  const first = (await s.record('0147'))!.signed.find(x => x.step === 9)!;
  await assert.rejects(s.addReading(read({ step: 9, part: 'second', signer: first.signer_id })), refused('same_person'));
  await assert.rejects(s.addReading(read({ step: 11 })), refused('out_of_order'));
  await assert.rejects(s.addReading(read({ value: null })), refused('value_missing'));
  assert.equal((await s.addReading(read({ step: 9, part: 'second', signer: 'am' }))).pass, true);
});
test('two tablets signing one step at once: one wins', async () => {
  const r = await Promise.allSettled([s.addReading(read()), s.addReading(read({ signer: 'sk' }))]);
  assert.equal(r.filter(x => x.status === 'fulfilled').length, 1);
});
test('failed leak: rework, repeat, move on', async () => {
  await assert.rejects(s.addTest('0151', 'leak', curve(0.05), 'jv'), refused('stopped'));
  await s.decide('P-1041', 'rework', 'tw'); await assert.rejects(s.advance('0151', 'jv'), refused('blocked'));
  await s.addTest('0151', 'leak', curve(0.05), 'jv'); assert.deepEqual(await s.advance('0151', 'jv'), { stage: 4 });
  await assert.rejects(s.addTest('0151', 'leak', curve(0.05), 'jv'), refused('wrong_stage'));
});
test('reworking a lot problem swaps the seals and removes the unit from the trace', async () => {
  await s.decide('P-1042', 'rework', 'am'); assert.ok(!(await s.trace('NB-2291'))!.units.some(u => u.serial === '0088'));
});
test('a new unit can be built all the way to shipped', async () => {
  const sign = async (n: number, value: number | null = null) => { await s.addReading(read({ serial: '0155', step: n, value })); };
  await sign(1); await s.advance('0155', 'jv'); await sign(2); await sign(3, 20); await s.advance('0155', 'jv');
  for (const [n, v] of [[4, 6], [5, 9], [6, 9], [7, 50], [8, 1], [9, 12]]) await sign(n, v);
  await s.advance('0155', 'jv'); await s.addTest('0155', 'leak', curve(0.04), 'jv'); await s.advance('0155', 'jv');
  await s.addTest('0155', 'hotfire', thrust(20), 'jv'); await sign(10, 12); await sign(11); await s.advance('0155', 'jv'); await sign(12);
  await assert.rejects(s.advance('0155', 'jv'), refused('blocked'));
  for (const step of [9, 12]) await s.addReading(read({ serial: '0155', step, part: 'second', signer: 'sk', value: null }));
  assert.deepEqual(await s.advance('0155', 'jv'), { stage: 6 });
  const r = (await s.record('0155'))!; assert.equal(r.pack.have, r.pack.total); assert.equal(r.match.ok, 6);
});
test('audit rows cannot be edited', async () => { await assert.rejects(q('update audit set who = null')); await assert.rejects(q('delete from audit')); });
