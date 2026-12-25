import Link from 'next/link'; import { notFound } from 'next/navigation'; import { Act } from '@/components/act'; import { people, problem } from '@/lib/store'; import { date, fill } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string; id: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params), { id } = await params; return meta(lang, `/problems/${id}`, id, lang === 'en' ? `What stopped the unit, the evidence, and the engineer decision for problem ${id}.` : `${t.prob.title} ${id}.`); }
export default async function ProblemPage({ params }: P) {
  const { lang, t, to } = await setup(params), { id } = await params, p = await problem(id); if (!p) notFound();
  return <div className="app narrow"><h1>{fill(t.prob.kinds[p.kind], { ...p.data, lot: p.lot })}</h1><p className="soft">{p.id}, <Link href={to(`/units/${p.serial}`)}>{p.family} / {p.serial}</Link>. {fill(t.prob.opened, { t: date(lang, p.opened) })}</p>
    <h2 className="gap">{t.prob.draft}</h2><blockquote lang="en">{p.draft}</blockquote><p className="small soft">{t.prob.note}</p>
    <p className="src">{t.prob.sources}: {p.sources.map((s, i) => <span key={s.href}>{i > 0 && ', '}<Link href={to(s.href)}>{s.label}</Link></span>)}</p>
    <h2 className="gap">{t.prob.decide}</h2>{p.decision ? <p className="signed">{fill(t.prob.by, { d: t.prob[p.decision], p: p.signer, t: date(lang, p.closed) })}</p> : <Act url={`/api/problems/${id}`} engineer people={await people()} t={{ sign: t.sign, err: t.err }} actions={[{ label: t.prob.rework, note: t.prob.reworkD[p.kind], body: { decision: 'rework' } }, { label: t.prob.accept, note: t.prob.acceptD, body: { decision: 'accept' }, quiet: true }]} />}</div>;
}
