import { isEmbedded, q } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET() { try { await q('select 1'); return Response.json({ ok: true, database: (await isEmbedded()) ? 'embedded' : 'postgres' }); } catch { return Response.json({ ok: false }, { status: 503 }); } }
