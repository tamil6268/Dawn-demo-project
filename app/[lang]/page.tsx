import Image from 'next/image'; import Link from 'next/link';
import island from '@/assets/south-island.jpg'; import fire from '@/assets/hotfire.jpg'; import sun from '@/assets/orbital-sunrise.jpg';
import { meta, setup, SITE } from '@/lib/page';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return { ...meta(lang, '/', `Firstlight: ${lang === 'en' ? 'hardware traceability' : t.home.title}`, t.home.desc), title: { absolute: lang === 'en' ? 'Firstlight: traceability for propulsion hardware' : `Firstlight: ${t.home.title}` } }; }
const DATES = ['2 Feb', '11 Feb', '3 Mar', '19 Mar', '2 Apr', '14 Jul'];
export default async function Home({ params }: P) {
  const { t, to } = await setup(params), h = t.home;
  const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Firstlight', url: SITE, description: h.desc, applicationCategory: 'BusinessApplication', operatingSystem: 'Any', inLanguage: ['en-NZ', 'mi'], isAccessibleForFree: true };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    <section className="hero"><Image src={island} alt={h.alt[0]} fill preload fetchPriority="high" quality={60} sizes="(max-width:900px) 220vw, 100vw" />
      <div className="hc"><h1>{h.title}</h1><div><p>{h.lead}</p><Link className="btn" href={to('/floor')}>{h.open}</Link><Link className="btn q" href={to('/lots/NB-2291')}>{h.trace}</Link></div></div>
      <div className="life"><p><span className="sn">SN 0142</span> <span className="soft">{h.life}</span></p><ol>{h.steps.map((s, i) => <li key={s}><i className={`t${i + 1}`} style={{ '--i': i } as any} /><strong>{s}</strong><span className="soft">{DATES[i]}</span></li>)}</ol></div></section>
    <section className="why"><div className="pic"><Image src={fire} alt={h.alt[1]} fill quality={60} sizes="(max-width:900px) 100vw, 53vw" /></div><div className="rise"><h2>{h.whyT}</h2><p>{h.why1}</p><p>{h.why2}</p><Link className="btn" href={to('/units/0147')}>{h.record}</Link></div></section>
    <section className="moments">{h.moments.map(([a, b, c, l]) => <article key={l} className="rise"><h2>{a}</h2><p>{b}</p><Link href={to(l)}>{c}</Link></article>)}</section>
    <section className="sun"><Image src={sun} alt={h.alt[2]} fill quality={60} sizes="100vw" /><div className="rise"><h2>{h.end}</h2></div></section></>;
}
