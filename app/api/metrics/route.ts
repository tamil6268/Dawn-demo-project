import { q } from '@/lib/db'; import { httpStats } from '@/lib/http'; import { STAGES } from '@/lib/rules';
export const dynamic = 'force-dynamic';
export async function GET() {
  const t0 = performance.now();
  const [stages, [n], readings, [lag]] = [
    await q<{ stage: number; n: number }>('select stage, count(*)::int n from units group by stage'),
    await q<{ open: number; oldest: number; held: number }>(`select count(*) filter (where decision is null)::int "open", coalesce(extract(epoch from now() - min(opened_at) filter (where decision is null)), 0)::float8 oldest, (select count(*)::int from lots where status = 'held') held from problems`),
    await q<{ pass: boolean; n: number }>('select pass, count(*)::int n from readings group by pass'),
    await q<{ s: number }>(`select coalesce(max(extract(epoch from received_at - taken_at)), 0)::float8 s from readings where received_at > now() - interval '1 hour'`),
  ];
  const out: string[] = [], m = (name: string, type: string, help: string, rows: [string, number][]) => out.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`, ...rows.map(([l, v]) => `${name}${l} ${v}`));
  m('firstlight_units', 'gauge', 'Units at each stage', STAGES.map((s, i) => [`{stage="${s}"}`, stages.find(x => x.stage === i)?.n ?? 0]));
  m('firstlight_problems_open', 'gauge', 'Problems waiting for an engineer', [['', n.open]]);
  m('firstlight_problem_oldest_seconds', 'gauge', 'Age of the oldest open problem', [['', Math.round(n.oldest)]]);
  m('firstlight_lots_held', 'gauge', 'Lots on hold', [['', n.held]]);
  m('firstlight_readings', 'gauge', 'Readings stored, by result', [true, false].map(p => [`{result="${p ? 'pass' : 'fail'}"}`, readings.find(r => r.pass === p)?.n ?? 0]));
  m('firstlight_offline_lag_seconds', 'gauge', 'Longest wait from signing to arrival in the last hour', [['', Math.max(0, Math.round(lag.s))]]);
  const http = [...httpStats].map(([k, v]) => [k.split('|'), v] as const);
  m('firstlight_writes_total', 'counter', 'Write requests', http.map(([[r, s], v]) => [`{route="${r}",status="${s}"}`, v.n]));
  m('firstlight_write_ms_total', 'counter', 'Time spent on writes', http.map(([[r, s], v]) => [`{route="${r}",status="${s}"}`, v.ms]));
  m('firstlight_db_probe_ms', 'gauge', 'Time to run the queries on this page', [['', Math.round(performance.now() - t0)]]);
  return new Response(out.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8', 'Cache-Control': 'no-store' } });
}
