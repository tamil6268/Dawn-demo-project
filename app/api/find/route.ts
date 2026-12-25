import { NextResponse } from 'next/server'; import { q } from '@/lib/db'; import { path } from '@/lib/i18n';
export async function GET(req: Request) {
  const url = new URL(req.url), lang = url.searchParams.get('lang') === 'mi' ? 'mi' : 'en', s = (url.searchParams.get('q') ?? '').trim().slice(0, 40);
  const code = s.split('/').pop()!.trim().toUpperCase();
  const [hit] = await q<{ to: string }>(`select '/units/' || serial "to" from units where serial = $1 or serial = lpad($1, 4, '0') union all select '/lots/' || id from lots where id = $1 union all select '/problems/' || id from problems where id = $1 union all select '/turnaround/check/' || c.zone from snags s join checks c on c.id = s.check_id where s.id = $1 limit 1`, [code]);
  return new NextResponse(null, { status: 303, headers: { Location: path(lang, hit?.to ?? (s ? '/not-found' : '/floor')) } });
}
