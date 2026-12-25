import Link from 'next/link'; import { notFound } from 'next/navigation'; import { Act } from '@/components/act'; import { people, trace } from '@/lib/store'; import { fill, words } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string; id: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params), { id } = await params; return meta(lang, `/lots/${id}`, `${t.lots.cols[0]} ${id}`, lang === 'en' ? `Every unit that contains parts from lot ${id}, on the floor, shipped or in orbit.` : `${t.lots.cols[0]} ${id}.`); }
export default async function LotPage({ params }: P) {
  const { lang, t, to } = await setup(params), { id } = await params, r = await trace(id); if (!r) notFound();
  const { lot, units, notices } = r, staff = await people(), orbit = units.filter(u => u.stage === 7).length, w = t.trace, tt = { sign: t.sign, err: t.err };
  const row = Math.max(52, 380 / Math.max(units.length, 1)), H = Math.max(200, units.length * row), sum = Math.max(lot.fitted, 1), k = Math.min(8, (H - 40 - units.length * 4) / sum), hue = [2, 2, 2, 4, 5, 5, 5, 6];
  let y0 = (H - (sum * k + units.length * 4)) / 2;
  const where = (u: (typeof units)[number]) => u.stage === 7 ? fill(w.orbit, { n: u.days }) : u.stage === 6 ? w.shipped : fill(w.on, { s: t.stages[u.stage].toLowerCase() });
  return <div className="app"><div className="top"><div><h1>{units.length ? fill(units.length === 1 ? w.head1 : w.head, { l: id, n: words(lang, units.length).toLowerCase(), o: words(lang, orbit) }) : fill(w.head0, { l: id })}</h1><p className="soft">{fill(w.counts, { r: lot.received, f: lot.fitted, s: lot.received - lot.fitted })} {lang === 'en' && lot.note} {t.sample}</p></div></div>
    {units.length > 0 && <div className="flow" style={{ '--h': `${H}px` } as any}>
      <div className="lotbox"><div><b className="sn">{id}</b><span>{t.parts[lot.part]}</span></div><div><strong>{lot.fitted}</strong><span>{fill(w.fittedOf, { r: lot.received })}</span></div></div>
      <svg viewBox={`0 0 400 ${H}`} preserveAspectRatio="none" aria-hidden="true">{units.map((u, i) => { const h = u.qty * k, a = y0 + h / 2, b = row * (i + 0.5); y0 += h + 4; return <path key={u.serial} className={`draw s${hue[u.stage]}`} pathLength={1} style={{ animationDelay: `${i * 0.12}s` }} d={`M0 ${a}C200 ${a} 200 ${b} 400 ${b}`} strokeWidth={h} />; })}</svg>
      <ol>{units.map((u, i) => <li key={u.serial} style={{ '--d': `${0.7 + i * 0.12}s` } as any}><i className={`t${hue[u.stage]}`} /><Link className="sn" href={to(`/units/${u.serial}`)}>{u.family} / {u.serial}</Link><span className="soft">{fill(w.qty, { n: u.qty })}</span><span>{where(u)}</span></li>)}</ol></div>}
    <div className="next"><div><h2>{w.next}</h2>{lot.status === 'held' ? <p>{w.held}</p> : lot.status === 'flagged' ? <><p>{w.holdWhy}</p></> : <p>{w.nothing}</p>}{lot.status === 'flagged' && <Act url={`/api/lots/${id}/hold`} actions={[{ label: w.hold }]} people={staff} t={tt} done={w.did} />}</div>
      {notices.length > 0 && <div><h2>{w.notices}</h2><p className="small soft">{w.noticeNote}</p>{notices.map(n => <article key={n.serial} className="notice"><p lang="en">{n.body}</p>{n.signer ? <p className="signed">{fill(w.signed, { p: n.signer })}</p> : <Act url="/api/notices" body={{ lot: id, serial: n.serial }} actions={[{ label: w.sign, quiet: true }]} people={staff} engineer t={tt} />}</article>)}</div>}</div></div>;
}
