import { SITE } from '@/lib/page'; import { path } from '@/lib/i18n';
export default function sitemap() { return ['/', '/floor', '/lots', '/lots/NB-2291', '/problems', '/bench', '/about'].flatMap(p => (['en', 'mi'] as const).map(l => ({ url: SITE + path(l, p), alternates: { languages: { 'en-NZ': SITE + path('en', p), mi: SITE + path('mi', p) } } }))); }
