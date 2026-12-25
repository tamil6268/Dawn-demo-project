import { z } from 'zod'; import { write } from '@/lib/http'; import { advance } from '@/lib/store';
export const POST = async (req: Request, { params }: { params: Promise<{ serial: string }> }) => { const { serial } = await params; return write(req, '/api/units/advance', z.object({ signer: z.string().max(12) }), b => advance(serial, b.signer)); };
