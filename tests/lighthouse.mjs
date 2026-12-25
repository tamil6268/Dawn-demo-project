// Performance pages run one at a time so they do not slow each other down.
import lighthouse, { desktopConfig } from 'lighthouse'; import { launch } from 'chrome-launcher'; import { spawn } from 'node:child_process';
const port = 4380, base = process.env.SITE || `http://localhost:${port}`;
const srv = process.env.SITE ? null : spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], { stdio: 'ignore' });
for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 250)); }
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['/', '/floor', '/lots/NB-2291', '/bench/0147', '/mi', 'desktop:/']; let bad = 0;
for (const p of pages) {
  const desk = p.startsWith('desktop:'), chrome = await launch({ chromeFlags: ['--headless=new', ...(process.env.DARK ? ['--blink-settings=preferredColorScheme=0'] : [])] });
  const { lhr } = await lighthouse(base + p.replace('desktop:', ''), { port: chrome.port, logLevel: 'silent' }, desk ? desktopConfig : undefined);
  const s = Object.values(lhr.categories).map(c => `${c.id} ${c.score === null ? 'n/a' : Math.round(c.score * 100)}`); if (Object.values(lhr.categories).some(c => c.score !== null && c.score <= 0.9)) bad++;
  console.log(p.padEnd(16), s.join('  '), ' LCP', lhr.audits['largest-contentful-paint'].displayValue, ' TBT', lhr.audits['total-blocking-time'].displayValue, ' CLS', lhr.audits['cumulative-layout-shift'].displayValue);
  for (const c of Object.values(lhr.categories).filter(c => c.id !== 'performance')) for (const r of c.auditRefs) { const a = lhr.audits[r.id]; if (a.score !== null && a.score < 1 && r.weight) console.log('   ', c.id, a.id, (a.details?.items ?? []).slice(0, 3).map(i => i.node?.snippet ?? i.description ?? i.source ?? '').join(' | ').slice(0, 300)); }
  try { await chrome.kill(); } catch {} // Windows can hold the temp folder briefly
}
srv?.kill(); process.exit(bad ? 1 : 0);
