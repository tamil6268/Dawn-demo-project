'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fill, type Dict } from '@/lib/i18n';
import type { Person } from '@/lib/store';
import { errText, post, Who } from './act';
export function Upload({ serial, kind, people, t }: { serial: string; kind: 'leak' | 'hotfire'; people: Person[]; t: Pick<Dict, 'test' | 'sign' | 'err'> }) {
  const router = useRouter(), [who, set] = useState(people[0].id), [busy, setBusy] = useState(false), [msg, say] = useState<{ bad: boolean; text: string } | null>(null);
  const send = async (b: object) => {
    setBusy(true); say(null);
    const r = await post('/api/tests', { serial, kind, signer: who, ...b });
    setBusy(false); say(!r.ok ? { bad: true, text: errText(t.err, r.error!) } : r.data.pass ? { bad: false, text: t.test.passed } : { bad: true, text: t.test.failed });
    if (r.ok) router.refresh();
  };
  return <div className="act"><h3>{fill(t.test.title, { k: t.test[kind] })}</h3><p className="small soft">{fill(t.test.help, { c: kind === 'leak' ? t.test.leakCols : t.test.hotfireCols })}</p>
    <Who people={people} t={t.sign} value={who} set={set} id="tester" />
    <div className="btns"><label className="btn file">{t.test.file}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) f.size > 150_000 ? say({ bad: true, text: t.err.csv_long }) : send({ csv: (await f.text()) || ' ' }); }} /></label>
      <button className="btn q" disabled={busy} onClick={() => send({ sample: 'pass' })}>{t.test.good}</button><button className="btn q" disabled={busy} onClick={() => send({ sample: 'fail' })}>{t.test.bad}</button></div>
    <p role="status" className={msg?.bad ? 'msg bad' : 'msg'}>{msg?.text}</p></div>;
}
