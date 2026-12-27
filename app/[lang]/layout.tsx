import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { Nav } from '@/components/nav';
import { SITE, setup } from '@/lib/page';
import '../globals.css';
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], display: 'swap', variable: '--font' });
export const metadata: Metadata = { metadataBase: new URL(SITE), title: { default: 'Firstlight', template: '%s | Firstlight' }, applicationName: 'Firstlight' };
export const viewport: Viewport = { themeColor: '#143a68', width: 'device-width', initialScale: 1 };
// Runs before the first paint, so a dark page never flashes white.
const THEME = `try{var t=localStorage.getItem('fl-theme')}catch(e){}document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')`;
export const generateStaticParams = () => [{ lang: 'en' }, { lang: 'mi' }];
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, t, to } = await setup(params);
  return <html lang={lang === 'en' ? 'en-NZ' : 'mi'} className={archivo.variable} data-scroll-behavior="smooth" suppressHydrationWarning><body>
    <script dangerouslySetInnerHTML={{ __html: THEME }} />
    <a className="skip" href="#main">{t.nav.skip}</a><Nav lang={lang} t={t.nav} fly={t.fly.nav} ctl={t.ctl.nav} auth={t.auth} />
    <main id="main">{children}</main>
    <footer>{t.draftNote && <p>{t.draftNote}</p>}<p>{t.home.legal} <a href={to('/about')}>{t.nav.about}</a></p></footer>
    {/* The counting script only exists on Vercel, so it stays off everywhere else. */}
    {process.env.VERCEL && <Analytics />}</body></html>;
}
