import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { dict, isLang, path, type Lang } from './i18n';
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
export async function setup(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return { lang, t: dict[lang], to: (p: string) => path(lang, p) };
}
export const meta = (lang: Lang, p: string, title: string, description: string): Metadata => ({
  title, description,
  alternates: { canonical: path(lang, p), languages: { 'en-NZ': path('en', p), mi: path('mi', p), 'x-default': path('en', p) } },
  openGraph: { title, description, url: path(lang, p), siteName: 'Firstlight', type: 'website', locale: lang === 'mi' ? 'mi_NZ' : 'en_NZ' },
});
