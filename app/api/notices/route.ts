import { z } from 'zod'; import { write } from '@/lib/http'; import { signNotice } from '@/lib/store';
export const POST = (req: Request) => write(req, '/api/notices', z.object({ lot: z.string().max(20), serial: z.string().max(12), signer: z.string().max(12) }), b => signNotice(b.lot, b.serial, b.signer));
