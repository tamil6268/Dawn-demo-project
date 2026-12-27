'use client';
import Link from 'next/link'; import { usePathname } from 'next/navigation'; import { useState, type ReactNode } from 'react';
export function CtlTabs({ pre, tabs, label }: { pre: string; tabs: string[]; label: string }) {
  const p = usePathname().split('/control')[1] ?? '';
  return <nav className="tabs" aria-label={label}>{['', '/analytics', '/parts'].map((l, i) => <Link key={l} href={`${pre}/control${l}`} aria-current={(l ? p.startsWith(l) : !p) ? 'page' : undefined}>{tabs[i]}</Link>)}</nav>;
}
/** One tooltip for every mark inside that has data-tip. The numbers are also in a table, so nothing depends on hovering. */
export function Tips({ children, className }: { children: ReactNode; className?: string }) {
  const [tip, set] = useState<{ x: number; y: number; s: string } | null>(null);
  const show = (e: React.PointerEvent) => { const m = (e.target as Element).closest<HTMLElement>('[data-tip]'); set(m ? { x: Math.min(Math.max(e.clientX, 130), innerWidth - 130), y: e.clientY, s: m.dataset.tip! } : null); };
  return <div className={className} onPointerMove={show} onPointerDown={show} onPointerLeave={() => set(null)}>{children}{tip && <div className="hov" aria-hidden="true" style={{ left: tip.x, top: tip.y }}>{tip.s}</div>}</div>;
}
