'use client';
import { useRouter } from 'next/navigation'; import { useEffect, useRef, useState } from 'react';
import type { Dict } from '@/lib/i18n';
export type PartInfo = { id: string; name: string; part: string; rev: string; lot: string; bad: boolean; status: string; qty: number; by: string; dev: string | null; from: string; got: string; units: number };
type Api = { pick: (id: string) => void; apart: (v: number) => void; drawing: (on: boolean) => void; end: () => void };
export function Model({ parts, family, serial, stage, units, t, record, pre }: { parts: PartInfo[]; family: string; serial: string; stage: string; units: { serial: string; label: string }[]; t: Dict['ctl']['pt']; record: string; pre: string }) {
  const router = useRouter(), start = parts.find(p => p.bad)?.id ?? parts[0].id;
  const [sel, setSel] = useState(start), [apart, setApart] = useState(65), [drawing, setDrawing] = useState(false), [fail, setFail] = useState(false), [on, setOn] = useState(false), [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), want = useRef({ sel, apart, drawing }); want.current = { sel, apart, drawing };
  // Phones get a picture first and load the 3D model on request. Larger screens load it straight away.
  useEffect(() => { if (innerWidth > 760 && !(navigator as any).connection?.saveData) setOn(true); }, []);
  useEffect(() => {
    if (!on) return; let gone = false; const go = async () => { try { const { build } = await import('@/lib/model-3d'); if (gone) return; const a = await build(box.current!, labels.current!, { family, bad: parts.filter(p => p.bad).map(p => p.id), has: parts.map(p => p.id), seals: parts.find(p => p.id === 'seal')?.qty ?? 0 }, setSel); if (gone) return a.end(); api.current = a; a.drawing(want.current.drawing); a.pick(want.current.sel); a.apart(want.current.apart / 100); setReady(true); } catch { if (!gone) setFail(true); } };
    const id = setTimeout(go, 60); return () => { gone = true; clearTimeout(id); api.current?.end(); api.current = null; };
  }, [on]); // eslint-disable-line
  useEffect(() => { api.current?.pick(sel); }, [sel]); useEffect(() => { api.current?.apart(apart / 100); }, [apart]); useEffect(() => { api.current?.drawing(drawing); }, [drawing]);
  const p = parts.find(x => x.id === sel)!, flagged = parts.some(x => x.bad);
  return <div className="mdl"><div className="ml"><h1>{family} / {serial}</h1><p>{stage}. {t.sub}</p>
      <label className="who">{t.unit}<select value={serial} onChange={e => router.push(`${pre}/control/parts/${e.target.value}`)}>{units.map(u => <option key={u.serial} value={u.serial}>{u.label}</option>)}</select></label>
      <h2>{t.pick}</h2><ul>{parts.map(x => <li key={x.id}><button type="button" aria-pressed={x.id === sel} onClick={() => { setSel(x.id); setOn(true); }}><i className={x.bad ? 'sus' : ''} /><b>{x.name}</b><span>{x.bad ? x.status : x.part}</span></button></li>)}</ul></div>
    <div className={`mv${drawing ? ' dr' : ''}`}>{!ready && <img className="poster" src={`/model/${flagged ? 'flagged' : 'clean'}.webp`} alt="" width={900} height={900} />}<div className="cv" ref={box} />{!on && <button type="button" className="btn go3" onClick={() => setOn(true)}>{t.turn}</button>}<div className="lb" hidden={!ready} ref={labels} aria-hidden="true">{parts.map(x => <span key={x.id} data-p={x.id} className={`${x.id === sel ? 'cur' : ''}${x.bad ? ' sus' : ''}`}>{x.name}</span>)}</div>{fail && <p className="nogl">{t.noGl}</p>}
      <div className="ctr" hidden={!on}><div role="group"><button type="button" aria-pressed={!drawing} onClick={() => setDrawing(false)}>{t.solid}</button><button type="button" aria-pressed={drawing} onClick={() => setDrawing(true)}>{t.drawing}</button></div><label>{t.explode}<input type="range" min="0" max="100" value={apart} onChange={e => setApart(+e.target.value)} /></label></div></div>
    <div className="mr" aria-live="polite"><h2>{p.name}</h2>{p.bad && <p className="susp">{p.status}</p>}<dl>{([[t.no, p.part], [t.rev, p.rev], [t.qty, p.qty], [t.from, p.from], [t.got, p.got], [t.by, p.by], [t.also, t.alsoV.replace('{n}', String(p.units - 1))], ...(p.dev ? [[t.dev, p.dev]] : [])] as [string, string | number][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>{t.lot}</dt><dd><a href={`${pre}/lots/${p.lot}`}>{p.lot}</a></dd></div></dl><a className="btn" href={`${pre}/units/${serial}`}>{record}</a></div>
    <p className="fine">{t.drag}. {t.note}</p></div>;
}
