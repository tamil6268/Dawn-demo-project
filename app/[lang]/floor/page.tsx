import Link from 'next/link'; import { floor, problems } from '@/lib/store'; import { date, fill, words } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return meta(lang, '/floor', t.floor.title, lang === 'en' ? 'Every propulsion unit in the workshop, the stage it is at, and which ones are stopped and why.' : t.floor.sub); }
export default async function Floor({ params }: P) {
  const { lang, t, to } = await setup(params), units = await floor(), open = (await problems()).filter(p => !p.decision);
  const n = units.filter(u => u.problem).length, ship = units.find(u => u.stage === 5 && !u.problem);
  const note = (u: (typeof units)[number]) => u.problem ? t.stopped : u.stage === 0 ? fill(t.kits, { a: u.kit_done, b: u.kit_total }) : u.stage === 5 ? fill(t.left, { n: u.left }) : fill(t.day, { n: u.days });
  return <div className="app"><div className="top"><div><h1>{fill(t.floor.head[Math.min(n, 2)], { n: words(lang, n), t: words(lang, units.length).toLowerCase() })}</h1><p className="soft">{n ? t.floor.sub : t.floor.subOk} {t.sample}</p></div><Link className="btn" href={to('/bench')}>{t.floor.start}</Link></div>
    <div className="fl"><div className="rows"><div className="hd" aria-hidden="true"><span>{t.unit}</span>{t.stages.slice(0, 6).map(s => <span key={s}>{s}</span>)}<span>{t.due}</span></div>
      {units.map((u, r) => <Link key={u.serial} className="row" href={to(`/units/${u.serial}`)} style={{ '--r': r } as any}><span className="sn">{u.family} / {u.serial}</span>
        <span className="cells"><span className="vh">{t.stages[u.stage]}: </span>{t.stages.slice(0, 6).map((s, i) => <u key={s} style={{ '--i': i } as any} className={i < u.stage ? `t${i + 1}` : i === u.stage ? (u.problem ? 'no' : 'on') : ''}>{i === u.stage ? note(u) : ''}</u>)}</span><span className="small now">{t.stages[u.stage]}</span><span className="small">{date(lang, u.due)}</span></Link>)}</div>
      <aside className="stop"><h2>{t.floor.needs}</h2>{!open.length && <p>{t.floor.none}</p>}
        {open.map(p => <article key={p.id}><h3 className="sn">{p.family} / {p.serial}</h3><p>{fill(t.prob.kinds[p.kind], { ...p.data, lot: p.lot })}. {p.days > 0 ? fill(t.floor.since, { n: p.days }) : t.floor.today}</p><Link href={to(`/problems/${p.id}`)}>{t.floor.review}</Link></article>)}
        {ship && <article><h3>{t.floor.next}</h3><p>{fill(t.floor.nextBody, { u: `${ship.family} / ${ship.serial}`, n: ship.left })}</p><Link href={to(`/units/${ship.serial}/pack`)}>{t.floor.pack}</Link></article>}</aside></div></div>;
}
