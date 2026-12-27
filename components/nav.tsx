'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Dict, Lang } from '@/lib/i18n';
import { Account, Theme } from './account';
export function Nav({ lang, t, fly, ctl, auth }: { lang: Lang; t: Dict['nav']; fly: string; ctl: string; auth: Dict['auth'] }) {
  const p = usePathname().replace(/^\/(mi|en)(?=\/|$)/, '') || '/', pre = lang === 'mi' ? '/mi' : '';
  const links = [['/control', ctl, /^\/control/], ['/floor', t.floor, /^\/(floor|units)/], ['/lots', t.lots, /^\/lots/], ['/problems', t.problems, /^\/problems/], ['/bench', t.bench, /^\/bench/], ['/turnaround', fly, /^\/turnaround/], ['/about', t.about, /^\/about/]] as const;
  return <header className={p === '/' ? 'bar over' : 'bar'}>
    <Link className="logo" href={pre || '/'}><svg viewBox="0 0 26 20" aria-hidden="true"><path d="M0 16a13 13 0 0 1 26 0z" fill="#dba53a" /><path d="M0 18h26" stroke="currentColor" strokeWidth="3" /></svg>Firstlight</Link>
    <nav aria-label={t.menu}>{links.map(([h, l, m]) => <Link key={h} href={pre + h} aria-current={m.test(p) ? 'page' : undefined}>{l}</Link>)}</nav>
    <form action="/api/find" role="search"><input type="hidden" name="lang" value={lang} /><input name="q" type="search" aria-label={t.find} placeholder={t.find} maxLength={40} required /></form>
    <div className="lang"><a href={p} lang="en" hrefLang="en-NZ" aria-current={lang === 'en' ? 'true' : undefined}>English</a><a href={p === '/' ? '/mi' : `/mi${p}`} lang="mi" hrefLang="mi" aria-current={lang === 'mi' ? 'true' : undefined}>Māori</a></div>
    <Theme label={auth.theme} /><Account t={auth} login={`${pre}/login`} />
  </header>;
}
