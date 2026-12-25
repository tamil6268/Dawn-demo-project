// Only one sync at a time, across tabs where the browser supports it.
export const alone = async (fn: () => Promise<void>) => { if (navigator.locks) await navigator.locks.request('firstlight-sync', fn); else await fn(); };
/** Asks the service worker to keep this page, and any others named, for use with no signal. */
export const keep = (also: string[] = []) => { navigator.serviceWorker?.ready.then(r => r.active?.postMessage({ keep: [location.href, ...also.map(p => new URL(p, location.href).href), ...performance.getEntriesByType('resource').map(e => e.name).filter(u => u.includes('/_next/static/'))] })); };
