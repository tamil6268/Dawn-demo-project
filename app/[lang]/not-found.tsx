import { dict } from '@/lib/i18n';
export default function NotFound() { return <div className="app narrow"><h1>{dict.en.nf.title}</h1><p>{dict.en.nf.body}</p><p lang="mi" className="soft">{dict.mi.nf.title}. {dict.mi.nf.body}</p><p className="btns"><a className="btn" href="/floor">{dict.en.nav.floor}</a></p></div>; }
