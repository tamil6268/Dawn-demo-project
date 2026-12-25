import Image from 'next/image'; import type { Metadata } from 'next'; import sun from '@/assets/orbital-sunrise.jpg';
import { SignIn } from '@/components/account'; import { meta, setup } from '@/lib/page';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang, t } = await setup(params); return { ...meta(lang, '/login', t.auth.login, t.auth.note), robots: { index: false } }; }
export default async function Login({ params }: P) { const { t, to } = await setup(params); return <div className="signin"><div className="pic"><Image src={sun} alt={t.home.alt[2]} fill quality={60} priority sizes="(max-width:900px) 100vw, 65vw" /></div><SignIn t={t.auth} next={to('/turnaround')} /></div>; }
