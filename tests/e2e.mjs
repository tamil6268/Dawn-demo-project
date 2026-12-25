// Runs against production builds in real Chrome. Each suite gets its own server and database.
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import assert from 'node:assert/strict';
const shots = process.env.SHOTS || 'reports/shots'; mkdirSync(shots, { recursive: true });
const suites = {
  async floor({ page, go, shot }) {
    await go('/floor'); await page.getByText('Two of nine units are stopped').waitFor(); await shot('floor');
    await go('/lots/NB-2291'); await page.getByText('Lot NB-2291 is in six units. Two in orbit.').waitFor(); await page.waitForTimeout(2600); await shot('trace');
    await page.getByRole('button', { name: 'Hold the lot' }).click(); await page.getByText('This lot is on hold').waitFor();
    assert.equal(await page.locator('.notice').count(), 3); assert.equal(await page.locator('.notice option', { hasText: 'technician' }).count(), 0);
    await page.getByRole('button', { name: 'Sign notice' }).first().click(); await page.getByText('Signed by A. Moore').waitFor(); await shot('trace-held');
    await go('/floor'); await page.getByText('Three of nine units are stopped').waitFor();
    await go('/problems/P-1041'); await shot('problem'); await page.getByRole('button', { name: 'Rework' }).click(); await page.getByText('Rework, signed by A. Moore').waitFor();
    await go('/problems'); await page.getByRole('link', { name: /0151.*|P-1043|P-1044/ }).first().waitFor();
    for (const id of ['P-1043', 'P-1044']) { await go(`/problems/${id}`); await page.getByRole('button', { name: 'Rework' }).click(); await page.getByText('Rework, signed by').waitFor(); }
    await go('/units/0151'); await page.getByText('Leak test failed').first().waitFor();
    await page.setInputFiles('input[type=file]', { name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from('minute,bar\n0,24\n1,x\n') }); await page.getByText('Line 3 is not two numbers.').waitFor();
    await page.setInputFiles('input[type=file]', { name: 'ok.csv', mimeType: 'text/csv', buffer: Buffer.from('minute,bar\n' + Array.from({ length: 31 }, (_, i) => `${i},${(24 - i * 0.002).toFixed(3)}`).join('\n')) });
    await page.getByText('Leak test passed').first().waitFor(); await page.getByRole('button', { name: 'Move to hot fire' }).click(); await page.getByText('Leak test passed').first().waitFor(); await page.getByText('A passing hot fire.').waitFor();
    await go('/floor'); await page.getByText('Nothing is stopped').or(page.getByText('One of nine units is stopped')).waitFor();
  },
  async record({ page, go, shot, base }) {
    await go('/units/0147'); await page.waitForTimeout(2000); await shot('unit'); await page.getByText('DV-0031').waitFor(); await page.getByText('Second signature on step 9').waitFor({ state: 'detached' }).catch(() => {});
    await go('/units/0147/pack'); await page.getByText('Missing').first().waitFor(); await shot('pack');
    const pack = await (await fetch(base + '/api/units/0147/pack')).json(); assert.equal(pack.complete, false); assert.ok(!JSON.stringify(pack).includes('signer_id'));
    for (const [s, to] of [['nb-2291', '/lots/NB-2291'], ['147', '/units/0147'], ['Kea 7 / 0147', '/units/0147']]) { await go('/floor'); await page.getByRole('searchbox').fill(s); await page.keyboard.press('Enter'); await page.waitForURL(base + to); }
    const r404 = await page.goto(base + '/units/9999'); assert.equal(r404.status(), 404); await page.getByText('We have no record of that').waitFor(); assert.equal((await page.goto(base + '/nope')).status(), 404);
    await go('/mi/floor'); assert.equal(await page.locator('html').getAttribute('lang'), 'mi'); await shot('floor-mi'); await page.getByRole('link', { name: 'English' }).click(); await page.waitForURL(base + '/floor');
    const en = await fetch(base + '/en/floor', { redirect: 'manual' }); assert.equal(en.headers.get('location')?.replace(base, ''), '/floor');
    const post = (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: typeof b === 'string' ? b : JSON.stringify(b) });
    assert.equal((await post('/api/readings', '{bad')).status, 400); assert.equal((await post('/api/readings', { id: 1 })).status, 400);
    assert.equal((await post('/api/reset', { confirm: true }, { Origin: 'https://evil.example' })).status, 403); assert.equal((await post('/api/problems/P-1041', { decision: 'accept', signer: 'jv' })).status, 403);
    const rpc = async (method, params) => (await post('/api/mcp', { jsonrpc: '2.0', id: 1, method, params }, { Accept: 'application/json, text/event-stream' })).json();
    assert.equal((await rpc('tools/list', {})).result.tools.length, 3);
    const t = JSON.parse((await rpc('tools/call', { name: 'trace_lot', arguments: { lot: 'NB-2291' } })).result.content[0].text); assert.equal(t.units.length, 6);
    assert.equal((await rpc('tools/call', { name: 'unit_record', arguments: { serial: 'x' } })).result.isError, true);
    const m = await (await fetch(base + '/api/metrics')).text(); assert.match(m, /firstlight_problems_open 2\n/); assert.match(m, /firstlight_writes_total\{route="\/api\/readings",status="400"\} 2/);
  },
  async offline({ page, go, shot, ctx }) {
    await go('/bench'); await page.getByRole('link', { name: /0147/ }).click(); await page.getByRole('heading', { name: 'Tighten the feed valve fitting' }).waitFor(); await shot('bench-second');
    assert.equal(await page.locator('#signer option').count(), 4); await page.getByRole('button', { name: 'Second signature' }).click(); await page.getByRole('heading', { name: 'Record final dry mass' }).waitFor(); await page.getByText('Connected.').waitFor();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 40 && !(await caches.match(location.href)); i++) await new Promise(r => setTimeout(r, 200)); if (!(await caches.match(location.href))) throw new Error('page not cached'); });
    await ctx.setOffline(true); await page.reload(); await page.getByRole('heading', { name: 'Record final dry mass' }).waitFor();
    await page.getByLabel('Reading').fill('12.1'); await page.getByText('Inside the limit').waitFor(); await page.getByRole('button', { name: 'Sign step 10' }).click();
    await page.getByRole('heading', { name: 'Fit the protective covers' }).waitFor(); await page.getByText('Offline. 1 saved on this device.').waitFor(); await shot('bench-offline');
    await page.reload(); await page.getByText('Offline. 1 saved on this device.').waitFor(); await page.getByRole('heading', { name: 'Fit the protective covers' }).waitFor();
    await ctx.setOffline(false); await page.getByText('Connected.').waitFor({ timeout: 25000 });
    await go('/units/0147/pack'); await page.getByText('12.1 kg').waitFor();
    await go('/bench/0153'); await page.getByLabel('Reading').fill('80'); await page.getByText('Outside the limit').waitFor(); await shot('bench-bad'); await page.getByRole('button', { name: 'Report the problem' }).click();
    await page.getByRole('link', { name: 'See the problem' }).click(); await page.getByText('Step 3 read 80 ppm').waitFor(); await page.getByText('30.0 ppm above').waitFor();
    await page.getByRole('button', { name: 'Use as is' }).click(); await page.getByText('Use as is, signed by').waitFor(); await go('/bench/0153'); await page.getByRole('heading', { name: 'Tighten the thruster bracket' }).waitFor();
  },
  async phone({ page, go, shot }) {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const p of ['/', '/floor', '/lots', '/lots/NB-2291', '/units/0147', '/units/0147/pack', '/problems', '/problems/P-1042', '/bench', '/bench/0147', '/about', '/mi', '/mi/lots/NB-2291']) {
      await go(p); const w = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= 360, `${p} is ${w}px wide`);
      if (['/', '/floor', '/lots/NB-2291', '/units/0147', '/bench/0147'].includes(p)) { await page.waitForTimeout(700); await shot('phone' + (p.replace(/\W/g, '-')), true); }
    }
  },
  async home({ page, go, shot }) {
    for (const p of ['/', '/mi', '/about']) { await go(p); await page.waitForTimeout(2800); await shot('home' + p.replace(/\W/g, '-')); }
  },
};
const only = process.argv.slice(2), names = Object.keys(suites).filter(n => !only.length || only.includes(n));
const browser = await chromium.launch({ channel: 'chrome' });
const results = await Promise.all(names.map(async (name, i) => {
  const port = 4310 + i, base = `http://localhost:${port}`, errors = [], t0 = Date.now();
  const srv = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], { env: { ...process.env, DATABASE_URL: '' }, stdio: 'ignore' });
  try {
    for (let k = 0; ; k++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch {} if (k > 100) throw new Error('server did not start'); await new Promise(r => setTimeout(r, 250)); }
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|status of (404|400|409)/.test(m.text())) errors.push(m.text()); });
    const api = { page, ctx, base, go: p => page.goto(base + p, { waitUntil: 'load' }), shot: (n, full = false) => page.screenshot({ path: `${shots}/${n}.png`, fullPage: full }) };
    try { await suites[name](api); } catch (e) { await page.screenshot({ path: `${shots}/FAIL-${name}.png` }).catch(() => {}); throw new Error(`${e.message.split('\n').slice(0, 4).join(' ')} at ${page.url()} ${e.stack.match(/e2e\.mjs:\d+/)?.[0] ?? ''}`); }
    assert.deepEqual(errors, []); return `ok   ${name} ${Date.now() - t0} ms`;
  } catch (e) { return `FAIL ${name}: ${e.message}`; } finally { srv.kill(); }
}));
await browser.close(); console.log(results.join('\n')); process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
