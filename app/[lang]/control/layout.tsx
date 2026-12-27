import type { ReactNode } from 'react'; import { CtlTabs } from '@/components/ctltabs'; import { setup } from '@/lib/page';
export default async function ControlLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, t } = await setup(params);
  return <><CtlTabs pre={lang === 'mi' ? '/mi' : ''} tabs={t.ctl.tabs} label={t.ctl.nav} />{children}</>;
}
