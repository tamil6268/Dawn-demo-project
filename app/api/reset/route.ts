import { z } from 'zod'; import { write } from '@/lib/http'; import { reset } from '@/lib/db';
export const POST = (req: Request) => write(req, '/api/reset', z.object({ confirm: z.literal(true) }), () => reset());
