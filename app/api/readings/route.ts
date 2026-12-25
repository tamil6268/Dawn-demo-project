import { z } from 'zod'; import { write } from '@/lib/http'; import { addReading } from '@/lib/store';
const body = z.object({ id: z.uuid(), serial: z.string().max(12), step: z.number().int().min(1).max(99), part: z.enum(['first', 'second']), value: z.number().finite().min(-1e4).max(1e4).nullable(), signer: z.string().max(12), taken_at: z.iso.datetime() });
export const POST = (req: Request) => write(req, '/api/readings', body, async r => ({ ...(await addReading(r)), at: Date.now() }));
