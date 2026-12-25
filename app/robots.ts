import { SITE } from '@/lib/page';
export default function robots() { return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: `${SITE}/sitemap.xml` }; }
