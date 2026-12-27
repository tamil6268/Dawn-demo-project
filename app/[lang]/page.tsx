import Image from 'next/image'; import Link from 'next/link';
import island from '@/assets/south-island.jpg'; import fire from '@/assets/hotfire.jpg'; import sun from '@/assets/orbital-sunrise.jpg';
import { Sensors } from '@/components/sensors'; import { Tip } from '@/components/tip'; import { VEHICLE } from '@/lib/seed-flight'; import { me } from '@/lib/me'; import { meta, setup, SITE } from '@/lib/page';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return { ...meta(lang, '/', 'Firstlight: ready to fly again?', t.home.desc), title: { absolute: lang === 'en' ? 'Firstlight: ready to fly again? A working idea for Dawn Aerospace' : `Firstlight: ${t.home.title}` } }; }
const NEWS = 'https://www.dawnaerospace.com/latest-news/';
const FACTS = [
  { n: '4 hours', what: 'between landing and the next flight', why: 'Every check, fix and signature has to fit inside it.', scope: "Dawn's stated turnaround for the next Aurora.", href: `${NEWS}spaceplane-oklahoma` },
  { n: 'Up to 125', what: 'flights already promised to researchers and customers', why: 'At that pace, the record cannot live in one person’s memory.', scope: '25 research flights in Oklahoma and up to 100 for Astral Materials.', href: `${NEWS}suborbital-spaceplane-challenge-winners-2026`, also: `${NEWS}astral-materials-microgravity-flights` },
  { n: '4 a month', what: 'propulsion systems, up from one or two a year', why: 'Small batches change often, so each unit needs its own history.', scope: 'From a 2026 conference abstract by two Dawn engineers.', href: 'https://2026.smallsateurope.com/paper/scaling-up-space-propulsion-production/' },
  { n: '225', what: 'thrusters launched on 59 satellites', why: 'If a supplier flags a part, someone has to know which ones carry it.', scope: 'Dawn’s own count on 1 October 2026.', href: 'https://www.dawnaerospace.com/heritage-and-missions' },
];
const LEARN = [
  ['March 2026', 'Aurora flies its 63rd and 64th flights, with the Royal New Zealand Navy tracking it by radar.', 'https://www.dawnaerospace.com/flight-history'],
  ['October 2026', 'Work starts on a mission control centre and hangar at Infinity One in Oklahoma.', `${NEWS}oklahoma-dawn-aerospace-facility-groundbreaking`],
  ['Late 2027', 'Commercial flights from Oklahoma are planned to start.', `${NEWS}suborbital-spaceplane-challenge-winners-2026`],
  ['2028', 'Loop aims to show a satellite being refuelled in orbit.', `${NEWS}dawn-aerospace-closes-us25-million-series-b`],
];
const IDEAS = [
  { t: 'Ready to fly again', d: 'One screen after each landing: what is checked, what is in the way, how long is left. Two people sign before it goes.', why: 'Turn a four-hour gap into one clear answer.', scope: '22 checks, part life, problems, and an engineer and flight lead decision. Refuelling is not recorded yet.', href: '/turnaround', go: 'Open the turnaround' },
  { t: 'Find one bad batch', d: 'A supplier flags a seal. One search shows every unit that carries it, on the floor or in orbit, and stops the ones still here.', why: 'Answer a supplier warning in seconds.', scope: 'Parts, lots, stopped units and drafted customer notices. Nothing is sent.', href: '/lots/NB-2291', go: 'Trace a batch' },
  { t: 'Sign without a signal', d: 'A technician signs steps on a tablet in a hangar or test site. Readings wait on the device and send themselves later.', why: 'Keep the record complete where the network is not.', scope: 'Build steps and between-flight checks.', href: '/bench/0147', go: 'Try the bench' },
];
const FLOW = [
  ['Sense', 'Sensors record heat, pressure, load and radio during the flight.', ''], ['Collect', 'After landing, the recording is sent to the workshop over its own network.', ''],
  ['Judge', 'Rules compare a reading with its limit. A bad one opens a problem.', 'Works for readings the crew types in'], ['Check', 'The crew gets the exact check to do, with the part and its history.', 'Working in this demo'], ['Decide', 'An engineer and a flight lead sign, or call a no-go.', 'Working in this demo'],
] as const;
const START = [['First two weeks', 'Sit with technicians and engineers. Watch one real job from start to signature.'], ['First month', 'Put one checklist on a tablet, beside the current way of working, and compare.'], ['Three months', 'Connect one sensor to one check, and keep it only if it saves the crew time.']];
export default async function Home({ params }: P) {
  const { t, to } = await setup(params), h = t.home;
  const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Firstlight', url: SITE, description: h.desc, applicationCategory: 'BusinessApplication', operatingSystem: 'Any', inLanguage: ['en-NZ', 'mi'], isAccessibleForFree: true };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    <section className="hero"><Image src={island} alt={h.alt[0]} fill preload fetchPriority="high" quality={60} sizes="(max-width:900px) 220vw, 100vw" />
      <div className="hc"><h1>{h.title}</h1><div><p>{h.lead}</p><Link className="btn" href={to('/turnaround')}>{h.open}</Link><a className="btn q" href="#learned">{h.trace}</a></div></div>
      <div className="life" lang="en"><ul className="facts4">{FACTS.map((f, i) => <li key={f.n} className="tipped"><strong>{f.n}</strong>{f.what}<br /><Tip id={`f${i}`} label="Why it matters"><b>Why it matters</b>{f.why}<b>Scope</b>{f.scope}</Tip> <a className="small soft" href={f.href}>Source</a>{f.also && <> <a className="small soft" href={f.also}>Second source</a></>}</li>)}</ul></div></section>
    <div lang="en"><section className="band learn" id="learned"><div className="rise"><h2>What I learned about where Dawn is going</h2><p className="lead">Dawn is moving from building a few systems and testing one vehicle to building every month and flying several times a day. The hardware is ready for that pace only if the records are.</p><p className="soft">All of this is from public pages. You know far more than I do, and some of these tools may already exist inside Dawn.</p></div>
      <dl>{LEARN.map(([a, b, l]) => <div key={a}><dt>{a}</dt><dd>{b} <a href={l}>Source</a></dd></div>)}</dl></section>
    <section className="band ideas"><h2>Three ideas you can try now</h2><ol>{IDEAS.map((x, i) => <li key={x.t}><div className="tipped"><h3>{x.t}</h3><Tip id={`i${i}`} label="Purpose and scope"><b>Purpose</b>{x.why}<b>Scope</b>{x.scope}</Tip></div><p>{x.d}</p><Link className="btn" href={to(x.href)}>{x.go}</Link></li>)}</ol></section>
    <section className="band sense"><h2>Next: let the vehicle report on itself</h2><p className="lead">Point at an area to see what a sensor there would be for. Then play the flight and watch the radio link at 41 seconds.</p><Sensors zones={t.fly.zones} vehicle={VEHICLE} /><p className="small soft gap">Simulated data. No sensor is connected, and these numbers do not come from a real vehicle. The spaceplane is illustrative. The ground is a real Landsat picture of the South Island: NASA and USGS.</p>
      <ol className="flowline">{FLOW.map(([a, b, now]) => <li key={a} className={now ? '' : 'soon'}><b>{a}</b>{b}<small>{now || 'The next step to build'}</small></li>)}</ol></section>
    <section className="startp"><div className="pic"><Image src={fire} alt={h.alt[1]} fill quality={60} sizes="(max-width:900px) 100vw, 45vw" /></div><div className="txt rise"><h2>How I would start</h2><ol>{START.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol></div></section>
    {me.name && <section className="band learn"><div><h2>{me.name}</h2><p className="lead">{me.role}</p><p>{me.about}</p><p className="btns">{me.links.map(l => <a key={l.href} className="btn q" href={l.href}>{l.label}</a>)}</p></div><dl>{me.work.map(w => <div key={w.title}><dt>{w.title}</dt><dd>{w.what} {w.href && <a href={w.href}>Open</a>}</dd></div>)}</dl></section>}</div>
    <section className="sun"><Image src={sun} alt={h.alt[2]} fill quality={60} sizes="100vw" /><div className="rise"><h2>{h.end}</h2></div></section></>;
}
