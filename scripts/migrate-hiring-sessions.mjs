// Run explicitly against the intended environment before enabling hiring sessions.
import pg from 'pg';

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_POOLED;
if (!connectionString) throw new Error('Database URL is not configured.');
const pool = new pg.Pool({ connectionString, max: 1 });
try {
  await pool.query('alter table recruiter_workspaces add column if not exists hiring_state jsonb');
  console.log('Hiring sessions schema ready.');
} finally {
  await pool.end();
}
