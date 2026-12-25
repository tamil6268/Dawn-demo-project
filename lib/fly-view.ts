import { fill, plural, type Dict, type Lang } from './i18n';
import { ZONES } from './rules';
import type { Part, Snag, Turnaround } from './fly';
export const partName = (lang: Lang, p: Pick<Part, 'name_en' | 'name_mi'>) => (lang === 'mi' ? p.name_mi : p.name_en);
export const checkTitle = (lang: Lang, c: { title_en: string; title_mi: string }) => (lang === 'mi' ? c.title_mi : c.title_en);
export const snagTitle = (t: Dict['fly'], lang: Lang, s: Snag) => s.data.seconds ? fill(t.radio, s.data) : fill(s.measure && s.data.value !== null ? t.read : t.failed, { c: checkTitle(lang, s), value: s.data.value, m: s.measure });
export const zoneInfo = (f: Turnaround, t: Dict['fly'], lang: Lang) => ZONES.map(id => {
  const cs = f.checks.filter(c => c.zone === id), signed = cs.filter(c => c.signer).length;
  return { id, name: t.zones[id], signed, state: cs.some(c => c.snag) ? 'bad' as const : signed === cs.length ? 'done' as const : signed ? 'part' as const : 'none' as const, checks: cs.map(c => ({ id: c.id, title: checkTitle(lang, c), state: c.snag ? 'bad' as const : c.signer ? 'done' as const : 'open' as const })) };
});
/** The one-line answer, and why. */
export function verdict(f: Turnaround, t: Dict['fly'], lang: Lang) {
  const v = { f: f.flight, v: f.vehicle };
  if (f.status === 'go') return { head: fill(t.go, v), sub: fill(t.goD, { a: f.signoffs[0]?.name, b: f.signoffs[1]?.name }) };
  if (f.status === 'nogo') return { head: fill(t.nogo, v), sub: `${t.nogoD[f.reason ?? 'vehicle']} ${t.lateD}` };
  if (f.late) return { head: fill(t.late, v), sub: t.lateD };
  if (!f.blockers.length) return { head: t.ready, sub: t.readyD };
  if (f.open.length || f.problems.length) return { head: t.notReady, sub: fill(t.open, { ...v, c: plural(t.checks, f.open.length), p: plural(t.problems, f.problems.length) }) };
  const p = f.parts.find(x => x.used + 1 > x.lim)!; return { head: t.notReady, sub: fill(t.partD, { p: partName(lang, p) }) };
}
