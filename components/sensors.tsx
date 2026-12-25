'use client';
import { useEffect, useMemo, useState } from 'react';
import { ZONES, type Zone } from '@/lib/rules'; import { FLIGHT_SECONDS as END, SIGNALS } from '@/lib/signals'; import { PlaneArt } from './plane';
const W = 720, H = 190;
export function Sensors({ zones }: { zones: Record<string, string> }) {
  const [on, set] = useState<Zone>('avionics'), [t, setT] = useState(43), [play, setPlay] = useState(false), s = SIGNALS[on], v = s.at(t), bad = s.bad(v), ev = s.event && t >= s.event.from ? s.event : null;
  const y = (n: number) => H - (Math.max(0, n) / s.max) * H, line = (to: number) => Array.from({ length: Math.floor(to) + 1 }, (_, i) => `${i ? 'L' : 'M'}${((i / END) * W).toFixed(1)} ${y(s.at(i)).toFixed(1)}`).join('');
  const all = useMemo(() => line(END), [on]); // eslint-disable-line
  useEffect(() => { if (!play) return; const i = setInterval(() => setT(x => { if (x >= END) { setPlay(false); return END; } return Math.min(END, x + 1); }), 45); return () => clearInterval(i); }, [play]);
  const pick = (z: string) => set(z as Zone);
  return <><div className="sgrid"><div><PlaneArt on={on} pick={pick} hover={pick} labels={zones} states={Object.fromEntries(ZONES.map(z => [z, z === on ? 'here' : 'none']))} />
    <div className="zpick">{ZONES.map(z => <button key={z} aria-pressed={z === on} onClick={() => set(z)} onFocus={() => set(z)}>{zones[z]}</button>)}</div></div>
    <div className="panel" aria-live="polite"><h3>{s.name}</h3><dl><div><dt>Purpose</dt><dd>{s.purpose}</dd></div><div><dt>Scope</dt><dd>{s.scope}</dd></div><div><dt>Feeds</dt><dd>{s.feeds}</dd></div></dl></div></div>
    <div className="replay"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${s.name} through a simulated flight`}>{s.event && <rect className="cut" x={(s.event.from / END) * W - 3} width={((s.event.to - s.event.from) / END) * W + 6} y={-6} height={H + 12} />}<path className="ghost" d={all} /><path d={line(t)} /><circle cx={(t / END) * W} cy={y(v)} r="7" style={{ fill: bad ? 'var(--hold)' : 'var(--ink)' }} /></svg>
      <div><p className="soft small">{s.name}, {t} s into the flight</p><output className={bad ? 'bad' : ''}>{v.toFixed(s.max < 50 ? 1 : 0)} <span className="small">{s.unit}</span></output></div>
      <div className="rc"><button className="btn" onClick={() => { if (t >= END) setT(0); setPlay(!play); }}>{play ? 'Pause' : 'Play flight'}</button><input type="range" min={0} max={END} value={t} aria-label="Seconds into the flight" onChange={e => { setPlay(false); setT(+e.target.value); }} /></div>
      <p className="ev" style={{ gridColumn: '1/-1', minHeight: '3em' }}>{ev ? <strong>{ev.text}</strong> : <span className="soft">Nothing to act on here. The reading is stored with the flight.</span>}</p></div></>;
}
