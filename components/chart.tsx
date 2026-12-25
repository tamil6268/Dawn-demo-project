import { LEAK_LIMIT, THRUST, type Point } from '@/lib/rules';
/** Leak: pressure against the fail line. Hot fire: thrust inside its band. */
export function Chart({ kind, points, label, limit, unit }: { kind: 'leak' | 'hotfire'; points: Point[]; label: string; limit: string; unit: string }) {
  const leak = kind === 'leak', ys = points.map(p => p[1]), first = ys[0], end = points[points.length - 1];
  const lims = leak ? [first - LEAK_LIMIT] : [THRUST.lo, THRUST.hi];
  let lo = Math.min(...ys, ...lims), hi = Math.max(...ys, ...lims); const pad = (hi - lo) * 0.14; lo -= pad; hi += pad;
  const x = (v: number) => 58 + ((v - points[0][0]) / (end[0] - points[0][0])) * 446, y = (v: number) => 14 + ((hi - v) / (hi - lo)) * 206;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('');
  const ticks = leak ? [first, ...lims] : lims, n = leak ? 2 : 1;
  const showEnd = leak && Math.min(...ticks.map(v => Math.abs(y(v) - y(end[1])))) > 4;
  return <svg className="chart" viewBox="0 0 520 252" role="img" aria-label={label}>
    <rect x="58" width="446" y={y(lims[0])} height={220 - y(lims[0])} className="fail" />{!leak && <rect x="58" width="446" y="14" height={y(lims[1]) - 14} className="fail" />}
    {lims.map(v => <path key={v} d={`M58 ${y(v)}H504`} className="lim" />)}
    {ticks.map(v => <text key={v} x="50" y={y(v) + 5} textAnchor="end">{v.toFixed(n)}</text>)}
    <text x="66" y={y(lims[0]) + 18} className="limt">{limit}</text>
    <path className="line draw" pathLength={1} d={d} />
    {showEnd && <text x="504" y={y(end[1]) + (y(lims[0]) - y(end[1]) > 0 && y(lims[0]) - y(end[1]) < 30 ? -9 : y(end[1]) > 190 ? -9 : -9)} textAnchor="end" className="endt">{end[1].toFixed(2)}</text>}
    <text x="58" y="244">0 {unit}</text><text x="504" y="244" textAnchor="end">{Math.round(end[0] - points[0][0])} {unit}</text></svg>;
}
