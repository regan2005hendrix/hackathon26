import { spawnSync } from 'node:child_process';

if (process.env.VERCEL === '1' && process.env.DATABASE_URL) {
  await import('./migrate-db.mjs');
}
const result = spawnSync('node_modules/.bin/next', ['build'], { stdio: 'inherit', env: process.env });
process.exit(result.status ?? 1);
