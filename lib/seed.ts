import type { Q } from './db.ts';
import { judge, type Point } from './rules.ts';
import { lotDraft, testDraft } from './drafts.ts';

const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const stamp = (n: number, h = 2) => `${day(n)}T0${h}:15:00Z`;
export const NOTE = 'The supplier revised its hardness report for this lot.';

export function curve(lost: number, start = 24): Point[] {
  return Array.from({ length: 31 }, (_, m) => {
    const settle = (1 - Math.exp(-m / 9)) / (1 - Math.exp(-30 / 9));
    const ripple = m % 30 ? Math.sin(m * 2.3) * lost * 0.025 : 0;
    return [m, +(start - lost * settle + ripple).toFixed(4)];
  });
}
export const thrust = (mean: number): Point[] =>
  Array.from({ length: 41 }, (_, i) => [+(i * 0.25).toFixed(2), +(mean + Math.sin(i * 1.7) * 0.18).toFixed(3)]);

export async function seed(q: Q) {
  const many = async (table: string, cols: string, rows: unknown[][]) => {
    const w = rows[0].length;
    await q(`insert into ${table} (${cols}) values ${rows.map((_, r) => `(${rows[0].map((_, c) => `$${r * w + c + 1}`).join(',')})`).join(',')}`, rows.flat());
  };
  await many('people', 'id,name,role', [
    ['am', 'A. Moore', 'engineer'], ['tw', 'T. Walker', 'engineer'],
    ['jv', 'J. Visser', 'technician'], ['sk', 'S. Kaur', 'technician'], ['lm', 'L. Martin', 'technician'],
  ]);
  await many('lots', 'id,part,name,supplier,received,received_on,status,note', [
    ['NB-2291', 'SL-9', 'Valve seat seals', 'Harbour Seals', 48, day(-330), 'flagged', NOTE],
    ['NB-2287', 'SL-9', 'Valve seat seals', 'Harbour Seals', 40, day(-338), 'ok', null],
    ['NB-2304', 'SL-9', 'Valve seat seals', 'Harbour Seals', 60, day(-60), 'ok', null],
    ['TI-0418', 'T20', 'Printed thrusters', 'In house', 16, day(-340), 'ok', null],
    ['IN-7732', 'TK-4', 'Propellant tanks', 'In house', 36, day(-350), 'ok', null],
    ['FV-1190', 'FV-2', 'Feed valves', 'Port Hills Valves', 20, day(-345), 'ok', null],
    ['HT-0265', 'HT-6', 'Heater sets', 'Thermal South', 25, day(-345), 'ok', null],
    ['CN-0094', 'CN-3', 'Controllers', 'In house', 18, day(-345), 'ok', null],
  ]);
  const U: [string, string, number, number, number | null, number, number, string][] = [
    // serial, family, stage, days in stage, due in days, kits done, kits total, customer
    ['0149', 'Kea 5', 5, 1, 2, 14, 14, 'Customer B'], ['0147', 'Kea 7', 4, 2, 7, 14, 14, 'Customer A'],
    ['0151', 'Kea 7', 3, 3, 24, 14, 14, 'Customer D'], ['0087', 'Tūī', 3, 1, 28, 9, 9, 'Customer C'],
    ['0088', 'Tūī', 2, 5, 30, 9, 9, 'Customer C'], ['0052', 'Kea 15', 2, 4, 37, 18, 18, 'Customer E'],
    ['0153', 'Kea 5', 1, 2, 44, 14, 14, 'Customer B'], ['0089', 'Tūī', 1, 1, 49, 9, 9, 'Customer F'],
    ['0155', 'Kea 7', 0, 6, 56, 9, 14, 'Customer A'],
    ['0144', 'Kea 7', 6, 21, null, 14, 14, 'Customer D'], ['0131', 'Kea 5', 7, 164, null, 14, 14, 'Customer B'],
    ['0079', 'Tūī', 7, 280, null, 9, 9, 'Customer C'], ['0127', 'Kea 15', 7, 172, null, 18, 18, 'Customer E'],
    ['0118', 'Kea 7', 7, 196, null, 14, 14, 'Customer A'], ['0068', 'Tūī', 7, 296, null, 9, 9, 'Customer F'],
  ];
  await many('units', 'serial,family,design_rev,customer,stage,stage_since,due,kit_done,kit_total',
    U.map(([s, f, st, d, due, kd, kt, c]) => [s, f, 'F', c, st, day(-d), due === null ? null : day(due), kd, kt]));
  const P: [string, string, string, string][] = [
    ['thruster', 'T20', 'D', 'TI-0418'], ['oxidiser', 'TK-4', 'B', 'IN-7732'], ['fuel', 'TK-4', 'B', 'IN-7732'],
    ['valve', 'FV-2', 'C', 'FV-1190'], ['heater', 'HT-6', 'A', 'HT-0265'], ['controller', 'CN-3', 'E', 'CN-0094'],
  ];
  await many('design', 'family,position,sort,part,rev', ['Kea 5', 'Kea 7', 'Kea 15', 'Tūī'].flatMap(f => P.map((p, i) => [f, p[0], i, p[1], p[2]])));
  const flagged: Record<string, number> = { '0088': 4, '0052': 6, '0151': 6, '0144': 6, '0131': 5, '0079': 4 };
  const early = ['0127', '0118', '0068'];
  const seals: Record<string, number> = { 'Kea 5': 5, 'Kea 7': 6, 'Kea 15': 6, 'Tūī': 4 };
  const crew = ['jv', 'sk', 'lm'];
  for (const [i, [serial, family, stage]] of U.entries()) {
    const fit = stage === 0 ? [] : stage === 1 ? P.slice(1, 3) : P;
    if (!fit.length) continue;
    await many('items', 'serial,position,part,rev,lot,qty,signed_by,deviation', fit.map((p, k) => {
      const dev = serial === '0147' && p[0] === 'valve';
      return [serial, p[0], p[1], dev ? 'B' : p[2], p[3], 1, crew[(i + k) % 3], dev ? 'DV-0031, approved by A. Moore' : null];
    }));
    if (stage > 1) await q(`insert into items (serial,parent_id,position,part,rev,lot,qty,signed_by)
      select serial, id, 'seal', 'SL-9', 'A', $2, $3, signed_by from items where serial=$1 and position='valve'`,
      [serial, flagged[serial] ? 'NB-2291' : early.includes(serial) ? 'NB-2287' : 'NB-2304', seals[family]]);
  }
  const S: [number, string, string, string | null, number | null, number | null, boolean][] = [
    [1, 'Check the kit against the parts list', 'Tirohia ngā wāhanga ki te rārangi', null, null, null, false],
    [2, 'Inspect the tank welds', 'Tirohia ngā hono o te kura', null, null, null, false],
    [3, 'Purge the feed line, read oxygen', 'Horoia te paipa, pānuitia te hāora', 'ppm', 0, 50, false],
    [4, 'Tighten the thruster bracket', 'Whakakikitia te taura pana', 'Nm', 5.4, 6.6, false],
    [5, 'Tighten the oxidiser line', 'Whakakikitia te paipa hāora', 'Nm', 8.1, 9.9, false],
    [6, 'Tighten the fuel line', 'Whakakikitia te paipa kora', 'Nm', 8.1, 9.9, false],
    [7, 'Measure heater resistance', 'Inea te ātete o te whakamahana', 'ohm', 46, 54, false],
    [8, 'Measure controller bonding', 'Inea te hono o te pūmana', 'milliohm', 0, 2.5, false],
    [9, 'Tighten the feed valve fitting', 'Whakakikitia te parāwae whāngai', 'Nm', 10.8, 13.2, true],
    [10, 'Record final dry mass', 'Tuhia te papatipu whakamutunga', 'kg', 11.4, 12.6, false],
    [11, 'Fit the protective covers', 'Whakauruhia ngā uhi tiaki', null, null, null, false],
    [12, 'Close out and seal the crate', 'Katia, hīritia te pouaka', null, null, null, true],
  ];
  await many('steps', 'n,title_en,title_mi,measure,lo,hi,second', S);
  const done: Record<string, number> = { '0149': 11, '0147': 9, '0151': 9, '0087': 9, '0088': 5, '0052': 6, '0153': 2, '0089': 1, '0144': 12, '0131': 12, '0079': 12, '0127': 12, '0118': 12, '0068': 12 };
  const rows: unknown[][] = [];
  U.forEach(([serial, , , d], i) => S.slice(0, done[serial] ?? 0).forEach(([n, , , , lo, hi, second]) => {
    const value = lo === null ? null : +(lo + (hi! - lo) * (0.35 + ((i * 7 + n * 3) % 10) / 30)).toFixed(1);
    const at = stamp(-d - (13 - n)), signer = crew[(i + n) % 3];
    rows.push([crypto.randomUUID(), serial, n, 'first', value, true, signer, at, at]);
    if (second && serial !== '0147') rows.push([crypto.randomUUID(), serial, n, 'second', value, true, crew[(i + n + 1) % 3], at, at]);
  }));
  await many('readings', 'id,serial,step,part,value,pass,signer,taken_at,received_at', rows);
  const T: [string, 'leak' | 'hotfire', Point[], number][] = [
    ['0149', 'leak', curve(0.05), -8], ['0149', 'hotfire', thrust(20.1), -4], ['0147', 'leak', curve(0.04), -3],
    ['0151', 'leak', curve(0.16), -3], ['0144', 'leak', curve(0.06), -40], ['0144', 'hotfire', thrust(19.8), -34],
    ['0131', 'leak', curve(0.03), -200], ['0131', 'hotfire', thrust(20.2), -195], ['0079', 'leak', curve(0.05), -320], ['0079', 'hotfire', thrust(20.0), -314],
    ['0127', 'leak', curve(0.07), -206], ['0127', 'hotfire', thrust(20.6), -201], ['0118', 'leak', curve(0.04), -226], ['0118', 'hotfire', thrust(19.6), -221],
    ['0068', 'leak', curve(0.06), -322], ['0068', 'hotfire', thrust(20.3), -316],
  ];
  await many('tests', 'serial,kind,points,result,pass,at', T.map(([s, k, p, d]) => { const j = judge(k, p); return [s, k, JSON.stringify(p), j.result, j.pass, stamp(d)]; }));
  const a = testDraft('0151', 'leak', 0.16), b = lotDraft('0088', 'NB-2291', 'Valve seat seals', 4, NOTE);
  await many('problems', 'id,serial,lot,kind,data,draft,sources,opened_at', [
    ['P-1041', '0151', null, 'leak', JSON.stringify({ result: 0.16 }), a.draft, JSON.stringify(a.sources), stamp(-3, 4)],
    ['P-1042', '0088', 'NB-2291', 'lot', JSON.stringify({ qty: 4 }), b.draft, JSON.stringify(b.sources), stamp(0, 0)],
  ]);
  await many('audit', 'at,who,what,ref', [[stamp(-3, 4), null, 'problem.opened', '0151'], [stamp(0, 0), null, 'lot.flagged', 'NB-2291'], [stamp(0, 0), null, 'problem.opened', '0088']]);
}
