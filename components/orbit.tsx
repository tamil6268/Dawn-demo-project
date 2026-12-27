'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Craft } from '@/lib/control'; import { fill, type Dict } from '@/lib/i18n'; import { globe, type View } from '@/lib/globe-gl';
import { at, dot, elevation, lit, orbitOf, passes, period, RAD, speed, STATIONS, sun, tankTemp, unit, type Vec } from '@/lib/orbit'; import { LEAK_LIMIT } from '@/lib/rules'; import { Tips } from './ctltabs';
const HOURS = 6, SPEEDS = [1, 60, 300], hm = (ms: number) => new Date(ms).toISOString().slice(11, 16), deg = (v: number, a: string, b: string) => `${Math.abs(v).toFixed(1)}° ${v >= 0 ? a : b}`;
export function Orbit({ craft, t, pre, head, children }: { craft: Craft[]; t: Dict['ctl']; pre: string; head: ReactNode; children: ReactNode }) {
  const [sel, setSel] = useState(craft.find(c => c.lot)?.serial ?? craft[0]?.serial ?? ''), [map, setMap] = useState(false), [rate, setRate] = useState(60), [follow, setFollow] = useState(true), [now, setNow] = useState(0), [from, setFrom] = useState(0);
  const stage = useRef<HTMLDivElement>(null), space = useRef<HTMLDivElement>(null), gl = useRef<HTMLCanvasElement>(null), over = useRef<HTMLCanvasElement>(null);
  const live = useRef({ sel, map, rate, follow, sim: 0, yaw: 0, pitch: 0, hits: [] as [string, number, number][] });
  Object.assign(live.current, { sel, map, rate, follow });
  const orbits = useMemo(() => craft.map(c => ({ ...c, o: orbitOf(c.serial) })), [craft]), one = orbits.find(c => c.serial === sel);

  useEffect(() => {
    const L = live.current, still = matchMedia('(prefers-reduced-motion: reduce)').matches, el = stage.current!, ctx = over.current!.getContext('2d')!; if (still) setRate(1);
    L.sim = Date.now(); setNow(L.sim); setFrom(L.sim); const first = orbits.find(c => c.serial === L.sel); if (first) { const p = at(first.o, L.sim); L.yaw = p.lon - (still ? 0 : 50); L.pitch = p.lat * 0.5; }
    let raf = 0, prev = performance.now(), told = 0, seen = true, dirty = true, dpr = 1, fine = 1, every = 30, last2 = 0, slow = 0, w = 0, h = 0, box = { x: 0, y: 0, w: 0, h: 0 };
    const g = globe(gl.current!, () => { dirty = true; });
    const size = () => { const r = el.getBoundingClientRect(), s = space.current!.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; box = { x: s.left - r.left, y: s.top - r.top, w: s.width, h: s.height };
      for (const c of [gl.current!, over.current!]) { const k = c === gl.current ? dpr * fine : dpr; c.width = Math.round(w * k); c.height = Math.round(h * k); } dirty = true; };
    // A computer that cannot keep up gets a softer Earth and fewer frames, so the buttons stay quick.
    const ease = (ts: number) => { const gap = ts - last2; last2 = ts; if (gap > 3000 || every > 200) return; slow = gap > 70 ? slow + 1 : Math.max(0, slow - 0.2); if (slow < 6) return; slow = 0; [fine, every] = fine === 1 ? [0.6, 90] : [0.35, 400]; if (space.current) size(); };
    const ro = new ResizeObserver(() => { if (space.current) size(); }); ro.observe(el); ro.observe(space.current!); size();
    const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); io.observe(el);
    const big = setTimeout(() => { if (innerWidth > 900 && !(navigator as any).connection?.saveData) g?.sharpen(); }, 3500);
    let last = '';
    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(ts - prev, 500); if (!seen || document.hidden) { prev = last2 = ts; return; } ease(ts); if (dt < every) return; prev = ts; L.sim += dt * L.rate;
      const key = `${L.sel}${L.map}${L.follow}`; if (key !== last) { last = key; dirty = true; }
      const me = orbits.find(c => c.serial === L.sel), pos = me && at(me.o, L.sim);
      if (pos && L.follow && !L.map) { const d = ((pos.lon - L.yaw + 540) % 360) - 180, k = still ? 1 : 0.07; L.yaw += d * k; L.pitch += (pos.lat * 0.55 - L.pitch) * k; }
      if (still && !dirty && ts - told < 1000) return;
      const fw = unit(L.pitch, L.yaw), rt: Vec = [-Math.sin(L.yaw * RAD), Math.cos(L.yaw * RAD), 0], up: Vec = [fw[1] * rt[2] - fw[2] * rt[1], fw[2] * rt[0] - fw[0] * rt[2], fw[0] * rt[1] - fw[1] * rt[0]];
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2 - (L.map ? 26 : 30), R = L.map ? Math.min(box.w - 8, (box.h - 90) * 2) / (2 * Math.PI) : Math.min(box.w, box.h - 90) * 0.44, v: View = { cx, cy, R, map: L.map, rt, up, fw, sun: sun(L.sim) };
      dirty = !!g?.draw(v, dpr * fine);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.lineCap = 'round'; ctx.font = `600 13px ${getComputedStyle(el).fontFamily}`;
      const proj = (d: Vec, r: number, lat: number, lon: number): [number, number, boolean] => { if (L.map) return [cx + lon * RAD * R, cy - lat * RAD * R, true]; const x = dot(d, rt) * r, y = dot(d, up) * r; return [cx + x * R, cy - y * R, dot(d, fw) > 0 || x * x + y * y > 1]; };
      const track = (o: (typeof orbits)[number]['o'], a: number, b: number, n: number, colour: string, width: number, fade: boolean) => { let q: [number, number, boolean] | null = null; for (let i = 0; i <= n; i++) { const p = at(o, L.sim + (a + ((b - a) * i) / n) * 60_000), s = proj(p.dir, p.r, p.lat, p.lon); if (q && (!L.map || Math.abs(s[0] - q[0]) < 200)) { ctx.globalAlpha = (s[2] ? 1 : 0.13) * (fade ? 0.08 + 0.92 * (i / n) : 0.4); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(s[0], s[1]); ctx.stroke(); } q = s; } ctx.globalAlpha = 1; };
      for (const c of orbits) { const on = c.serial === L.sel, k = c.lot ? '#ffb84d' : '#9fd0ff'; track(c.o, on ? -(period(c.o.alt) / 60) * 0.72 : -16, 0, on ? 110 : 22, k, on ? 2.6 : 1.8, true); if (on) track(c.o, 0, (period(c.o.alt) / 60) * 0.27, 44, k, 1.4, false); }
      for (const s of STATIONS) { const p = proj(unit(s.lat, s.lon), 1, s.lat, s.lon); if (!p[2]) continue; const link = pos && me && elevation(me.o, s, L.sim) >= 5; if (link) { const m = proj(pos.dir, pos.r, pos.lat, pos.lon); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(m[0], m[1]); ctx.stroke(); }
        ctx.fillStyle = '#fff'; ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6); ctx.font = `500 12px ${getComputedStyle(el).fontFamily}`; ctx.shadowColor = '#000'; ctx.shadowBlur = 5; const lw = ctx.measureText(s.id).width; ctx.fillText(s.id, p[0] + 8 + lw > box.x + box.w - 6 ? p[0] - 8 - lw : p[0] + 8, p[1] + 4); ctx.shadowBlur = 0; }
      L.hits = [];
      for (const c of orbits) { const p = at(c.o, L.sim), s = proj(p.dir, p.r, p.lat, p.lon), on = c.serial === L.sel, k = c.lot ? '#ffb84d' : '#9fd0ff'; if (s[2]) L.hits.push([c.serial, s[0], s[1]]); ctx.globalAlpha = s[2] ? 1 : 0.25;
        if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s[0], s[1], 13, 0, 7); ctx.stroke(); }
        ctx.save(); ctx.translate(s[0], s[1]); ctx.fillStyle = k; ctx.strokeStyle = '#08121c'; ctx.lineWidth = 2; ctx.beginPath(); if (c.lot) { ctx.rotate(Math.PI / 4); ctx.rect(-5.5, -5.5, 11, 11); } else ctx.arc(0, 0, 6, 0, 7); ctx.stroke(); ctx.fill(); ctx.restore();
        if (s[2]) { ctx.font = `600 14px ${getComputedStyle(el).fontFamily}`; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(c.serial, s[0] + 54 > box.x + box.w ? s[0] - 50 : s[0] + 18, s[1] - 9); ctx.shadowBlur = 0; } ctx.globalAlpha = 1; }
      if (ts - told > 500) { told = ts; setNow(L.sim); setFrom(f => (L.sim > f + HOURS * 3600_000 * 0.92 ? L.sim : f)); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clearTimeout(big); ro.disconnect(); io.disconnect(); g?.end(); };
  }, [orbits]);

  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean } | null>(null);
  const down = (e: React.PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, yaw: live.current.yaw, pitch: live.current.pitch, moved: false }; };
  const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; const x = e.clientX - d.x, y = e.clientY - d.y; if (!d.moved && Math.hypot(x, y) < 6) return; if (!d.moved) { d.moved = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); setFollow(false); } if (!map) { live.current.yaw = d.yaw - x * 0.28; live.current.pitch = Math.max(-80, Math.min(80, d.pitch + (e.pointerType === 'mouse' ? y * 0.28 : 0))); } };
  const lift = (e: React.PointerEvent) => { const d = drag.current; drag.current = null; if (!d || d.moved || e.type !== 'pointerup') return; const r = stage.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = live.current.hits.map(([s, a, b]) => [s, Math.hypot(a - x, b - y)] as const).sort((a, b) => a[1] - b[1])[0]; if (hit && hit[1] < 30) choose(hit[0]); };
  const choose = (s: string) => { setSel(s); setFollow(true); };
  const p = one && now ? at(one.o, now) : null, dark = !!one && !!now && !lit(one.o, now);
  const next = useMemo(() => from ? orbits.map(c => ({ c, ps: passes(c.o, from, HOURS) })) : [], [from, orbits]), slot = Math.floor(now / 60_000 / Math.max(1, rate / 30));
  const temp = useMemo(() => { if (!one || !now) return null; const n = 50, v = Array.from({ length: n + 1 }, (_, i) => { const ms = now - (n - i) * 120_000; return { c: tankTemp(one.o, ms), d: !lit(one.o, ms) }; }); return { v, line: v.map((q, i) => `${i ? 'L' : 'M'}${(i / n) * 280} ${70 - ((q.c - 12) / 10) * 60}`).join('') }; }, [one, slot]); // eslint-disable-line
  const Pick = ({ on, set, children }: { on: boolean; set: () => void; children: ReactNode }) => <button type="button" aria-pressed={on} onClick={set}>{children}</button>;
  return <><div className="orb" ref={stage}><canvas ref={gl} aria-hidden="true" /><canvas ref={over} aria-hidden="true" />
    <div className="ol">{head}<h2>{t.pick}</h2><ul>{craft.map(c => <li key={c.serial}><button type="button" aria-pressed={c.serial === sel} onClick={() => choose(c.serial)}><i className={c.lot ? 'sus' : ''} /><b className="sn">{c.family} / {c.serial}</b><span>{c.lot ? fill(t.suspect, { n: c.qty, l: c.lot }) : t.clean}</span></button></li>)}</ul></div>
    <div className="sp" ref={space} onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift}><div className="ctr" onPointerDown={e => e.stopPropagation()}><div role="group" aria-label={t.view}><Pick on={!map} set={() => setMap(false)}>{t.globe}</Pick><Pick on={map} set={() => setMap(true)}>{t.map}</Pick></div>
      <div role="group" aria-label={t.speed}>{SPEEDS.map(s => <Pick key={s} on={rate === s} set={() => setRate(s)}>{s === 1 ? t.real : fill(t.fast, { n: s })}</Pick>)}</div>{!map && <div><Pick on={follow} set={() => setFollow(!follow)}>{t.follow}</Pick></div>}</div></div>
    {one && <div className="or"><h2 className="sn">{one.family} / {one.serial}</h2><p>{one.customer}, {fill(t.days, { n: one.days })}</p>{one.lot && <p className="susp">{fill(t.suspect, { n: one.qty, l: one.lot })}</p>}
      <dl><div className="full"><dt>{t.lat}</dt><dd>{p ? `${deg(p.lat, 'N', 'S')}, ${deg(p.lon, 'E', 'W')}` : '–'}</dd></div><div><dt>{t.alt}</dt><dd>{one.o.alt} km</dd></div><div><dt>{t.spd}</dt><dd>{speed(one.o.alt).toFixed(1)} km/s</dd></div></dl>
      <h3>{t.temp}</h3>{temp ? <div className="tmp"><svg viewBox="0 0 280 74" preserveAspectRatio="none" aria-hidden="true">{temp.v.map((q, i) => q.d && <rect key={i} x={(i / 50) * 280 - 2.9} width="5.9" height="74" />)}<path d={temp.line} /></svg><p><b>{temp.v[50].c.toFixed(1)} °C</b> <span>{dark ? t.shade : t.sunlit}</span></p></div> : <div className="tmp" />}
      <h3>{t.before}</h3><dl><div className="full"><dt>{t.leak}</dt><dd>{one.leak === null ? '–' : fill(t.lost, { v: one.leak.toFixed(2), l: LEAK_LIMIT.toFixed(2) })}</dd></div><div><dt>{t.thrust}</dt><dd>{one.thrust === null ? '–' : `${one.thrust.toFixed(1)} N`}</dd></div></dl>
      <a className="btn" href={`${pre}/control/parts/${one.serial}`}>{t.open}</a></div>}
    <p className="fine">{now ? `${new Date(now).toISOString().slice(0, 10)} ${hm(now)} UTC. ` : ''}{t.note}</p></div>
    <div className="app ob"><Tips><section><h2>{t.passes}</h2><p className="soft">{t.passesD}</p>
      <div className="gan"><div className="gx" aria-hidden="true">{from ? Array.from({ length: HOURS + 1 }, (_, i) => <span key={i} style={{ left: `${(i / HOURS) * 100}%` }}>{hm(from + i * 3600_000)}</span>) : null}</div>
        {(from ? next : orbits.map(c => ({ c, ps: [] as ReturnType<typeof passes> }))).map(({ c, ps }) => <div className={`gr${c.serial === sel ? ' on' : ''}`} key={c.serial}><button type="button" onClick={() => choose(c.serial)}>{c.serial}</button><div>{ps.map((q, i) => <i key={i} className={now > q.to ? 'past' : ''} style={{ left: `${((q.from - from) / 3600_000 / HOURS) * 100}%`, width: `${(Math.max(q.to - q.from, 60_000) / 3600_000 / HOURS) * 100}%` }} data-tip={fill(t.pass, { u: c.serial, s: q.station, a: hm(q.from), b: hm(q.to), e: Math.round(q.top) })} />)}{!!from && <u style={{ left: `${Math.min(100, ((now - from) / 3600_000 / HOURS) * 100)}%` }} />}</div></div>)}</div>
      <details><summary>{t.table}</summary><table><thead><tr>{t.cols.map(x => <th key={x} scope="col">{x}</th>)}</tr></thead><tbody>{next.flatMap(({ c, ps }) => ps.map((q, i) => <tr key={c.serial + i}><td>{c.serial}</td><td>{q.station}</td><td>{hm(q.from)}</td><td>{hm(q.to)}</td><td>{Math.round(q.top)}°</td></tr>))}</tbody></table></details></section></Tips>{children}</div></>;
}
