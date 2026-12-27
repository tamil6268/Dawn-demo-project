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
  async control({ page, go, shot, base }) {
    await go('/control'); await page.getByRole('heading', { name: 'Two of five units in orbit carry suspect parts' }).waitFor(); await page.waitForTimeout(2500); await shot('control');
    const lat = () => page.locator('.or .full dd').first().innerText(); const a = await lat(); assert.match(a, /°/); await page.waitForTimeout(1500); assert.notEqual(await lat(), a, 'the unit moves');
    await page.getByRole('button', { name: /Kea 7 \/ 0118/ }).click(); await page.locator('.or h2', { hasText: '0118' }).waitFor(); await page.getByRole('button', { name: 'Map', exact: true }).click(); await page.waitForTimeout(400); await shot('control-map');
    await page.getByText('See the numbers').click(); assert.ok(await page.locator('.ob tbody tr').count() > 10); await page.locator('.gr i:not(.past)').nth(3).hover(); await page.locator('.hov').waitFor();
    await page.getByRole('link', { name: 'Ready to fly' }).click(); await page.locator('.jet .cv canvas').waitFor(); await page.goBack(); await page.locator('.or h2').waitFor(); // leaving the globe must not throw
    await go('/control/analytics'); await page.getByRole('heading', { name: '15 of 16 unit tests passed' }).waitFor(); assert.equal(await page.locator('.bars:not(.dots) .bad').count(), 1); await page.locator('.sb i').first().hover(); await page.locator('.hov').waitFor(); await shot('analytics');
    await go('/control/parts'); await page.locator('.mr h2', { hasText: 'Seat seals' }).waitFor(); await page.locator('.cv canvas').waitFor(); await page.waitForTimeout(1500); await shot('parts'); await page.getByRole('button', { name: /Thruster/ }).click(); await page.locator('.mr').getByText('TI-0418').waitFor(); await page.getByRole('button', { name: 'Drawing' }).click(); await page.waitForTimeout(500); await shot('parts-drawing');
    await page.getByRole('combobox').selectOption('0147'); await page.waitForURL(base + '/control/parts/0147'); await page.getByRole('button', { name: /Feed valve/ }).click(); await page.getByText('DV-0031').waitFor();
    assert.equal((await page.goto(base + '/control/parts/9999')).status(), 404); await go('/mi/control'); await page.getByRole('heading', { level: 1 }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 }); await go('/control/parts'); await page.locator('.poster').waitFor(); assert.equal(await page.locator('.cv canvas').count(), 0, 'a phone waits for a tap'); await page.getByRole('button', { name: 'Turn it in 3D' }).click(); await page.locator('.cv canvas').waitFor();
  },
  async jet({ page, go, shot }) {
    await go('/turnaround'); await page.locator('.jet .cv canvas').waitFor(); await page.locator('.hud.lost').waitFor(); assert.equal(await page.locator('.g1').count(), 8); assert.equal(await page.locator('.mtr li').count() > 8, true); assert.ok((await page.locator('.mtr li i i').first().boundingBox()).width > 20, 'the bars are drawn');
    await page.locator('.jet').getByRole('button', { name: /^Engine/ }).click(); await page.getByRole('heading', { name: 'Engine: 2 of 5 signed' }).waitFor(); await page.getByRole('button', { name: 'Inside', exact: true }).click(); await page.waitForTimeout(600); await shot('jet-inside');
    const time = () => page.locator('.hud [data-t]').innerText(); await page.locator('.gp').nth(2).scrollIntoViewIfNeeded(); const b = await page.locator('.gp').nth(2).boundingBox(); await page.mouse.move(b.x + b.width * 0.5, b.y + 40); assert.match(await time(), /^2:(29|30)$/); assert.equal(await page.locator('.hud.lost').count(), 0);
    await page.getByRole('button', { name: 'Replay flight 65' }).click(); await page.waitForTimeout(900); await page.getByRole('button', { name: 'Pause' }).click(); assert.notEqual(await time(), '2:30', 'the replay moves');
    await page.locator('.tele').getByText('See the numbers').click(); await page.locator('.tele').getByRole('row', { name: /Radio link.*Outside its limit/ }).waitFor();
    const plain = await page.context().newPage(); await plain.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : f.call(this, k, ...a); }; }); await plain.goto(page.url()); await plain.getByText('This browser cannot show the 3D view').waitFor(); await plain.locator('.jet').getByRole('button', { name: /^Engine/ }).click(); await plain.getByRole('heading', { name: 'Engine: 2 of 5 signed' }).waitFor(); await plain.close(); // no 3D support
    await page.setViewportSize({ width: 390, height: 844 }); await go('/turnaround'); await page.locator('.jet .poster').waitFor(); assert.equal(await page.locator('.jet .cv canvas').count(), 0, 'a phone waits for a tap'); await page.getByRole('button', { name: 'Turn it in 3D' }).click(); await page.locator('.jet .cv canvas').waitFor();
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
  async fly({ page, go, shot, base }) {
    await go('/turnaround'); await page.getByRole('heading', { name: 'Not ready yet' }).waitFor(); await page.getByText('Kārearea 02 has 8 checks and 1 problem open before flight 66.').waitFor(); await page.getByText('2 h 14 min').waitFor(); await page.waitForTimeout(800); await shot('fly-turn');
    await page.getByRole('button', { name: /Landing gear/ }).click(); await page.getByRole('heading', { name: 'Landing gear: 0 of 3 signed' }).waitFor();
    await go('/turnaround/decision'); await page.getByText('Before anyone can sign').waitFor(); assert.equal(await page.getByRole('button', { name: 'Sign as engineer' }).count(), 0); await shot('fly-blocked');
    await go('/turnaround/check/avionics'); await page.getByRole('heading', { name: 'This check waits for an engineer.' }).waitFor(); await shot('fly-problem'); await page.getByRole('button', { name: 'Repaired' }).click();
    await page.getByRole('heading', { name: /Run the radio link test/ }).waitFor(); await page.getByRole('button', { name: 'Passed', exact: true }).click(); await page.getByRole('button', { name: 'Sign this check' }).click(); await page.getByRole('heading', { name: 'Every check here is signed.' }).waitFor();
    const zone = async (z, acts) => { await go(`/turnaround/check/${z}`); for (const a of acts) { if (typeof a === 'number') await page.getByRole('textbox', { name: /Reading/ }).fill(String(a)); else await page.getByRole('button', { name: a, exact: true }).click(); await page.getByRole('button', { name: 'Sign this check' }).click(); await page.waitForTimeout(150); } await page.getByRole('heading', { name: 'Every check here is signed.' }).waitFor(); await page.getByText('Connected.').waitFor(); };
    await zone('tanks', ['No damage']); await zone('engine', [22, 'No damage', 30]);
    await go('/turnaround/check/gear'); await page.getByRole('button', { name: 'Damage found' }).click(); await page.getByRole('button', { name: 'Stop the vehicle and report' }).click(); await page.getByRole('heading', { name: 'Main tyres did not pass' }).waitFor(); await page.getByText('0 in store').waitFor(); await shot('fly-damage');
    await page.getByRole('button', { name: 'Part replaced' }).click(); await page.getByText('There is no spare in store.').waitFor(); await page.getByRole('button', { name: 'Accept as it is' }).click(); await page.getByText('Closed problems').waitFor();
    await zone('gear', [5, 'Passed']);
    await go('/turnaround/parts'); await page.getByText('Two parts run out within the next six flights').waitFor(); await page.waitForTimeout(800); await shot('fly-parts'); await page.getByRole('button', { name: 'Plan the change' }).first().click(); await page.getByText('One part runs out within the next six flights').waitFor(); await page.getByRole('button', { name: 'Ask for a spare' }).click(); await page.getByRole('button', { name: 'Record that it arrived' }).click(); await page.getByText(/^1 in store, lot TY-/).waitFor();
    await go('/turnaround/decision'); await page.getByRole('heading', { name: 'Ready for a decision' }).waitFor(); await shot('fly-ready'); await page.getByRole('button', { name: 'Sign as engineer' }).click(); await page.getByText(/Signed by A. Moore at/).waitFor(); await page.getByRole('button', { name: 'Sign as flight lead' }).click(); await page.getByRole('heading', { name: 'Go for flight 66' }).waitFor(); await page.waitForTimeout(2400); await shot('fly-go');
    await go('/turnaround'); await page.getByRole('heading', { name: 'Go for flight 66' }).waitFor(); await shot('fly-turn-go');
    await go('/turnaround/check/engine'); await page.getByLabel('What did you find it on?').selectOption('mount-bolts'); await page.getByRole('button', { name: 'Stop the vehicle and report' }).click(); await page.getByRole('heading', { name: 'Engine mount bolts did not pass' }).waitFor(); await page.getByRole('button', { name: 'Accept as it is' }).click(); await page.getByText('Closed problems').waitFor();
    await go('/turnaround/decision'); await page.getByText('Signatures taken back').waitFor(); await page.getByRole('button', { name: 'Sign as engineer' }).click(); await page.getByText(/Signed by A. Moore at/).waitFor(); await page.getByRole('button', { name: 'Sign as flight lead' }).click(); await page.getByRole('button', { name: 'Record the landing' }).click(); await page.getByText('Kārearea 02 has 22 checks and no problems open before flight 67.').waitFor();
    await go('/turnaround/parts'); await page.getByRole('button', { name: 'Record the change now' }).click(); await page.getByText('Change the igniter before flight 67').waitFor({ state: 'detached' });
    await go('/turnaround/decision'); await page.getByRole('button', { name: 'Weather' }).click(); await page.getByRole('heading', { name: 'No-go for flight 67' }).waitFor(); await shot('fly-nogo'); await page.getByRole('button', { name: /Set a new time/ }).click(); await page.getByRole('heading', { name: 'Not ready yet' }).waitFor();
    await go('/mi/turnaround'); await page.getByRole('heading', { name: 'Kāore anō kia rite' }).waitFor(); await shot('fly-mi'); assert.equal((await fetch(base + '/turnaround/check/nope')).status, 404);
  },
  async flyoffline({ page, go, shot, ctx }) {
    await go('/turnaround/check/engine'); await page.getByText('Connected.').waitFor();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; const u = location.origin + '/turnaround/check/gear'; for (let i = 0; i < 60 && !(await caches.match(u)); i++) await new Promise(r => setTimeout(r, 200)); if (!(await caches.match(u))) throw new Error('other areas not kept'); });
    await ctx.setOffline(true); await go('/turnaround/check/gear'); await page.getByRole('heading', { name: /Main tyres: any cuts/ }).waitFor(); await page.getByRole('button', { name: 'No damage' }).click(); await page.getByRole('button', { name: 'Sign this check' }).click(); await page.getByRole('heading', { name: 'Read the brake wear pin' }).waitFor(); await page.getByText('Offline. 1 saved on this device.').waitFor(); await shot('fly-offline');
    await page.getByRole('textbox', { name: /Reading/ }).fill('1.2'); await page.getByText('Outside the limit').waitFor(); await page.getByRole('button', { name: 'Stop the vehicle and report' }).click(); await page.getByText('Offline. 2 saved on this device.').waitFor(); await page.reload(); await page.getByRole('heading', { name: 'Gear door latches: do all three lock?' }).waitFor();
    await ctx.setOffline(false); await page.getByText('Connected.').waitFor({ timeout: 25000 }); await page.getByRole('heading', { name: 'Brake wear pin read 1.2 mm' }).waitFor(); await go('/turnaround'); await page.getByText('has 7 checks and 2 problems open').waitFor();
  },
  async look({ page, go, shot, ctx }) {
    const theme = () => page.locator('html').getAttribute('data-theme'), bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await go('/floor'); assert.equal(await theme(), 'light'); assert.equal(await bg(), 'rgb(255, 255, 255)');
    await page.getByRole('button', { name: 'Switch between light and dark' }).click(); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark'); assert.equal(await bg(), 'rgb(11, 20, 29)');
    for (const p of ['/', '/floor', '/lots', '/lots/NB-2291', '/units/0147', '/units/0131/pack', '/problems', '/problems/P-1041', '/bench', '/bench/0147', '/turnaround', '/turnaround/check/gear', '/turnaround/parts', '/turnaround/decision', '/about', '/login', '/mi']) { await go(p); assert.equal(await theme(), 'dark', p); await page.waitForTimeout(1200); await shot('dark' + p.replace(/\W/g, '-'), true); }
    await go('/floor'); await page.getByRole('button', { name: 'Account: A. Moore' }).click(); await page.locator('.menu').getByText('a.moore@firstlight.example').waitFor(); await shot('account'); await page.keyboard.press('Escape'); await page.locator('.menu').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Account: A. Moore' }).click(); await page.getByRole('button', { name: 'Log out' }).click(); await page.waitForURL(/\/login$/); await page.getByText('You are logged out.').waitFor(); await page.getByRole('banner').getByRole('link', { name: 'Log in' }).waitFor();
    await page.getByText('H. Brandt').click(); assert.equal(await page.getByLabel('Email').inputValue(), 'h.brandt@firstlight.example'); await page.getByRole('main').getByRole('button', { name: 'Log in' }).click(); await page.waitForURL(/\/turnaround$/); await page.getByRole('button', { name: 'Account: H. Brandt' }).waitFor(); await page.reload(); await page.getByRole('button', { name: 'Account: H. Brandt' }).waitFor();
    await page.getByRole('button', { name: 'Switch between light and dark' }).click(); await page.waitForFunction(() => document.documentElement.dataset.theme === 'light'); await go('/login'); await shot('login');
    const other = await (await ctx.browser().newContext({ colorScheme: 'dark' })).newPage(); await other.goto(page.url()); assert.equal(await other.locator('html').getAttribute('data-theme'), 'dark'); await other.close();
  },
  async phone({ page, go, shot }) {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const p of ['/', '/floor', '/lots', '/lots/NB-2291', '/units/0147', '/units/0147/pack', '/problems', '/problems/P-1042', '/bench', '/bench/0147', '/about', '/mi', '/mi/lots/NB-2291', '/turnaround', '/turnaround/check/gear', '/turnaround/check/avionics', '/turnaround/parts', '/turnaround/decision', '/mi/turnaround', '/login', '/mi/login']) {
      await go(p); const w = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= 360, `${p} is ${w}px wide`);
      if (['/', '/mi', '/floor', '/lots/NB-2291', '/units/0147', '/bench/0147', '/turnaround', '/turnaround/check/gear', '/turnaround/parts', '/turnaround/decision'].includes(p)) { await page.waitForTimeout(700); await shot('phone' + (p.replace(/\W/g, '-')), true); }
    }
  },
  async home({ page, go, shot }) {
    await go('/'); const tip = page.locator('#f0'); assert.equal(await tip.isVisible(), false); await page.getByRole('button', { name: 'Why it matters' }).first().hover(); await tip.waitFor(); await shot('home-tip'); await page.mouse.move(700, 100); await tip.waitFor({ state: 'hidden' }); await page.getByRole('button', { name: 'Purpose and scope' }).first().focus(); await page.locator('#i0').waitFor();
    await page.getByRole('heading', { name: 'Radio link', exact: true }).waitFor(); await page.getByText('In this demo that is problem F-12').waitFor(); await page.locator('.sj').scrollIntoViewIfNeeded(); await page.locator('.sj .cv canvas').waitFor(); await page.locator('.sj .lb:not([hidden])').waitFor(); await page.locator('.sj').getByRole('button', { name: 'Tanks' }).hover(); await page.getByRole('heading', { name: 'Tank pressure', exact: true }).waitFor();
    { const b = await page.locator('.sj .lb [data-p=nose]').boundingBox(); await page.mouse.move(b.x + 8, b.y + b.height + 30, { steps: 3 }); await page.getByRole('heading', { name: 'Heat on the nose', exact: true }).waitFor(); }
    await page.getByRole('slider').fill('0'); await page.getByRole('button', { name: 'Play flight' }).click(); await page.waitForTimeout(900); assert.ok(Number(await page.getByRole('slider').inputValue()) > 5); await page.getByRole('button', { name: 'Pause' }).click(); await page.waitForTimeout(500); await shot('home-full', true);
    for (const p of ['/', '/mi', '/about']) { await go(p); await page.waitForTimeout(2800); await shot('home' + p.replace(/\W/g, '-')); }
  },
};
const only = process.argv.slice(2), names = Object.keys(suites).filter(n => !only.length || only.includes(n));
// GitHub's runners have no graphics card, so Chrome draws the 3D views in software there.
const browser = await chromium.launch({ channel: 'chrome', args: process.env.CI ? ['--enable-unsafe-swiftshader', '--disable-gpu'] : [] });
// GitHub's runners are small, so fewer suites run at once there.
const slots = Array.from({ length: process.env.CI ? 2 : names.length }, () => Promise.resolve());
const results = await Promise.all(names.map((name, i) => (slots[i % slots.length] = slots[i % slots.length].then(async () => {
  const port = Number(process.env.E2E_PORT || 4310) + i, base = `http://localhost:${port}`, errors = [], t0 = Date.now();
  const srv = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], { env: { ...process.env, DATABASE_URL: '' }, stdio: 'ignore' });
  try {
    for (let k = 0; ; k++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch {} if (k > 100) throw new Error('server did not start'); await new Promise(r => setTimeout(r, 250)); }
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); page.setDefaultTimeout(process.env.CI ? 30000 : 12000);
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_FAILED|status of (404|400|409)/.test(m.text())) errors.push(m.text()); });
    const api = { page, ctx, base, go: p => page.goto(base + p, { waitUntil: 'load' }), shot: (n, full = false) => page.screenshot({ path: `${shots}/${n}.png`, fullPage: full }) };
    try { await suites[name](api); } catch (e) { await page.screenshot({ path: `${shots}/FAIL-${name}.png` }).catch(() => {}); throw new Error(`${e.message.split('\n').slice(0, 4).join(' ')} at ${page.url()} ${e.stack.match(/e2e\.mjs:\d+/)?.[0] ?? ''}`); }
    assert.deepEqual(errors, []); return `ok   ${name} ${Date.now() - t0} ms`;
  } catch (e) { return `FAIL ${name}: ${e.message}`; } finally { srv.kill(); }
}))));
await browser.close(); console.log(results.join('\n')); if (process.env.GITHUB_ACTIONS) for (const x of results) if (x.startsWith('FAIL')) console.log(`::error::${x.replace(/\s+/g, ' ')}`); process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
