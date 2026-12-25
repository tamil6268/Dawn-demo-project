// Drafts are assembled from records by template. No language model runs here, and the UI says so.
// To use one, replace these functions and keep the same inputs, sources and engineer signature.
import { LEAK_LIMIT, THRUST } from './rules.ts';
export type Source = { label: string; href: string };
export type Draft = { draft: string; sources: Source[] };
const unit = (serial: string): Source => ({ label: `Unit ${serial} record`, href: `/units/${serial}` });

export function readingDraft(serial: string, s: { n: number; title_en: string; measure: string | null; lo: number | null; hi: number | null }, value: number): Draft {
  const side = value > (s.hi ?? 0) ? `${(value - (s.hi ?? 0)).toFixed(1)} ${s.measure} above` : `${((s.lo ?? 0) - value).toFixed(1)} ${s.measure} below`;
  return {
    draft: `Step ${s.n}, "${s.title_en}", read ${value} ${s.measure}. The limit is ${s.lo} to ${s.hi} ${s.measure}, so the reading is ${side} it. Suggested next check: confirm the tool's calibration date, then inspect the joint before repeating the step.`,
    sources: [unit(serial), { label: `Step ${s.n} limits`, href: `/bench/${serial}` }],
  };
}
export function testDraft(serial: string, kind: 'leak' | 'hotfire', result: number): Draft {
  return {
    draft: kind === 'leak'
      ? `The leak test on ${serial} lost ${result.toFixed(2)} bar in the hold. The limit is ${LEAK_LIMIT.toFixed(2)} bar. Suggested next check: inspect the feed valve seat and its seals first, then repeat the hold at the same temperature.`
      : `The hot fire on ${serial} averaged ${result.toFixed(2)} N. The limit is ${THRUST.lo} to ${THRUST.hi} N. Suggested next check: compare feed pressure during the burn with the last passing unit.`,
    sources: [unit(serial)],
  };
}
export function lotDraft(serial: string, lot: string, name: string, qty: number, note: string | null): Draft {
  return {
    draft: `Unit ${serial} contains ${qty} parts from lot ${lot} (${name.toLowerCase()}). ${note ?? ''} Suggested next step: hold the unit where it is until retained samples from the lot are tested.`.replace(/  +/g, ' '),
    sources: [unit(serial), { label: `Lot ${lot} trace`, href: `/lots/${lot}` }],
  };
}
export function noticeBody(serial: string, family: string, lot: string, name: string, qty: number, leak: number | null) {
  return `Your unit ${family} / ${serial} contains ${qty} parts from lot ${lot} (${name.toLowerCase()}). ${leak === null ? 'We are checking its acceptance records.' : `Its acceptance leak test lost ${leak.toFixed(2)} bar against a limit of ${LEAK_LIMIT.toFixed(2)}.`} We are testing retained samples from the lot and will confirm the result with you.`;
}
export const recordingDraft = (seconds: number, at: number) =>
  `The flight 65 recording shows the radio link dropped for ${seconds} seconds, ${at} seconds into the climb. The link came back by itself. Suggested next check: inspect the antenna connector and cable first, then run the link test for 60 seconds.`;
export function checkDraft(c: { title_en: string; measure: string | null; lo: number | null; hi: number | null }, value: number | null, part: { name_en: string; used: number; lim: number; spares: number } | null, last: number) {
  const found = c.measure && value !== null ? `"${c.title_en}" read ${value} ${c.measure}. The limit is ${c.lo} to ${c.hi} ${c.measure}.` : `"${c.title_en}" did not pass after flight ${last}.`;
  const life = part ? ` ${part.name_en}: ${part.used} of ${part.lim} flights used, ${part.spares} in store.` : '';
  return `${found}${life} Suggested next step: an engineer looks at it on the vehicle, then the check is repeated.`;
}
