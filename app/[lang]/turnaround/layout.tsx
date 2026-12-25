import type { ReactNode } from 'react'; import { FlyTabs } from '@/components/flytabs'; import { turnaround } from '@/lib/fly'; import { setup } from '@/lib/page';
export default async function FlyLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, t } = await setup(params), f = await turnaround();
  return <><FlyTabs pre={lang === 'mi' ? '/mi' : ''} tabs={t.fly.tabs} label={t.fly.nav} zone={f.open[0]?.zone ?? 'nose'} />{children}<p className="safety">{t.fly.safety}</p></>;
}
