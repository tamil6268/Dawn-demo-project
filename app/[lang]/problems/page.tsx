import Link from 'next/link'; import { problems, type Problem } from '@/lib/store'; import { date, fill } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return meta(lang, '/problems', t.prob.title, lang === 'en' ? 'Readings, tests and lots that stopped a unit, and the engineer decision that closed each one.' : t.prob.title); }
export default async function Problems({ params }: P) {
  const { lang, t, to } = await setup(params), all = await problems();
  const list = (ps: Problem[]) => ps.length ? <ul className="plist">{ps.map(p => <li key={p.id}><Link href={to(`/problems/${p.id}`)}><span className="sn">{p.id}</span><strong>{fill(t.prob.kinds[p.kind], { ...p.data, lot: p.lot })}</strong><span className="soft">{p.family} / {p.serial}, {fill(p.decision ? t.prob.by : t.prob.opened, { t: date(lang, p.closed ?? p.opened), d: p.decision && t.prob[p.decision], p: p.signer })}</span></Link></li>)}</ul> : <p className="soft">{t.prob.none}</p>;
  return <div className="app narrow"><h1>{t.prob.title}</h1><h2 className="gap">{t.prob.open}</h2>{list(all.filter(p => !p.decision))}<h2 className="gap">{t.prob.closed}</h2>{list(all.filter(p => p.decision))}</div>;
}
