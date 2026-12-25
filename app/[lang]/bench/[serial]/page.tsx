import { notFound } from 'next/navigation'; import { Bench } from '@/components/bench'; import { people, record } from '@/lib/store'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string; serial: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params), { serial } = await params; return meta(lang, `/bench/${serial}`, `${t.bench.title} ${serial}`, lang === 'en' ? `Build steps for unit ${serial}, usable offline.` : `${t.bench.list}, ${serial}.`); }
export default async function BenchUnit({ params }: P) {
  const { lang, t } = await setup(params), { serial } = await params, r = await record(serial); if (!r) notFound();
  return <Bench key={serial} rendered={Date.now()} lang={lang} t={{ bench: t.bench, sign: t.sign, err: t.err }} serial={serial} family={r.unit.family} shipped={r.unit.stage > 5} problem={r.open[0]?.id ?? null} steps={r.steps} people={await people()} signed={r.signed.map(s => ({ step: s.step, part: s.part, value: s.value, signer: s.signer_id }))} />;
}
