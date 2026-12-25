import { z } from 'zod'; import { write } from '@/lib/http'; import { landed, noGo, retime, signFlight } from '@/lib/fly';
const signer = z.string().max(12);
const body = z.discriminatedUnion('action', [z.object({ action: z.literal('sign'), signer }), z.object({ action: z.literal('nogo'), signer, reason: z.enum(['weather', 'vehicle', 'crew']) }), z.object({ action: z.literal('retime'), signer }), z.object({ action: z.literal('landed'), signer })]);
export const POST = (req: Request) => write(req, '/api/turnaround', body, async b => b.action === 'sign' ? signFlight(b.signer) : b.action === 'nogo' ? noGo(b.signer, b.reason) : b.action === 'retime' ? retime(b.signer) : landed(b.signer));
