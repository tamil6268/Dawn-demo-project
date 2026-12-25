'use client';
import { useRouter } from 'next/navigation';
import { useId, useState, type ReactNode } from 'react';
import { fill, type Dict } from '@/lib/i18n';
import type { Person } from '@/lib/store';
export type T = Pick<Dict, 'sign' | 'err'>;
export const errText = (e: Dict['err'], code: string) => { const m = code.match(/^csv_line:(\d+)/); return m ? fill(e.csv_line, { n: m[1] }) : e[code] ?? e.other; };
export async function post(url: string, body: object): Promise<{ ok: boolean; data: any; error?: string }> {
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const data = await r.json(); return { ok: r.ok, data, error: r.ok ? undefined : data.error }; }
  catch { return { ok: false, data: null, error: 'network' }; }
}
export function Who({ people, t, value, set, id }: { people: Person[]; t: Dict['sign']; value: string; set: (v: string) => void; id: string }) {
  return <div className="who"><label htmlFor={id}>{t.who}</label><select id={id} value={value} onChange={e => set(e.target.value)}>{people.map(p => <option key={p.id} value={p.id}>{p.name}, {t[p.role]}</option>)}</select></div>;
}
/** One signer, one or more buttons, one place where the outcome is announced. */
export function Act({ url, body = {}, actions, people, engineer, t, done }: { url: string; body?: object; actions: { label: string; note?: string; body?: object; quiet?: boolean }[]; people: Person[]; engineer?: boolean; t: T; done?: string }) {
  const list = engineer ? people.filter(p => p.role === 'engineer') : people, id = useId(), router = useRouter();
  const [who, set] = useState(list[0].id), [busy, setBusy] = useState(-1), [msg, say] = useState<{ bad: boolean; text: string } | null>(null);
  const run = async (i: number) => {
    setBusy(i); say(null);
    const r = await post(url, { ...body, ...actions[i].body, signer: who });
    setBusy(-1); say(r.ok ? { bad: false, text: fill(done ?? t.sign.done, { a: r.data.stopped, b: r.data.notices }) } : { bad: true, text: errText(t.err, r.error!) });
    if (r.ok) router.refresh();
  };
  return <div className="act"><Who people={list} t={t.sign} value={who} set={set} id={id} />
    <div className="btns">{actions.map((a, i) => <div key={a.label}><button className={a.quiet ? 'btn q' : 'btn'} disabled={busy >= 0} onClick={() => run(i)}>{busy === i ? t.sign.busy : a.label}</button>{a.note && <p className="small soft">{a.note}</p>}</div>)}</div>
    {engineer && <p className="small soft">{t.sign.eng}</p>}<p role="status" className={msg?.bad ? 'msg bad' : 'msg'}>{msg?.text}</p></div>;
}
