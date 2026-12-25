import { z } from 'zod'; import { write } from '@/lib/http'; import { addTest, Refused } from '@/lib/store'; import { parseCsv } from '@/lib/rules'; import { curve, thrust } from '@/lib/seed';
const body = z.object({ serial: z.string().max(12), kind: z.enum(['leak', 'hotfire']), signer: z.string().max(12), csv: z.string().max(150_000).optional(), sample: z.enum(['pass', 'fail']).optional() }).refine(b => !!b.csv !== !!b.sample);
export const POST = (req: Request) => write(req, '/api/tests', body, async b => {
  let points;
  if (b.sample) points = b.kind === 'leak' ? curve(b.sample === 'pass' ? 0.05 : 0.17) : thrust(b.sample === 'pass' ? 20.1 : 17.6);
  else try { points = parseCsv(b.csv!); } catch (e) { throw new Refused(`csv_${(e as Error).message}`, 400); }
  return addTest(b.serial, b.kind, points, b.signer);
});
