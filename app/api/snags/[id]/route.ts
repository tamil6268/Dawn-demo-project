import { z } from 'zod'; import { write } from '@/lib/http'; import { decideSnag } from '@/lib/fly';
export const POST = async (req: Request, { params }: { params: Promise<{ id: string }> }) => { const { id } = await params; return write(req, '/api/snags', z.object({ decision: z.enum(['repaired', 'replaced', 'accept']), signer: z.string().max(12) }), b => decideSnag(id, b.decision, b.signer)); };
