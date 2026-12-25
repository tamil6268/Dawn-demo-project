import Link from 'next/link'; import { notFound } from 'next/navigation'; import { Act } from '@/components/act'; import { Chart } from '@/components/chart'; import { Upload } from '@/components/upload';
import { history, people, record } from '@/lib/store'; import { LEAK_LIMIT, THRUST } from '@/lib/rules'; import { date, fill } from '@/lib/i18n'; import { meta, setup } from '@/lib/page';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ lang: string; serial: string }> };
export async function generateMetadata({ params }: P) { const { lang, t } = await setup(params), { serial } = await params; return meta(lang, `/units/${serial}`, `${t.unit} ${serial}`, lang === 'en' ? `Fitted parts against design, test results and signatures for unit ${serial}.` : `${t.rec.what}, ${serial}.`); }
export default async function UnitPage({ params }: P) {
  const { lang, t, to } = await setup(params), { serial } = await params, r = await record(serial);
  if (!r) notFound();
  const { unit: u } = r, staff = await people(), log = await history(serial), need = u.stage === 3 ? 'leak' : u.stage === 4 ? 'hotfire' : null;
  const shown = [...r.tests].sort(a => (a.kind === need ? -1 : 0)), blocks = r.blockers.filter(b => b !== 'done');
  return <div className="app"><div className="plate"><h1>{u.family} / {u.serial}</h1><dl><div><dt>{t.rec.stage}</dt><dd>{t.stages[u.stage]}{r.open.length > 0 && `, ${t.stopped.toLowerCase()}`}</dd></div><div><dt>{t.rec.design}</dt><dd>{fill(t.rec.rev, { r: u.design_rev })}</dd></div><div><dt>{t.rec.match}</dt><dd>{fill(t.rec.matchV, { a: r.match.ok, b: r.match.of })}</dd></div><div><dt>{t.rec.pack}</dt><dd>{fill(t.rec.packV, { a: r.pack.have, b: r.pack.total })}</dd></div></dl></div>
    {r.open.map(p => <p className="alert" key={p.id}><strong>{fill(t.prob.kinds[p.kind], { ...p.data, lot: p.lot })}.</strong> <Link href={to(`/problems/${p.id}`)}>{t.floor.review}</Link></p>)}
    <div className="rec"><div><h2>{t.rec.what}</h2><table className="stack"><thead><tr>{t.rec.cols.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>
      {r.design.flatMap(d => { const i = r.items.find(x => x.position === d.position && !x.parent_id), kids = r.items.filter(x => i && x.parent_id === i.id), c = t.rec.cols;
        return [<tr key={d.position} className={i?.deviation ? 'dev' : ''}><td data-l={c[0]}>{t.pos[d.position]}</td><td data-l={c[1]}>{d.part} rev {d.rev}</td><td data-l={c[2]}>{i ? <strong>{i.part} rev {i.rev}</strong> : <span className="soft">{t.rec.notFitted}</span>}</td><td data-l={c[3]}>{i && <Link href={to(`/lots/${i.lot}`)}>{i.lot}</Link>}</td><td data-l={c[4]}>{i?.deviation ?? i?.signer}</td></tr>,
          ...kids.map(k => <tr key={k.id} className={k.lot_status === 'ok' ? 'kid' : 'kid flag'}><td data-l={c[0]}>{t.pos[k.position]}, {t.rec.inside}</td><td data-l={c[1]}>{k.part} rev {k.rev}</td><td data-l={c[2]}><strong>{k.qty} × {k.part}</strong></td><td data-l={c[3]}><Link href={to(`/lots/${k.lot}`)}>{k.lot}</Link></td><td data-l={c[4]}>{k.lot_status === 'ok' ? k.signer : t.status[k.lot_status as 'held']}</td></tr>)]; })}</tbody></table>
      {log.length > 0 && <h2 className="gap">{t.rec.history}</h2>}<ul className="log">{log.map((l, i) => <li key={i}><span className="soft">{date(lang, l.at)}</span> {fill(t.hist[l.what] ?? l.what, l.detail)}{l.who && <span className="soft">, {l.who}</span>}</li>)}</ul></div>
      <div>{!shown.length && <h2>{t.rec.leakNone}</h2>}
        {shown.map(x => { const leak = x.kind === 'leak', span = Math.round(x.points.at(-1)![0] - x.points[0][0]), sub = fill(leak ? t.rec.leakSub : t.rec.hfSub, { m: span, r: x.result.toFixed(2), l: leak ? LEAK_LIMIT.toFixed(2) : `${THRUST.lo} to ${THRUST.hi}` }), title = leak ? (x.pass ? t.rec.leakPass : t.rec.leakFail) : x.pass ? t.rec.hfPass : t.rec.hfFail;
          return <section key={x.kind} className="test"><h2>{title}</h2><p className="soft small">{sub}</p><Chart kind={x.kind} points={x.points} label={`${title}. ${sub}`} limit={t.rec.limit} unit={leak ? t.rec.min : t.rec.sec} /></section>; })}
        <h2>{u.stage > 5 ? t.rec.done : t.rec.before}</h2>{u.stage <= 5 && (blocks.length ? <ul>{blocks.map(b => { const [k, n] = b.split(':'); return <li key={b}>{fill(t.block[k], { n })}</li>; })}</ul> : <p>{t.rec.ready}</p>)}
        <p className="btns"><Link className="btn" href={to(`/units/${serial}/pack`)}>{t.rec.openPack}</Link>{u.stage <= 5 && <Link className="btn q" href={to(`/bench/${serial}`)}>{t.rec.bench}</Link>}</p>
        {need && !r.open.length && !(need === 'leak' ? r.leakOk : r.hotfireOk) && <Upload serial={serial} kind={need} people={staff} t={{ test: t.test, sign: t.sign, err: t.err }} />}
        {!r.blockers.length && <Act url={`/api/units/${serial}/advance`} actions={[{ label: fill(t.rec.move, { s: t.stages[u.stage + 1].toLowerCase() }) }]} people={staff} t={{ sign: t.sign, err: t.err }} />}</div></div></div>;
}
