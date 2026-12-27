'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ZONES, type Zone } from '@/lib/rules'; import { FLIGHT_SECONDS as END, SIGNALS } from '@/lib/signals';
const W = 720, H = 190, mouse = (f: () => void) => (e: React.PointerEvent) => { if (e.pointerType === 'mouse') f(); };
type Api = { pick: (z: string) => void; time: (t: number) => void; end: () => void };
export function Sensors({ zones, vehicle }: { zones: Record<string, string>; vehicle: string }) {
  const [on, set] = useState<Zone>('avionics'), [t, setT] = useState(43), [play, setPlay] = useState(false), [load, setLoad] = useState(false), [ready, setReady] = useState(false), [fail, setFail] = useState(false);
  const root = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), now = useRef({ on, t }); now.current = { on, t };
  const s = SIGNALS[on], sec = Math.floor(t), v = s.at(t), bad = s.bad(v), ev = s.event && t >= s.event.from ? s.event : null;
  const x = (n: number) => (n / END) * W, y = (n: number) => H - (Math.max(0, n) / s.max) * H, line = (to: number) => Array.from({ length: to + 1 }, (_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s.at(i)).toFixed(1)}`).join('');
  const all = useMemo(() => line(END), [on]), past = useMemo(() => line(sec), [on, sec]); // eslint-disable-line
  // The model loads when someone scrolls near it. Phones show a picture until it is tapped.
  useEffect(() => { if (innerWidth <= 760 || (navigator as any).connection?.saveData) return; const io = new IntersectionObserver(e => { if (e.some(k => k.isIntersecting)) { setLoad(true); io.disconnect(); } }, { rootMargin: '250px' }); io.observe(root.current!); return () => io.disconnect(); }, []);
  useEffect(() => { if (!load) return; let gone = false; (async () => { try { const { build } = await import('@/lib/jet-3d'); if (gone) return; const pick = (z: string) => set(z as Zone), a = await build(box.current!, stage.current!, tags.current!, { name: vehicle, bad: [] }, pick, pick); if (gone) return a.end(); api.current = a; a.pick(now.current.on); a.time(now.current.t); setReady(true); } catch (e) { console.warn('3D view:', e); if (!gone) setFail(true); } })(); return () => { gone = true; api.current?.end(); api.current = null; }; }, [load, vehicle]);
  useEffect(() => { api.current?.pick(on); }, [on]); useEffect(() => { api.current?.time(t); }, [t]);
  useEffect(() => { if (!play) return; let id = 0, last = 0; const step = (ms: number) => { const n = Math.min(END, now.current.t + (last ? Math.min(100, ms - last) : 0) * 0.02); last = ms; now.current.t = n; setT(n); if (n >= END) setPlay(false); else id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); return () => cancelAnimationFrame(id); }, [play]);
  return <div ref={root}><div className="mdl jet sj"><div className="cv" ref={box} />
      <div className="mv" ref={stage}>{!ready && <img className="poster" src="/model/jet.webp" alt="" width={800} height={960} loading="lazy" />}{!load && <button type="button" className="btn go3" onClick={() => setLoad(true)}>Turn it in 3D</button>}
        <div className="lb" hidden={!ready} ref={tags} aria-hidden="true">{ZONES.map(z => <span key={z} data-p={z} className={z === on ? 'cur' : ''}>{zones[z]}</span>)}</div>{fail && <p className="nogl">This browser cannot show the 3D view. The buttons still work.</p>}
        <div className="ctr"><div role="group" aria-label="Areas">{ZONES.map(z => <button key={z} type="button" aria-pressed={z === on} onClick={() => set(z)} onPointerEnter={mouse(() => set(z))} onFocus={() => set(z)}>{zones[z]}</button>)}</div></div></div>
      <div className="mr" aria-live="polite"><h3>{s.name}</h3><dl><div><dt>Purpose</dt><dd>{s.purpose}</dd></div><div><dt>Scope</dt><dd>{s.scope}</dd></div><div><dt>Feeds</dt><dd>{s.feeds}</dd></div></dl></div></div>
    <div className="replay"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${s.name} through a simulated flight`}>{s.event && <rect className="cut" x={x(s.event.from) - 3} width={x(s.event.to - s.event.from) + 6} y={-6} height={H + 12} />}<path className="ghost" d={all} /><path d={`${past}L${x(t).toFixed(1)} ${y(v).toFixed(1)}`} /><circle cx={x(t)} cy={y(v)} r="7" style={{ fill: bad ? 'var(--hold)' : 'var(--ink)' }} /></svg>
      <div><p className="soft small">{s.name}, {sec} s into the flight</p><output className={bad ? 'bad' : ''}>{v.toFixed(s.max < 50 ? 1 : 0)} <span className="small">{s.unit}</span></output></div>
      <div className="rc"><button className="btn" onClick={() => { if (t >= END) setT(0); setPlay(!play); }}>{play ? 'Pause' : 'Play flight'}</button><input type="range" min={0} max={END} value={sec} aria-label="Seconds into the flight" onChange={e => { setPlay(false); setT(+e.target.value); }} /></div>
      <p className="ev" style={{ gridColumn: '1/-1', minHeight: '3em' }}>{ev ? <strong>{ev.text}</strong> : <span className="soft">Nothing to act on here. The reading is stored with the flight.</span>}</p></div></div>;
}
