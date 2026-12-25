import { reset } from '../lib/db.ts';
if (!process.env.DATABASE_URL) { console.error('Set DATABASE_URL first. The embedded database resets on restart.'); process.exit(1); }
await reset(); console.log('Sample data restored.'); process.exit(0);
