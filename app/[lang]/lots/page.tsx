import Link from 'next/link'; import { lots } from '@/lib/store'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return meta(lang, '/lots', t.lots.title, lang === 'en' ? 'Supplier and in-house lots: how many parts arrived, how many are fitted and which lots are flagged.' : t.lots.sub); }
export default async function Lots({ params }: P) {
  const { t, to } = await setup(params), c = t.lots.cols;
  return <div className="app"><div className="top"><div><h1>{t.lots.title}</h1><p className="soft">{t.lots.sub} {t.sample}</p></div></div><table className="stack big"><thead><tr>{c.map(x => <th key={x}>{x}</th>)}</tr></thead><tbody>{(await lots()).map(l => <tr key={l.id} className={l.status === 'ok' ? '' : 'flag'}><td data-l={c[0]}><Link className="sn" href={to(`/lots/${l.id}`)}>{l.id}</Link></td><td data-l={c[1]}>{t.parts[l.part]}</td><td data-l={c[2]}>{l.supplier}</td><td data-l={c[3]}>{l.received}</td><td data-l={c[4]}>{l.fitted}</td><td data-l={c[5]}>{l.received - l.fitted}</td><td data-l={c[6]}>{t.status[l.status]}</td></tr>)}</tbody></table></div>;
}
