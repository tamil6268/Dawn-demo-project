import { q } from './db.ts';
import { LEAK_LIMIT, THRUST } from './rules.ts';
export type Craft = { serial: string; family: string; customer: string; days: number; leak: number | null; thrust: number | null; lot: string | null; part: string | null; qty: number };
/** Every unit in space, and any suspect lot it carries. */
export const fleet = () => q<Craft>(`select u.serial, u.family, u.customer, (current_date - u.stage_since)::int days,
  (select result from tests where serial = u.serial and kind = 'leak' order by id desc limit 1) leak,
  (select result from tests where serial = u.serial and kind = 'hotfire' order by id desc limit 1) thrust, b.lot, b.part, coalesce(b.qty, 0)::int qty
  from units u left join lateral (select i.lot, i.part, sum(i.qty) qty from items i join lots l on l.id = i.lot where i.serial = u.serial and l.status <> 'ok' group by i.lot, i.part limit 1) b on true
  where u.stage = 7 order by u.serial desc`);

export type TestRow = { serial: string; family: string; kind: 'leak' | 'hotfire'; result: number; pass: boolean; at: string };
export type Mark = { step: number; title_en: string; title_mi: string; measure: string; lo: number; hi: number; serial: string; value: number; pass: boolean };
export async function analytics() {
  const tests = await q<TestRow>(`select t.serial, u.family, t.kind, t.result, t.pass, to_char(t.at, 'YYYY-MM-DD') at from tests t join units u using (serial) order by t.serial desc, t.id`);
  const marks = await q<Mark>(`select s.n step, s.title_en, s.title_mi, s.measure, s.lo, s.hi, r.serial, r.value, r.pass from readings r join steps s on s.n = r.step where s.measure is not null and r.part = 'first' and r.value is not null order by s.n, r.serial`);
  const months = await q<{ m: string; n: number }>(`select to_char(d, 'YYYY-MM') m, (select count(*)::int from readings where pass and date_trunc('month', taken_at at time zone 'UTC') = d) n
    from generate_series(date_trunc('month', now() at time zone 'UTC') - interval '11 months', date_trunc('month', now() at time zone 'UTC'), interval '1 month') d order by d`);
  const [{ open }] = await q<{ open: number }>('select count(*)::int open from problems where decision is null');
  return { tests, marks, months, open };
}
/** The reading that came closest to its limit, as a share of the allowed range. 0 is on the limit. */
export const room = (m: Pick<Mark, 'value' | 'lo' | 'hi'>) => Math.min(m.value - m.lo, m.hi - m.value) / (m.hi - m.lo);
export const LIMITS = { leak: LEAK_LIMIT, ...THRUST };

/** Units with something to look at. Kits that are still being picked have no parts fitted. */
export const built = () => q<{ serial: string; family: string; stage: number }>('select serial, family, stage from units u where stage > 1 order by stage desc, serial desc');
export const lotUse = (ids: string[]) => q<{ lot: string; units: number; name: string; supplier: string; received_on: string; note: string | null }>(
  `select l.id lot, l.name, l.supplier, l.received_on::text, l.note, count(distinct i.serial)::int units from lots l left join items i on i.lot = l.id where l.id = any($1) group by l.id`, [ids]);
