import { z } from 'zod'; import { write } from '@/lib/http'; import { holdLot } from '@/lib/store';
export const POST = async (req: Request, { params }: { params: Promise<{ id: string }> }) => { const { id } = await params; return write(req, '/api/lots/hold', z.object({ signer: z.string().max(12) }), b => holdLot(id, b.signer)); };
