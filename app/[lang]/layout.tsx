import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import { Nav } from '@/components/nav';
import { SITE, setup } from '@/lib/page';
import '../globals.css';
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], display: 'swap', variable: '--font' });
export const metadata: Metadata = { metadataBase: new URL(SITE), title: { default: 'Firstlight', template: '%s | Firstlight' }, applicationName: 'Firstlight' };
export const viewport: Viewport = { themeColor: '#143a68', width: 'device-width', initialScale: 1 };
export const generateStaticParams = () => [{ lang: 'en' }, { lang: 'mi' }];
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, t, to } = await setup(params);
  return <html lang={lang === 'en' ? 'en-NZ' : 'mi'} className={archivo.variable} data-scroll-behavior="smooth"><body>
    <a className="skip" href="#main">{t.nav.skip}</a><Nav lang={lang} t={t.nav} fly={t.fly.nav} />
    <main id="main">{children}</main>
    <footer>{t.draftNote && <p>{t.draftNote}</p>}<p>{t.home.legal} <a href={to('/about')}>{t.nav.about}</a></p></footer></body></html>;
}
