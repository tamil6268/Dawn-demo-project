import test from 'node:test'; import assert from 'node:assert/strict';
import { inLimits, judge, parseCsv, openSignatures, blockers, type Point } from '../lib/rules.ts';
import { curve } from '../lib/seed.ts';
test('limits include both edges', () => { for (const [v, ok] of [[10.8, true], [13.2, true], [10.79, false], [13.21, false], [NaN, false]] as const) assert.equal(inLimits(v, 10.8, 13.2), ok); assert.equal(inLimits(null, 1, 2), false); assert.equal(inLimits(null, null, null), true); });
test('leak: at the limit passes, over fails, rising pressure fails', () => {
  assert.deepEqual(judge('leak', curve(0.1)), { result: 0.1, pass: true });
  assert.equal(judge('leak', curve(0.101)).pass, false);
  assert.equal(judge('leak', [[0, 24], [1, 24.5]]).pass, false);
});
test('hot fire uses the mean', () => assert.equal(judge('hotfire', [[0, 18.9], [1, 19.2]] as Point[]).pass, true));
test('csv: header, blank cells, order, length', () => {
  const ok = Array.from({ length: 12 }, (_, i) => `${i},24`).join('\n');
  assert.equal(parseCsv('minute,bar\r\n' + ok).length, 12); assert.equal(parseCsv(ok).length, 12);
  assert.throws(() => parseCsv(ok + '\n12,'), /line:13/); assert.throws(() => parseCsv('a,b\n' + ok + '\nx,1'), /line:14/);
  assert.throws(() => parseCsv(ok + '\n3,24'), /order/); assert.throws(() => parseCsv('1,2'), /short/); assert.throws(() => parseCsv(''), /short/);
});
test('second signatures and stage gates', () => {
  const s = (n: number, second = false) => ({ n, title_en: '', title_mi: '', measure: null, lo: null, hi: null, second });
  assert.deepEqual(openSignatures([s(1), s(2, true)], [{ step: 1, part: 'first' }, { step: 2, part: 'first' }]), [{ step: 2, part: 'second' }]);
  const base = { stopped: false, steps: [s(9, true)], signed: [{ step: 9, part: 'first' as const }], leakOk: true, hotfireOk: true, fitted: 6, positions: 6 };
  assert.deepEqual(blockers({ ...base, stage: 3 }), []);
  assert.deepEqual(blockers({ ...base, stage: 3, stopped: true, leakOk: false }), ['stopped', 'leak']);
  assert.ok(blockers({ ...base, stage: 5 }).includes('second:9'));
});
