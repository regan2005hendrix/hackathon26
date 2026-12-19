import pg from 'pg';

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) throw new Error('DATABASE_URL is not configured.');
const pool = new pg.Pool({ connectionString, max: 1 });
try {
  await pool.query(`create table if not exists recruiter_users (
    id uuid primary key,
    email text not null unique,
    password_hash text not null,
    created_at timestamptz not null default now()
  )`);
  await pool.query(`create table if not exists recruiter_workspaces (
    user_id uuid primary key references recruiter_users(id) on delete cascade,
    jd text not null default '',
    criteria jsonb not null default '[]'::jsonb,
    post text not null default '',
    reviews jsonb not null default '[]'::jsonb,
    updated_at timestamptz not null default now()
  )`);
  const { rows } = await pool.query(`select
    (select count(*)::int from recruiter_users) as users,
    (select count(*)::int from recruiter_workspaces) as workspaces`);
  console.log('Database ready. Existing rows:', rows[0]);
} finally {
  await pool.end();
}
