import { notFound } from 'next/navigation'; import { Model } from '@/components/model'; import { built, fleet, lotUse } from '@/lib/control'; import { record } from '@/lib/store'; import { date, fill } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string; serial?: string[] }> };
export async function generateMetadata({ params }: P) { const { serial } = await params, { lang, t } = await setup(params); return meta(lang, '/control/parts', serial ? fill(t.ctl.pt.head, { u: serial[0] }) : t.ctl.tabs[2], lang === 'en' ? 'A propulsion unit you can turn and pull apart, with the lot, supplier and signature behind every part.' : t.ctl.pt.sub); }
export default async function Parts({ params }: P) {
  const { serial } = await params, { lang, t } = await setup(params), units = await built(); if (serial && serial.length > 1) notFound();
  const pick = serial?.[0] ?? (await fleet()).find(c => c.lot)?.serial ?? units[0]?.serial, r = units.some(u => u.serial === pick) ? await record(pick) : null; if (!r) notFound();
  const uses = await lotUse([...new Set(r.items.map(i => i.lot))]);
  const parts = r.items.map(i => { const l = uses.find(u => u.lot === i.lot)!; return { id: i.position, name: t.pos[i.position as keyof typeof t.pos], part: i.part, rev: i.rev, lot: i.lot, bad: i.lot_status !== 'ok', status: t.status[i.lot_status as keyof typeof t.status], qty: i.qty, by: i.signer, dev: i.deviation, from: l.supplier, got: date(lang, l.received_on, true), units: l.units }; });
  return <Model key={pick} parts={parts} family={r.unit.family} serial={pick!} stage={t.stages[r.unit.stage]} units={units.map(u => ({ serial: u.serial, label: `${u.family} / ${u.serial}, ${t.stages[u.stage].toLowerCase()}` }))} t={t.ctl.pt} record={t.ctl.record} pre={lang === 'mi' ? '/mi' : ''} />;
}
