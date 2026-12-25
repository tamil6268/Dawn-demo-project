import { Reset } from '@/components/reset'; import { meta, setup } from '@/lib/page';
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params); return meta(lang, '/about', t.about.title, lang === 'en' ? 'The stack, the engineering decisions and the limits of the Firstlight traceability demo.' : t.about.title); }
const ROLE = [
  ['Full traceability in React, Node.js and PostgreSQL', 'Parts are stored as a tree. A recursive query walks from a seal, to the valve it sits in, to the unit that carries it.'],
  ['Remove steps between design and qualification', 'A test file is judged against its limit on arrival. A failure stops the unit and opens the report with the evidence filled in.'],
  ['AI across the company', 'A read-only MCP server at /api/mcp lets an assistant look up units and trace lots. Reports are template drafts for now, and an engineer signs each one.'],
  ['Infrastructure as code', 'Docker Compose runs the full stack. Terraform and Ansible set up a monitoring host.'],
  ['Observability', 'Metrics at /api/metrics feed Prometheus and Grafana. Structured logs go to Loki.'],
  ['Getting a vehicle ready to fly again', 'After each landing, 22 checks, open problems and part life decide whether two people may sign. Damage reported later always takes the Go back.'],
  ['Working with people who are not in software', 'The bench shows one step at a time, works without a signal, and keeps each reading on the device until the server has it.'],
];
export default async function About({ params }: P) {
  const { t } = await setup(params);
  return <div className="app narrow" ><h1>{t.about.title}</h1><div lang="en"><p className="lead">Firstlight is an independent project made for a business systems role at a company that builds satellite propulsion. All units, vehicles, people, suppliers, sensor readings and results are invented.</p>
    <dl className="role">{ROLE.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    <h2 className="gap">What it does not do yet</h2><p>The login at the top is a sample: it shows how accounts would look, but it protects nothing. You choose who is signing on each form, so you can try every role, and the server checks that role. A real deployment would use the company identity provider.</p>
    <h2 className="gap">The problem it starts from</h2><p>In a 2026 conference abstract, two Dawn Aerospace engineers described growing from one or two flight systems a year to at least four a month, and named consistency across small batches as a challenge. <a href="https://2026.smallsateurope.com/paper/scaling-up-space-propulsion-production/">Read the abstract</a>.</p>
    <h2 className="gap">Photos</h2><p>All from NASA: <a href="https://images.nasa.gov/details/iss072e424419">South Island</a>, <a href="https://images.nasa.gov/details/09-27-2023-HF-12%20_062">engine test</a>, <a href="https://images.nasa.gov/details/iss065e013242">orbital sunrise</a>. NASA does not endorse this project.</p></div>
    <h2 className="gap">{t.about.reset}</h2><Reset label={t.about.reset} done={t.about.resetDone} fail={t.err.other} /></div>;
}
