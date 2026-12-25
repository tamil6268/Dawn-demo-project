import { record } from '@/lib/store';
export async function GET(_: Request, { params }: { params: Promise<{ serial: string }> }) {
  const r = await record((await params).serial);
  if (!r) return Response.json({ error: 'not_found' }, { status: 404 });
  const { unit, pack, match, design, items, steps, signed, tests, issues } = r;
  return Response.json({ note: 'Sample data from a portfolio project', generated: new Date().toISOString(), unit, complete: pack.have === pack.total, pack, match, design, items, steps, signed: signed.map(({ signer_id, ...s }) => s), tests, problems: issues },
    { headers: { 'Content-Disposition': `attachment; filename="data-pack-${unit.serial}.json"`, 'Cache-Control': 'no-store' } });
}
