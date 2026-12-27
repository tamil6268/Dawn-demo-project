import Link from 'next/link'; import { Orbit } from '@/components/orbit'; import { fleet } from '@/lib/control'; import { turnaround } from '@/lib/fly'; import { problems } from '@/lib/store'; import { fill, words } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return meta(lang, '/control', t.ctl.nav, t.ctl.desc); }
export default async function Control({ params }: P) {
  const { lang, t, to } = await setup(params), c = t.ctl, [craft, all, f] = await Promise.all([fleet(), problems(), turnaround()]);
  const bad = craft.filter(x => x.lot), open = all.filter(p => !p.decision), n = words(lang, craft.length);
  return <Orbit craft={craft} t={c} pre={lang === 'mi' ? '/mi' : ''} head={<><h1>{bad.length ? fill(c.head, { b: words(lang, bad.length), n: n.toLowerCase() }) : fill(c.head0, { n })}</h1>{bad[0] && <p>{fill(c.sub, { l: bad[0].lot })} <Link href={to(`/lots/${bad[0].lot}`)}>{c.trace}</Link></p>}</>}>
    <section className="gnd"><h2>{c.ground}</h2>
      <article><h3>{fill(c.flight, { f: f.flight, a: f.checks.length - f.open.length, b: f.checks.length })}</h3><div className="prog"><i style={{ width: `${((f.checks.length - f.open.length) / f.checks.length) * 100}%` }} /></div><Link href={to('/turnaround')}>{c.openFlight}</Link></article>
      {!open.length && <p>{c.none}</p>}{open.slice(0, 3).map(p => <article key={p.id}><h3 className="sn">{p.family} / {p.serial}</h3><p>{fill(t.prob.kinds[p.kind], { ...p.data, lot: p.lot })}</p><Link href={to(`/problems/${p.id}`)}>{t.floor.review}</Link></article>)}</section>
  </Orbit>;
}
