import { SCHEMA, TABLES } from './schema.ts';
import { seed } from './seed.ts';
import { seedFlight } from './seed-flight.ts';

export type Q = <T = any>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T>; exec: (sql: string) => Promise<unknown>; embedded: boolean };

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  let db: Db;
  if (url) {
    const { Pool } = (await import('pg')).default;
    const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 8000 });
    pool.on('error', e => console.error(JSON.stringify({ level: 'error', msg: 'db pool', error: e.message })));
    db = {
      embedded: false, exec: s => pool.query(s), q: async (s, p) => (await pool.query(s, p)).rows,
      tx: async fn => {
        const c = await pool.connect();
        try { await c.query('begin'); const r = await fn(async (s, p) => (await c.query(s, p)).rows); await c.query('commit'); return r; }
        catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
      },
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const lite = await PGlite.create();
    db = {
      embedded: true, exec: s => lite.exec(s), q: async (s, p) => (await lite.query(s, p as any[])).rows as any[],
      tx: fn => lite.transaction(t => fn(async (s, p) => (await t.query(s, p as any[])).rows as any[])) as any,
    };
  }
  // Two servers can start together, so creation and seeding share one lock.
  if (url) await db.exec(`begin; select pg_advisory_xact_lock(771204); ${SCHEMA} commit;`); else await db.exec(SCHEMA);
  await db.tx(async q => {
    await q('select pg_advisory_xact_lock(771204)');
    const [{ n }] = await q<{ n: number }>('select count(*)::int n from people');
    if (!n) await seed(q);
    const [{ f }] = await q<{ f: number }>('select count(*)::int f from turnarounds');
    if (!f) await seedFlight(q); // also fills a database made before flights existed
  });
  return db;
}

const g = globalThis as typeof globalThis & { __db?: Promise<Db> };
const db = () => (g.__db ??= connect().catch(e => { g.__db = undefined; throw e; }));

export const q: Q = async (sql, params) => (await db()).q(sql, params);
export const tx = async <T>(fn: (q: Q) => Promise<T>) => (await db()).tx(fn);
export const isEmbedded = async () => (await db()).embedded;
export async function reset() {
  await tx(async t => {
    await t('select pg_advisory_xact_lock(771204)');
    await t(`truncate ${TABLES} restart identity cascade`);
    await t('alter sequence problem_no restart with 1043');
    await t('alter sequence snag_no restart with 13');
    await seed(t);
    await seedFlight(t);
  });
}
