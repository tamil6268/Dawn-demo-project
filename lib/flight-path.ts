// The made-up flight as a path over the ground. Distances are km from the middle of the satellite picture.
import { FLIGHT_SECONDS as END, SIGNALS } from './signals.ts';
import type { Zone } from './rules.ts';
export const LAND = { w: 160, h: 133.2 }; // the picture covers 169.4 to 171.4 east, 43.5 to 44.7 south
const curve = (p: [number, number][]) => (t: number) => {
  let i = p.findIndex(q => q[0] > t) - 1; if (i < 0) i = t <= p[0][0] ? 0 : p.length - 2;
  const g = (k: number) => p[Math.max(0, Math.min(p.length - 1, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], w = c[0] - b[0], u = Math.max(0, Math.min(1, (t - b[0]) / w));
  // A slope of zero at every peak, so the curve never overshoots a real point.
  const s = (l: number[], m: number[], r: number[]) => { const x = (m[1] - l[1]) / (m[0] - l[0] || 1), y = (r[1] - m[1]) / (r[0] - m[0] || 1); return x * y <= 0 ? 0 : (2 * x * y) / (x + y); }, m0 = s(a, b, c) * w, m1 = s(b, c, d) * w;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * b[1] + (u ** 3 - 2 * u ** 2 + u) * m0 + (3 * u ** 2 - 2 * u ** 3) * c[1] + (u ** 3 - u ** 2) * m1;
};
export const height = curve([[0, 0], [9, 0], [20, 0.8], [43, 4.6], [66, 10], [88, 17], [100, 19.8], [118, 21.3], [140, 19.5], [168, 14], [200, 7.5], [240, 2.8], [270, 0.6], [286, 0], [300, 0]]);
export const speed = curve([[0, 0], [10, 300], [43, 1100], [88, 3000], [130, 2100], [168, 1900], [200, 900], [240, 480], [286, 260], [300, 0]]);

const LOOP: [number, number][] = [[0, 0], [6, 14], [16, 28], [30, 34], [40, 26], [36, 12], [24, 2], [10, -4]], START: [number, number] = [-13, -20], N = 400;
const spline = (u: number): [number, number] => { const n = LOOP.length, x = u * n, i = Math.floor(x), f = x - i, p = [-1, 0, 1, 2].map(k => LOOP[(i + k + n) % n]); return [0, 1].map(k => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * f + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * f * f + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * f ** 3)) as [number, number]; };
const gone = [0]; for (let t = 1; t <= END; t++) gone.push(gone[t - 1] + (speed(t - 1) + speed(t)) / 7200);
const raw = Array.from({ length: N + 1 }, (_, i) => spline(i / N)), len = [0]; for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
export const DISTANCE = gone[END], K = DISTANCE / len[N];
const at = (km: number): [number, number] => { const s = Math.max(0, Math.min(len[N], km / K)); let i = len.findIndex(v => v >= s); if (i < 1) i = 1; const f = (s - len[i - 1]) / (len[i] - len[i - 1]); return [0, 1].map(k => START[k] + K * (raw[i - 1][k] + (raw[i][k] - raw[i - 1][k]) * f)) as [number, number]; };
/** East and north in km, heading in radians clockwise from north, climb and bank for the model. */
export function where(t: number) {
  const i = Math.min(END - 1, Math.floor(t)), km = gone[i] + (gone[i + 1] - gone[i]) * (t - i), p = at(km), dir = (d: number) => { const a = at(Math.max(0, d - 1.5)), b = at(Math.min(DISTANCE, d + 1.5)); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, h = dir(km);
  const turn = Math.atan2(Math.sin(dir(km + 3) - dir(km - 3)), Math.cos(dir(km + 3) - dir(km - 3))), v = Math.max(speed(t), 200) / 3600, climb = Math.atan2((height(Math.min(END, t + 1)) - height(Math.max(0, t - 1))) / 2, v), up = Math.min(1, height(t) / 0.5);
  return { e: p[0], n: p[1], heading: h, climb: climb * up, bank: Math.max(-0.7, Math.min(0.7, turn * 1.1)) * up, km };
}
export type Graph = { id: string; zone: Zone | null; unit: string; max: number; digits: number; at: (t: number) => number; limit?: number; low?: boolean };
const LIMIT: Partial<Record<Zone, [number, boolean?]>> = { nose: [360], avionics: [50, true], tanks: [12, true], engine: [23], wings: [95], gear: [10.5] };
export const GRAPHS: Graph[] = [
  { id: 'height', zone: null, unit: 'km', max: 24, digits: 1, at: height }, { id: 'speed', zone: null, unit: 'km/h', max: 3300, digits: 0, at: speed },
  ...(['nose', 'engine', 'tanks', 'wings', 'avionics', 'gear'] as Zone[]).map(z => ({ id: z, zone: z, unit: SIGNALS[z].unit, max: SIGNALS[z].max, digits: SIGNALS[z].max < 50 ? 1 : 0, at: SIGNALS[z].at, limit: LIMIT[z]![0], low: LIMIT[z]![1] })),
];
/** The reading nearest its limit in the whole flight. */
export const extreme = (g: Graph) => { let t = 0; for (let i = 1; i <= END; i++) if (g.low ? g.at(i) < g.at(t) : g.at(i) > g.at(t)) t = i; return { t, v: g.at(t) }; };
export const broke = (g: Graph) => { const { v } = extreme(g); return g.limit !== undefined && (g.low ? v < g.limit : v > g.limit); };
