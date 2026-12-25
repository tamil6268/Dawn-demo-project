import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';
import { Refused } from './store';
const g = globalThis as typeof globalThis & { __http?: Map<string, { n: number; ms: number }> };
export const httpStats = (g.__http ??= new Map());
const say = (level: string, o: object) => console.log(JSON.stringify({ level, time: new Date().toISOString(), ...o }));

/** Wraps a write: same-site check, input check, one log line, one place for errors. */
export async function write<T>(req: Request, route: string, schema: ZodType<T>, fn: (body: T) => Promise<unknown>) {
  const t0 = performance.now(); let status = 200, body: unknown;
  try {
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) throw new Refused('cross_site', 403);
    const text = await req.text();
    if (text.length > 200_000) throw new Refused('too_large', 413);
    let json: unknown; try { json = JSON.parse(text || '{}'); } catch { throw new Refused('bad_input', 400); }
    const input = schema.safeParse(json);
    if (!input.success) throw new Refused('bad_input', 400);
    body = (await fn(input.data)) ?? { ok: true };
  } catch (e) {
    if (e instanceof Refused) { status = e.status; body = { error: e.code }; }
    else if ((e as { code?: string }).code === '23505') { status = 409; body = { error: 'already_signed' }; }
    else { status = 500; body = { error: 'other' }; say('error', { route, msg: e instanceof Error ? e.message : String(e) }); }
  }
  const ms = Math.round(performance.now() - t0), key = `${route}|${status}`, s = httpStats.get(key) ?? { n: 0, ms: 0 };
  httpStats.set(key, { n: s.n + 1, ms: s.ms + ms });
  say(status >= 500 ? 'error' : 'info', { route, status, ms });
  return NextResponse.json(body, { status });
}
