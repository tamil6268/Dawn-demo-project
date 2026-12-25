'use client';
import Link from 'next/link'; import { usePathname, useRouter } from 'next/navigation'; import { useEffect } from 'react';
export function FlyTabs({ pre, tabs, label, zone }: { pre: string; tabs: string[]; label: string; zone: string }) {
  const p = usePathname(), links = ['', `/check/${zone}`, '/parts', '/decision'];
  return <nav className="tabs" aria-label={label}>{links.map((l, i) => { const on = i === 1 ? p.includes('/turnaround/check/') : p.endsWith(`/turnaround${l}`); return i === 1 ? <a key={l} href={`${pre}/turnaround${l}`} aria-current={on ? 'page' : undefined}>{tabs[i]}</a> : <Link key={l} href={`${pre}/turnaround${l}`} aria-current={on ? 'page' : undefined}>{tabs[i]}</Link>; })}</nav>;
}
/** Redraws the page each minute while someone is looking, so the clock stays right. */
export function Live() {
  const r = useRouter();
  useEffect(() => { const i = setInterval(() => { if (!document.hidden && navigator.onLine) r.refresh(); }, 60_000); return () => clearInterval(i); }, [r]);
  return null;
}
