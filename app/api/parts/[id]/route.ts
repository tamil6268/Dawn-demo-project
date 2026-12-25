import { z } from 'zod'; import { write } from '@/lib/http'; import { partAction } from '@/lib/fly';
export const POST = async (req: Request, { params }: { params: Promise<{ id: string }> }) => { const { id } = await params; return write(req, '/api/parts', z.object({ action: z.enum(['plan', 'order', 'receive', 'change']), signer: z.string().max(12) }), b => partAction(id, b.action, b.signer)); };
