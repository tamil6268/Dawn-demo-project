'use client';
import { openDB } from 'idb';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fill, type Dict, type Lang } from '@/lib/i18n';
import { inLimits, openSignatures, type Step } from '@/lib/rules';
import type { Person, ReadingIn } from '@/lib/store';
import { errText, post, Who } from './act';
// error: the server refused it. at: the server took it at that time, by the server's clock.
type Saved = ReadingIn & { error?: string; at?: number; pass?: boolean; problem?: string };
type Sig = { step: number; part: 'first' | 'second'; value: number | null; signer: string };
const db = () => openDB('firstlight', 1, { upgrade: d => { d.createObjectStore('readings', { keyPath: 'id' }); } });
// Only one sync at a time, across tabs where the browser supports it.
const alone = async (fn: () => Promise<void>) => { if (navigator.locks) await navigator.locks.request('firstlight-sync', fn); else await fn(); };

const keep = () => navigator.serviceWorker?.ready.then(r => r.active?.postMessage({ keep: [location.href, ...performance.getEntriesByType('resource').map(e => e.name).filter(u => u.includes('/_next/static/'))] }));

export function Bench({ lang, t: { bench: t, sign, err }, serial, family, shipped, problem, steps, people, signed, rendered }: { lang: Lang; t: Pick<Dict, 'bench' | 'sign' | 'err'>; serial: string; family: string; shipped: boolean; problem: string | null; steps: Step[]; people: Person[]; signed: Sig[]; rendered: number }) {
  const router = useRouter(), [queue, setQueue] = useState<Saved[] | null>(null), [online, setOnline] = useState(true), fresh = useRef(rendered); fresh.current = rendered;
  const [who, setWho] = useState(people[0].id), [raw, setRaw] = useState(''), head = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    const d = await db(), all = ((await d.getAll('readings')) as Saved[]).filter(r => r.serial === serial);
    // A sent reading stays here until the server has drawn a newer page, because offline we may be showing an old one.
    for (const r of all) if (r.at && r.at <= fresh.current) await d.delete('readings', r.id);
    setQueue(all.filter(r => !r.at || r.at > fresh.current).sort((a, b) => a.taken_at.localeCompare(b.taken_at)));
  }, [serial]);
  const sync = useCallback(() => alone(async () => {
    const d = await db(); let changed = false;
    const all = ((await d.getAll('readings')) as Saved[]).filter(r => !r.error && !r.at).sort((a, b) => a.taken_at.localeCompare(b.taken_at));
    for (const r of all) {
      const res = await post('/api/readings', r);
      if (res.error === 'network') { setOnline(false); break; }
      setOnline(true); changed = true;
      if (res.ok) await d.put('readings', { ...r, at: res.data.at, pass: res.data.pass, problem: res.data.problem });
      else if (res.error === 'other') break; // the server had a fault, keep it and try later
      else await d.put('readings', { ...r, error: res.error });
    }
    await load(); if (changed) { router.refresh(); keep(); }
  }), [load, router, serial]);

  useEffect(() => {
    setOnline(navigator.onLine); load().then(sync);
    const up = () => { setOnline(true); sync(); }, down = () => setOnline(false), retry = setInterval(() => { if (navigator.onLine) sync(); }, 20_000);
    addEventListener('online', up); addEventListener('offline', down);
    navigator.serviceWorker?.register('/sw.js').then(keep).catch(() => {});
    return () => { removeEventListener('online', up); removeEventListener('offline', down); clearInterval(retry); };
  }, [load, sync]);

  const refused = queue?.filter(r => r.error) ?? [], held = queue?.filter(r => !r.error && !r.at) ?? [], sent = queue?.filter(r => r.at && r.at > rendered) ?? [], stop = problem ?? sent.find(r => r.problem)?.problem ?? null;
  const localBad = held.some(r => { const s = steps.find(x => x.n === r.step)!; return r.part === 'first' && !inLimits(r.value, s.lo, s.hi); });
  const good: Sig[] = [...signed, ...sent.filter(r => r.pass), ...held], left = openSignatures(steps, good), now = left[0], s = now && steps.find(x => x.n === now.step)!;
  const first = now?.part === 'second' ? good.find(g => g.step === now.step && g.part === 'first') : undefined;
  const staff = first ? people.filter(p => p.id !== first.signer) : people, signer = staff.some(p => p.id === who) ? who : staff[0].id;
  const title = (x: Step) => (lang === 'mi' ? x.title_mi : x.title_en), num = raw.trim() === '' ? null : Number(raw.replace(',', '.')), measure = !!s?.measure && !first;
  const ok = !measure || (num !== null && inLimits(num, s.lo, s.hi)), ready = !measure || (num !== null && Number.isFinite(num) && Math.abs(num) <= 1e4);
  const span = s?.measure ? s.hi! - s.lo! : 1, spot = num === null || !s?.measure ? 50 : Math.min(98, Math.max(2, 30 + ((num - s.lo!) / span) * 40)), limits = s?.measure ? `${s.lo} – ${s.hi} ${s.measure}` : '';
  const save = async () => {
    const r: Saved = { id: crypto.randomUUID(), serial, step: now.step, part: now.part, value: measure ? num : null, signer, taken_at: new Date().toISOString() };
    await (await db()).put('readings', r); setRaw(''); await load(); head.current?.focus(); sync();
  };
  const drop = async (id: string) => { await (await db()).delete('readings', id); load(); };
  const blocked = shipped ? t.shipped : stop || localBad ? t.stopped : !now ? t.complete : null;
  return <div className="benchbg"><div className="benchg">
    <section className={measure && num !== null && !ok ? 'card bad' : 'card'}>
      <p className={online ? 'net' : 'net off'} role="status">{!online ? fill(t.offline, { n: held.length }) : held.length ? fill(t.waiting, { n: held.length }) : t.online}</p>
      {refused.map(r => <p className="alert" key={r.id}>{fill(t.step, { n: r.step, t: steps.length })}. {fill(t.refused, { e: errText(err, r.error!) })} <button className="link" onClick={() => drop(r.id)}>{t.drop}</button></p>)}
      <p className="soft">{family} / {serial}{now && !blocked && <>, {fill(t.step, { n: now.step, t: steps.length })}</>}</p>
      <h1 ref={head} tabIndex={-1}>{blocked ?? title(s)}</h1>
      {blocked ? stop && <a className="btn" href={`${lang === 'mi' ? '/mi' : ''}/problems/${stop}`}>{t.see}</a> : <form onSubmit={e => { e.preventDefault(); if (ready) save(); }}>
        {first ? <p>{fill(t.secondHelp, { p: people.find(p => p.id === first.signer)?.name, v: s.measure ? `${first.value} ${s.measure}` : '' })}</p> : !measure && <p>{t.check}</p>}
        {measure && <><label htmlFor="reading">{t.reading}, {s.measure}</label><input id="reading" className="num" inputMode="decimal" autoComplete="off" value={raw} onChange={e => /^-?\d*[.,]?\d*$/.test(e.target.value) && e.target.value.length < 8 && setRaw(e.target.value)} aria-describedby="lim" placeholder="0.0" />
          <div className="g" aria-hidden="true"><i /><b style={{ left: `${spot}%`, opacity: num === null ? 0 : 1 }} /></div><p id="lim" className="lim">{num === null ? limits : fill(ok ? t.inL : t.outL, { l: limits })}</p></>}
        <Who people={staff} t={sign} value={signer} set={setWho} id="signer" />
        <button className="btn wide" disabled={!ready || queue === null}>{measure && num !== null && !ok ? t.report : first ? t.second : fill(t.signB, { n: now.step })}</button></form>}
    </section>
    <section><h2>{t.list}</h2><ol className="slist">{steps.map(x => { const mine = held.some(h => h.step === x.n), open = left.some(l => l.step === x.n); return <li key={x.n} className={!open ? 'yes' : now?.step === x.n ? 'cur' : ''}><span>{x.n}</span><span>{title(x)}</span><span className="soft small">{mine ? t.dev : !open ? t.done : ''}</span></li>; })}</ol><a href={`${lang === 'mi' ? '/mi' : ''}/bench`}>{t.back}</a></section></div></div>;
}
