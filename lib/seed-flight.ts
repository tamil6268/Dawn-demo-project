import type { Q } from './db.ts';
import { recordingDraft } from './drafts.ts';

export const VEHICLE = 'Kārearea 02';
type C = [id: string, zone: string, title: string, mi: string, ask: string, kind: string, minutes: number, part?: string | null, measure?: string, lo?: number, hi?: number];
const CHECKS: C[] = [
  ['heat-shield', 'nose', 'Heat shield', 'Pare wera', 'Heat shield: any chips, cracks or lifted edges?', 'look', 5],
  ['air-probes', 'nose', 'Air data probes', 'Ngā inenga hau', 'Air data probes: blocked or bent?', 'look', 3],
  ['camera-window', 'nose', 'Camera window', 'Matapihi kāmera', 'Camera window: scratched or marked?', 'look', 2],
  ['battery', 'avionics', 'Battery voltage', 'Ngaohiko pūhiko', 'Read the battery voltage at rest', 'measure', 4, 'battery', 'V', 46, 54],
  ['self-test', 'avionics', 'Computer self test', 'Whakamātau rorohiko', 'Run the computer self test. Did every line pass?', 'test', 6],
  ['radio-link', 'avionics', 'Radio link', 'Hononga reo irirangi', 'Run the radio link test for 60 seconds. Did it hold?', 'test', 5],
  ['oxidiser-leak', 'tanks', 'Oxidiser leak check', 'Turuturu hāora', 'Pressure lost from the oxidiser side in 5 minutes', 'measure', 6, 'seals', 'bar', 0, 0.1],
  ['fuel-leak', 'tanks', 'Fuel leak check', 'Turuturu kora', 'Pressure lost from the fuel side in 5 minutes', 'measure', 6, null, 'bar', 0, 0.1],
  ['relief-valves', 'tanks', 'Relief valves', 'Ngā parāwae tuku', 'Relief valves: do both lift and reseat?', 'test', 5],
  ['tank-straps', 'tanks', 'Tank straps', 'Ngā here kura', 'Tank straps: loose, stretched or worn?', 'look', 4],
  ['nozzle', 'engine', 'Nozzle', 'Ngutu pana', 'Nozzle: any cracks or hot spots?', 'look', 5],
  ['igniter-spark', 'engine', 'Igniter spark', 'Kora whakakā', 'Fire the igniter dry. Is the spark steady?', 'test', 4, 'igniter'],
  ['valve-timing', 'engine', 'Valve timing', 'Wā parāwae', 'Read the main valve opening time', 'measure', 5, null, 'ms', 18, 26],
  ['injector', 'engine', 'Injector', 'Werohanga', 'Injector: any blocked or eroded holes?', 'look', 6],
  ['mount-bolts', 'engine', 'Engine mount bolts', 'Ngā pine pūkaha', 'Read the engine mount bolt torque', 'measure', 5, null, 'Nm', 27, 33],
  ['leading-edges', 'wings', 'Leading edges', 'Ngā mata parirau', 'Leading edges: any dents or heat marks?', 'look', 5],
  ['controls', 'wings', 'Control surfaces', 'Ngā mata whakahaere', 'Move each control surface to its stops. Free and full?', 'test', 5],
  ['skins', 'wings', 'Wing skins', 'Ngā kiri parirau', 'Wing skins: any bubbles or soft spots?', 'look', 5],
  ['fasteners', 'wings', 'Fasteners', 'Ngā pine', 'Wing fasteners: any loose or missing?', 'look', 4],
  ['tyres', 'gear', 'Main tyres', 'Ngā wīra matua', 'Main tyres: any cuts, or cord showing?', 'look', 5, 'tyres'],
  ['brake-pin', 'gear', 'Brake wear pin', 'Pine pereki', 'Read the brake wear pin', 'measure', 6, null, 'mm', 2, 9],
  ['door-latches', 'gear', 'Gear door latches', 'Ngā raka tatau', 'Gear door latches: do all three lock?', 'test', 4],
];
const OPEN = ['radio-link', 'tank-straps', 'valve-timing', 'injector', 'mount-bolts', 'tyres', 'brake-pin', 'door-latches'];

export async function seedFlight(q: Q) {
  await q(`insert into people (id, name, role) values ('rt', 'R. Tane', 'lead'), ('hb', 'H. Brandt', 'lead') on conflict do nothing`);
  // No times are stored yet. The sample clock starts at the first change, so a visitor never opens on a flight that left last week.
  await q(`insert into turnarounds (flight, vehicle) values (66, $1)`, [VEHICLE]);
  const parts: unknown[][] = [
    ['igniter', 'Igniter', 'Pūwhakakā', 19, 20, 4, 'IG-0207', 40], ['tyres', 'Main tyres', 'Ngā wīra matua', 11, 15, 0, null, 35],
    ['seals', 'Oxidiser valve seals', 'Ngā hīri parāwae', 42, 60, 2, 'SV-0118', 90], ['pump', 'Feed pump', 'Papu whāngai', 28, 50, 1, 'FP-0033', 120], ['battery', 'Battery pack', 'Pūhiko', 35, 80, 1, 'BP-0061', 25],
  ];
  for (const p of parts) await q('insert into life_parts (id, name_en, name_mi, used, lim, spares, spare_lot, change_minutes) values ($1,$2,$3,$4,$5,$6,$7,$8)', p);
  for (const [i, [id, zone, en, mi, ask, kind, minutes, part, measure, lo, hi]] of CHECKS.entries())
    await q('insert into checks (id, sort, zone, title_en, title_mi, ask_en, kind, minutes, part, measure, lo, hi) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [id, i, zone, en, mi, ask, kind, minutes, part ?? null, measure ?? null, lo ?? null, hi ?? null]);
  const crew = ['jv', 'sk', 'lm'], done = CHECKS.filter(c => !OPEN.includes(c[0]));
  for (const [i, [id, , , , , , , , , lo, hi]] of done.entries()) {
    const at = new Date(Date.now() - (70 - i * 4) * 60_000).toISOString();
    await q('insert into check_runs (id, flight, check_id, ok, value, signer, taken_at, received_at) values ($1, 66, $2, true, $3, $4, $5, $5)', [crypto.randomUUID(), id, hi === undefined ? null : +(lo! + (hi - lo!) * 0.4).toFixed(2), crew[i % 3], at]);
  }
  await q(`insert into snags (id, flight, check_id, data, draft) values ('F-12', 66, 'radio-link', $1, $2)`, [JSON.stringify({ seconds: 4, at: 41 }), recordingDraft(4, 41)]);
  await q(`insert into audit (what, ref, detail) values ('snag.opened', 'flight-66', '{"id":"F-12","check":"Radio link"}')`);
}
