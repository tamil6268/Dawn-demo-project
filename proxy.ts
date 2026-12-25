import { NextResponse, type NextRequest } from 'next/server';
// English lives at the root, Māori under /mi.
export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone(), p = url.pathname;
  if (p === '/mi' || p.startsWith('/mi/')) return NextResponse.next();
  if (p === '/en' || p.startsWith('/en/')) { url.pathname = p.slice(3) || '/'; return NextResponse.redirect(url, 308); }
  url.pathname = `/en${p === '/' ? '' : p}`;
  return NextResponse.rewrite(url);
}
export const config = { matcher: ['/((?!api|_next|.*\\..*).*)'] };
