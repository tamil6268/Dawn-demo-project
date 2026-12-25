import { z } from 'zod'; import { write } from '@/lib/http'; import { decide } from '@/lib/store';
export const POST = async (req: Request, { params }: { params: Promise<{ id: string }> }) => { const { id } = await params; return write(req, '/api/problems', z.object({ decision: z.enum(['accept', 'rework']), signer: z.string().max(12) }), b => decide(id, b.decision, b.signer)); };
