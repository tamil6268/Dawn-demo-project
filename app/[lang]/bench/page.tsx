import Link from 'next/link'; import { floor, record } from '@/lib/store'; import { fill } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return meta(lang, '/bench', t.bench.title, lang === 'en' ? 'Pick a unit and sign build steps one at a time, with or without a connection.' : t.bench.pick); }
export default async function Bench({ params }: P) {
  const { lang, t, to } = await setup(params), units = await floor();
  const rows = []; for (const u of units) rows.push({ u, r: (await record(u.serial))! });
  return <div className="app narrow"><h1>{t.bench.pick}</h1><ul className="plist gap">{rows.map(({ u, r }) => { const s = r.left[0] && r.steps.find(x => x.n === r.left[0].step); return <li key={u.serial}><a href={to(`/bench/${u.serial}`)}><span className="sn">{u.family} / {u.serial}</span><strong>{r.open.length ? t.stopped : s ? (lang === 'mi' ? s.title_mi : s.title_en) : t.bench.none}</strong><span className="soft">{!r.open.length && s && fill(t.bench.next, { n: s.n })}</span></a></li>; })}</ul></div>;
}
