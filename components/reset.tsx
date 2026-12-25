'use client';
import { useState } from 'react'; import { post } from './act';
export function Reset({ label, done, fail }: { label: string; done: string; fail: string }) { const [m, say] = useState(''), [b, set] = useState(false); return <p className="btns"><button className="btn q" disabled={b} onClick={async () => { set(true); const r = await post('/api/reset', { confirm: true }); set(false); say(r.ok ? done : fail); }}>{label}</button><span role="status">{m}</span></p>; }
