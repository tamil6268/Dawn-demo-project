'use client';
import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { useEffect, useRef, useState, useSyncExternalStore } from 'react'; import { fill, type Dict } from '@/lib/i18n';
/** Sample accounts. Nothing here protects a page: it only changes what the header shows on this device. */
export const ACCOUNTS = [
  { id: 'am', name: 'A. Moore', mark: 'AM', email: 'a.moore@firstlight.example', role: 'engineer' },
  { id: 'jv', name: 'J. Visser', mark: 'JV', email: 'j.visser@firstlight.example', role: 'technician' },
  { id: 'hb', name: 'H. Brandt', mark: 'HB', email: 'h.brandt@firstlight.example', role: 'lead' },
];
const KEY = 'fl-user', first = ACCOUNTS[0].id; let memory = first; // memory covers browsers that block storage
const read = () => { try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; } };
const watch = (f: () => void) => { addEventListener('fl-user', f); addEventListener('storage', f); return () => { removeEventListener('fl-user', f); removeEventListener('storage', f); }; };
export const setUser = (id: string) => { memory = id; try { localStorage.setItem(KEY, id); } catch {} dispatchEvent(new Event('fl-user')); };
export const useUser = () => { const id = useSyncExternalStore(watch, read, () => first); return ACCOUNTS.find(a => a.id === id) ?? null; };

export function Theme({ label }: { label: string }) {
  const flip = () => { const el = document.documentElement, next = el.dataset.theme === 'dark' ? 'light' : 'dark', go = () => { el.dataset.theme = next; try { localStorage.setItem('fl-theme', next); } catch {} }; if (document.startViewTransition) document.startViewTransition(go); else go(); };
  return <button className="theme" aria-label={label} title={label} onClick={flip}>
    <svg className="moon" viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 12.4A7 7 0 0 1 7.6 3.5a7 7 0 1 0 8.9 8.9z" fill="currentColor" /></svg>
    <svg className="sun1" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.8" fill="currentColor" /><path d="M10 1.5v2.4M10 16.1v2.4M1.5 10h2.4M16.1 10h2.4M4 4l1.7 1.7M14.3 14.3 16 16M16 4l-1.7 1.7M5.7 14.3 4 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>;
}
export function Account({ t, login }: { t: Dict['auth']; login: string }) {
  const user = useUser(), [open, set] = useState(false), box = useRef<HTMLDivElement>(null), router = useRouter();
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) set(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { set(false); box.current?.querySelector('button')?.focus(); } };
    addEventListener('pointerdown', out); addEventListener('keydown', esc); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [open]);
  if (!user) return <Link className="btn login" href={login}>{t.login}</Link>;
  return <div className="me" ref={box}><button aria-expanded={open} aria-label={fill(t.menu, { n: user.name })} onClick={() => set(!open)}><span className="av">{user.mark}</span><span className="mt">{user.name}<small>{user.email}</small></span></button>
    {open && <div className="menu"><p><strong>{user.name}</strong></p><p className="soft">{user.email}</p><p className="soft">{t.role[user.role]}</p><hr /><p className="soft">{t.sample}</p>
      <Link className="btn q" href={login} onClick={() => set(false)}>{t.change}</Link><button className="btn" onClick={() => { set(false); setUser('out'); router.push(login); }}>{t.logout}</button></div>}</div>;
}
export function SignIn({ t, next }: { t: Dict['auth']; next: string }) {
  const user = useUser(), [picked, pick] = useState(''), router = useRouter(), a = ACCOUNTS.find(x => x.id === picked) ?? user ?? ACCOUNTS[0];
  return <form className="box" onSubmit={e => { e.preventDefault(); setUser(a.id); router.push(next); }}><h1>{t.title}</h1>{!user && <p role="status">{t.out}</p>}
    <fieldset className="accts"><legend>{t.pick}</legend>{ACCOUNTS.map(x => <label key={x.id}><input type="radio" name="account" checked={x.id === a.id} onChange={() => pick(x.id)} /><span className="av" aria-hidden="true">{x.mark}</span><span><b>{x.name}</b><span className="small soft">{t.role[x.role]}</span></span></label>)}</fieldset>
    <label className="fld">{t.email}<input readOnly value={a.email} /></label><label className="fld">{t.pass}<input readOnly value="••••••••••" /></label>
    <button className="btn">{t.login}</button><p className="small soft">{t.note}</p></form>;
}
