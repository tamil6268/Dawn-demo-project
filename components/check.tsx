'use client';
import { openDB } from 'idb';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fill, type Dict, type Lang } from '@/lib/i18n';
import { inLimits, ZONES } from '@/lib/rules';
import type { Check, CheckIn } from '@/lib/fly';
import type { Person } from '@/lib/store';
import { errText, post, Who } from './act';
import { alone, keep } from './device';
import { PlaneArt } from './plane';
// error: the server refused it. at: the server took it at that time, by the server's clock.
type Saved = CheckIn & { zone: string; pass: boolean; error?: string; at?: number };
const db = () => openDB('firstlight-checks', 1, { upgrade: d => { d.createObjectStore('checks', { keyPath: 'id' }); } });
const Tyre = ({ note }: { note: string }) => <svg className="art" viewBox="0 0 430 170" aria-hidden="true"><path d="M0 146h430v24H0z" fill="#c9cecc" /><path d="M205 0h20v70h-20z" fill="#8c989d" /><path d="M205 0h7v70h-7z" fill="#c8cfd0" /><circle cx="215" cy="92" r="56" fill="#26323d" /><path d="M175 53a56 56 0 0 1 80 0l-9 10a43 43 0 0 0-62 0z" fill="#46545f" /><circle cx="215" cy="92" r="27" fill="#c8cfd0" /><circle cx="215" cy="92" r="8" fill="#51606d" /><path d="M256 112l13 8-9 11-12-9z" fill="none" stroke="#b52c18" strokeWidth="4" /><path d="M272 124h48" stroke="#b52c18" strokeWidth="2" /><text x="326" y="129" fontSize="15" fill="#b52c18">{note}</text></svg>;

export function CheckZone({ lang, t: { fly: t, bench: b, sign, err }, flight, vehicle, zone, cleared, checks, people, lives, nextZone, rendered }: { lang: Lang; t: Pick<Dict, 'fly' | 'bench' | 'sign' | 'err'>; flight: number; vehicle: string; zone: string; cleared: boolean; checks: Check[]; people: Person[]; lives: Record<string, string>; nextZone: string | null; rendered: number }) {
  const pre = lang === 'mi' ? '/mi' : '', router = useRouter(), [queue, setQueue] = useState<Saved[] | null>(null), [online, setOnline] = useState(true), fresh = useRef(rendered); fresh.current = rendered;
  const [who, setWho] = useState(people[0].id), [ans, setAns] = useState<boolean | null>(null), [raw, setRaw] = useState(''), [found, setFound] = useState(''), head = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async () => {
    const d = await db(), all = (await d.getAll('checks')) as Saved[];
    // A sent check stays until the server has drawn a newer page, because offline we may be showing an old one.
    for (const r of all) if (r.zone === zone && r.at && r.at <= fresh.current) await d.delete('checks', r.id);
    setQueue(all.filter(r => !r.at || r.at > fresh.current).sort((x, y) => x.taken_at.localeCompare(y.taken_at)));
  }, [zone]);
  const sync = useCallback(() => alone(async () => {
    const d = await db(); let changed = false;
    for (const r of ((await d.getAll('checks')) as Saved[]).filter(r => !r.error && !r.at).sort((x, y) => x.taken_at.localeCompare(y.taken_at))) {
      const { zone: _, pass: __, ...body } = r, res = await post('/api/checks', body);
      if (res.error === 'network') { setOnline(false); break; }
      setOnline(true); changed = true;
      if (res.ok) await d.put('checks', { ...r, at: res.data.at, pass: res.data.pass });
      else if (res.error === 'other') break; // the server had a fault, keep it and try later
      else await d.put('checks', { ...r, error: res.error });
    }
    await load(); if (changed) { router.refresh(); keepAll(); }
  }), [load, router]); // eslint-disable-line
  const keepAll = () => keep(ZONES.map(z => `${pre}/turnaround/check/${z}`));
  useEffect(() => {
    setOnline(navigator.onLine); load().then(sync);
    const up = () => { setOnline(true); sync(); }, down = () => setOnline(false), retry = setInterval(() => { if (navigator.onLine) sync(); }, 20_000);
    addEventListener('online', up); addEventListener('offline', down);
    navigator.serviceWorker?.register('/sw.js').then(keepAll).catch(() => {});
    return () => { removeEventListener('online', up); removeEventListener('offline', down); clearInterval(retry); };
  }, [load, sync]); // eslint-disable-line

  const mine = queue?.filter(r => r.flight === flight && r.zone === zone && !r.error && (!r.at || r.at > rendered)) ?? [], held = queue?.filter(r => !r.error && !r.at) ?? [], refused = queue?.filter(r => r.error) ?? [];
  const last = (id: string) => mine.filter(r => r.check === id).at(-1);
  const state = (c: Check) => { const r = last(c.id); return r ? (r.pass ? 'done' : 'bad') : c.snag ? 'bad' : c.signer ? 'done' : 'open'; };
  const report = cleared && !mine.some(r => !r.pass), now = report ? checks.find(c => c.id === found) : checks.find(c => state(c) === 'open'), left = checks.filter(c => state(c) !== 'done').length;
  const title = (c: Check) => (lang === 'mi' ? c.title_mi : c.title_en), num = raw.trim() === '' ? null : Number(raw.replace(',', '.')), measure = !report && !!now?.measure;
  const ok = report ? false : measure ? num !== null && inLimits(num, now!.lo, now!.hi) : ans, ready = report ? !!now : measure ? num !== null && Number.isFinite(num) && Math.abs(num) <= 1e4 : ans !== null;
  const span = measure ? now!.hi! - now!.lo! : 1, spot = num === null || !measure ? 50 : Math.min(98, Math.max(2, 30 + ((num - now!.lo!) / span) * 40)), limits = measure ? `${now!.lo} – ${now!.hi} ${now!.measure}` : '';
  const save = async () => {
    const value = measure ? num : null; // damage reported after a Go has no reading, and none is made up
    await (await db()).put('checks', { id: crypto.randomUUID(), flight, zone, check: now!.id, ok: !!ok, pass: !!ok, value, signer: who, taken_at: new Date().toISOString() } satisfies Saved);
    setRaw(''); setAns(null); setFound(''); await load(); head.current?.focus(); sync();
  };
  const drop = async (id: string) => { await (await db()).delete('checks', id); load(); };
  const words = now?.kind === 'look' ? t.look : t.test, form = report || now;
  return <div className="benchg inner"><section className={ready && !ok ? 'card bad' : 'card'}>
    <p className={online ? 'net' : 'net off'} role="status">{!online ? fill(b.offline, { n: held.length }) : held.length ? fill(b.waiting, { n: held.length }) : b.online}</p>
    {refused.map(r => <p className="alert" key={r.id}>{fill(b.refused, { e: errText(err, r.error!) })} <button className="link" onClick={() => drop(r.id)}>{b.drop}</button></p>)}
    <p className="soft">{vehicle}, {t.zones[zone].toLowerCase()}{now && !report && <>, {fill(t.checkN, { n: checks.indexOf(now) + 1, t: checks.length })}</>}</p>
    <h1 ref={head} tabIndex={-1}>{report ? fill(t.go, { f: flight }) : now ? (lang === 'mi' ? now.title_mi : now.ask_en) : left ? t.stopped : t.allDone}</h1>
    {report && <p>{fill(t.cleared, { f: flight })}</p>}
    {now?.id === 'tyres' && !report ? <Tyre note={lang === 'mi' ? 'Tirohia' : 'Look here'} /> : <div className="art"><PlaneArt on={zone} states={Object.fromEntries(ZONES.map(z => [z, z === zone ? (left ? 'here' : 'done') : 'none']))} /></div>}
    {now?.part && !report && <p className="soft small">{lives[now.part]}</p>}
    {form ? <form onSubmit={e => { e.preventDefault(); if (ready) save(); }}>
      {report ? <div className="who"><label htmlFor="found">{t.pick}</label><select id="found" value={found} onChange={e => setFound(e.target.value)}><option value="">{t.choose}</option>{checks.map(c => <option key={c.id} value={c.id}>{title(c)}</option>)}</select></div>
        : measure ? <><label htmlFor="reading">{b.reading}, {now!.measure}</label><input id="reading" className="num" inputMode="decimal" autoComplete="off" value={raw} onChange={e => /^-?\d*[.,]?\d*$/.test(e.target.value) && e.target.value.length < 8 && setRaw(e.target.value)} aria-describedby="lim" placeholder="0.0" />
          <div className="g" aria-hidden="true"><i /><b style={{ left: `${spot}%`, opacity: num === null ? 0 : 1 }} /></div><p id="lim" className="lim">{num === null ? limits : fill(ok ? b.inL : b.outL, { l: limits })}</p></>
          : <div className="pick">{[true, false].map((v, i) => <button type="button" key={i} className={v ? '' : 'f'} aria-pressed={ans === v} onClick={() => setAns(v)}>{words[i]}</button>)}</div>}
      <Who people={people} t={sign} value={who} set={setWho} id="signer" />
      <button className="btn wide" disabled={!ready || queue === null}>{!ready ? t.choose : ok ? t.sign : t.stop}</button></form>
      : <p className="btns">{nextZone && <a className="btn" href={`${pre}/turnaround/check/${nextZone}`}>{fill(t.next, { z: t.zones[nextZone] })}</a>}<a className={nextZone ? 'btn q' : 'btn'} href={`${pre}/turnaround`}>{t.back}</a></p>}
  </section><section><h2>{t.zones[zone]}</h2><ol className="slist">{checks.map((c, i) => { const s = state(c), local = held.some(h => h.check === c.id); return <li key={c.id} className={s === 'done' ? 'yes' : now?.id === c.id ? 'cur' : ''}><span>{i + 1}</span><span>{title(c)}</span><span className={s === 'bad' ? 'gone small' : 'soft small'}>{local ? b.dev : s === 'bad' ? t.wait : s === 'done' ? t.done : ''}</span></li>; })}</ol>
    <p className="zlinks">{ZONES.map(z => <a key={z} href={`${pre}/turnaround/check/${z}`} aria-current={z === zone ? 'page' : undefined}>{t.zones[z]}</a>)}</p><p className="small soft">{t.walk}</p></section></div>;
}
