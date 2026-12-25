'use client';
import { useState } from 'react';
import { fill, type Dict } from '@/lib/i18n';
export type ZoneInfo = { id: string; name: string; state: 'done' | 'part' | 'none' | 'bad'; signed: number; checks: { id: string; title: string; state: 'done' | 'open' | 'bad' }[] };
const SHAPE: Record<string, { d?: string[]; c?: [number, number, number][]; x: number; y: number}> = {
  wings: { d: ['M338 172 690 26h84l30 34v112z', 'M338 258 690 404h84l30-34V258z'], x: 690, y: 115 },
  nose: { d: ['M36 215C90 190 150 180 212 177v76C150 250 90 240 36 215z'], x: 150, y: 150 },
  avionics: { d: ['M214 177h122v76H214z'], x: 262, y: 290 },
  tanks: { d: ['M340 177h344v76H340z'], x: 512, y: 221 },
  engine: { d: ['M688 177h116l34 12v52l-34 12H688z', 'm842 194 54-20v82l-54-20z'], x: 768, y: 221 },
  gear: { c: [[268, 215, 13], [590, 128, 19], [590, 302, 19]], x: 660, y: 350 },
};
export function PlaneArt({ states, on, pick, hover, labels }: { hover?: (z: string) => void; states: Record<string, string>; on?: string; pick?: (z: string) => void; labels?: Record<string, string> }) {
  // Labels turn white on a dark area and stay dark on a pale one, in both themes. The gear label sits on the wing.
  const under: Record<string, string> = { wings: 'wings', gear: 'wings', tanks: 'tanks', engine: 'engine' }, tone = (z: string) => ({ done: 'w', part: 'k', here: 'k' } as Record<string, string>)[states[under[z]]] ?? '';
  return <svg className="plane" viewBox="20 14 890 402" aria-hidden="true">{Object.entries(SHAPE).map(([z, s]) => <g key={z} className={`${pick ? 'pk' : ''} ${on === z ? 'sel' : ''}`} onClick={pick && (() => pick(z))} onPointerEnter={hover && (e => { if (e.pointerType === 'mouse') hover(z); })}>
    {s.d?.map(d => <path key={d} className={`z ${states[z]}`} d={d} />)}{s.c?.map(([x, y, r]) => <circle key={y} className={`z ${states[z]}`} cx={x} cy={y} r={r} />)}
    {labels && <text x={s.x} y={s.y} textAnchor="middle" className={tone(z)}>{labels[z]}</text>}</g>)}</svg>;
}
export function Plane({ zones, first, pre, t }: { zones: ZoneInfo[]; first: string; pre: string; t: Pick<Dict['fly'], 'signed' | 'done' | 'openW' | 'problem' | 'start' | 'carry' | 'see' | 'key'> }) {
  const [on, set] = useState(first), z = zones.find(x => x.id === on)!;
  return <div><PlaneArt states={Object.fromEntries(zones.map(x => [x.id, x.state]))} on={on} pick={set} labels={Object.fromEntries(zones.map(x => [x.id, `${x.name} ${x.signed}/${x.checks.length}`]))} />
    <div className="zpick">{zones.map(x => <button key={x.id} aria-pressed={x.id === on} onClick={() => set(x.id)}><i className={x.state} />{x.name} <span>{x.signed}/{x.checks.length}</span><span className="vh"> {t.key[x.state]}</span></button>)}</div>
    <div aria-live="polite"><div className="zh"><h2>{fill(t.signed, { z: z.name, a: z.signed, b: z.checks.length })}</h2>{z.state !== 'done' && <a href={`${pre}/turnaround/check/${z.id}`}>{z.state === 'bad' ? t.see : z.signed ? t.carry : t.start}</a>}</div>
      <ul className="checks">{z.checks.map(c => <li key={c.id} className={c.state}><span>{c.title}</span><span>{c.state === 'done' ? t.done : c.state === 'bad' ? t.problem : t.openW}</span></li>)}</ul></div></div>;
}
