import assert from 'node:assert/strict'; import { test } from 'node:test';
import { broke, DISTANCE, extreme, GRAPHS, height, LAND, speed, where } from '../lib/flight-path.ts'; import { FLIGHT_SECONDS as END } from '../lib/signals.ts';
test('the sample flight leaves the ground, peaks and comes home', () => {
  assert.equal(height(0), 0); assert.equal(height(END), 0); assert.ok(Math.abs(speed(END)) < 1e-9);
  for (let t = 0; t <= END; t++) { assert.ok(height(t) >= -1e-9 && height(t) <= 21.31, `height at ${t}`); assert.ok(speed(t) >= -1e-9 && speed(t) <= 3000.1, `speed at ${t}`); }
  const a = where(0), b = where(END); assert.ok(Math.hypot(a.e - b.e, a.n - b.n) < 1);
});
test('the track covers the distance the speed gives, and stays on the picture', () => {
  let km = 0; for (let t = 1; t <= END; t++) { const a = where(t - 1), b = where(t); km += Math.hypot(a.e - b.e, a.n - b.n); assert.ok(Math.abs(b.e) < LAND.w / 2 && Math.abs(b.n) < LAND.h / 2); }
  assert.ok(Math.abs(km - DISTANCE) / DISTANCE < 0.02, `${km} against ${DISTANCE}`);
});
test('only the radio went outside its limit', () => { assert.deepEqual(GRAPHS.filter(broke).map(g => g.id), ['avionics']); const x = extreme(GRAPHS.find(g => g.id === 'avionics')!); assert.equal(x.v, 0); assert.equal(x.t, 41); });
