// Circular orbits over a turning Earth. The physics is real, the orbits are made up. No live satellite is tracked.
export const EARTH_KM = 6371, MU = 398600.4418, TAU = Math.PI * 2, RAD = Math.PI / 180;
export type Orbit = { alt: number; inc: number; node: number; phase: number };
export type Vec = [number, number, number];
export type Station = { id: string; lat: number; lon: number };
export const ORBITS: Record<string, Orbit> = {
  '0131': { alt: 525, inc: 97.5, node: 40, phase: 10 }, '0127': { alt: 610, inc: 53, node: 150, phase: 200 },
  '0118': { alt: 560, inc: 97.6, node: 115, phase: 120 }, '0079': { alt: 500, inc: 51.6, node: 260, phase: 300 },
  '0068': { alt: 575, inc: 70, node: 330, phase: 70 },
};
export const orbitOf = (serial: string): Orbit => ORBITS[serial] ?? { alt: 550, inc: 60, node: (+serial * 47) % 360 || 0, phase: (+serial * 83) % 360 || 0 };
export const STATIONS: Station[] = [
  { id: 'Invercargill', lat: -46.4, lon: 168.4 }, { id: 'Kiruna', lat: 67.9, lon: 20.2 },
  { id: 'Punta Arenas', lat: -53.2, lon: -70.9 }, { id: 'Hawaii', lat: 19.9, lon: -155.6 },
];
/** Seconds for one lap. */
export const period = (alt: number) => TAU * Math.sqrt((EARTH_KM + alt) ** 3 / MU);
export const speed = (alt: number) => Math.sqrt(MU / (EARTH_KM + alt));
export const unit = (lat: number, lon: number): Vec => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Angle between the stars and Greenwich. */
const spin = (ms: number) => ((280.46061837 + 360.98564736629 * (ms / 86400000 - 10957.5)) % 360) * RAD;

/** Where a satellite is, on axes that turn with the Earth. Lengths are in Earth radii. */
export function at(o: Orbit, ms: number) {
  const u = o.phase * RAD + (TAU * (ms / 1000 % period(o.alt))) / period(o.alt), n = o.node * RAD - spin(ms), i = o.inc * RAD, r = 1 + o.alt / EARTH_KM;
  const cu = Math.cos(u), su = Math.sin(u), dir: Vec = [Math.cos(n) * cu - Math.sin(n) * su * Math.cos(i), Math.sin(n) * cu + Math.cos(n) * su * Math.cos(i), su * Math.sin(i)];
  return { dir, r, lat: Math.asin(dir[2]) / RAD, lon: Math.atan2(dir[1], dir[0]) / RAD };
}
/** Direction of the sun, good to about a degree. */
export function sun(ms: number): Vec {
  const d = new Date(ms), day = (ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000;
  return unit(-23.44 * Math.cos((TAU * (day + 10)) / 365.25), 180 - ((ms % 86400000) / 86400000) * 360);
}
export function lit(o: Orbit, ms: number) { const p = at(o, ms), c = dot(p.dir, sun(ms)); return c > 0 || p.r * Math.sqrt(1 - c * c) > 1; }
/** Height above the horizon, in degrees, seen from a station. */
export function elevation(o: Orbit, s: Station, ms: number) {
  const p = at(o, ms), c = dot(p.dir, unit(s.lat, s.lon));
  return Math.atan2(c - 1 / p.r, Math.sqrt(Math.max(0, 1 - c * c))) / RAD;
}
export type Pass = { station: string; from: number; to: number; top: number };
export function passes(o: Orbit, from: number, hours: number, low = 5): Pass[] {
  const out: Pass[] = [], step = 30_000, end = from + hours * 3600_000;
  for (const s of STATIONS) {
    let open: Pass | null = null;
    for (let t = from; t <= end; t += step) {
      const e = elevation(o, s, t);
      if (e >= low) { if (open) { open.to = t; open.top = Math.max(open.top, e); } else open = { station: s.id, from: t, to: t, top: e }; }
      else if (open) { out.push(open); open = null; }
    }
    if (open) out.push(open);
  }
  return out.sort((a, b) => a.from - b.from);
}
/** A made-up tank temperature that warms in sunlight and cools in shadow. */
export function tankTemp(o: Orbit, ms: number) {
  let t = 0, w = 0; for (let k = 0; k < 24; k++) { const g = Math.exp(-k / 8); t += g * (lit(o, ms - k * 90_000) ? 21.5 : 13); w += g; } return t / w;
}
