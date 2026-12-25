import { z } from 'zod'; import { write } from '@/lib/http'; import { addCheck } from '@/lib/fly';
const body = z.object({ id: z.uuid(), flight: z.number().int().min(1).max(1e6), check: z.string().max(30), ok: z.boolean(), value: z.number().finite().min(-1e4).max(1e4).nullable(), signer: z.string().max(12), taken_at: z.iso.datetime() });
export const POST = (req: Request) => write(req, '/api/checks', body, async r => ({ ...(await addCheck(r)), at: Date.now() }));
