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
  await pool.query(`alter table recruiter_users add column if not exists email_verified_at timestamptz default now()`);
  await pool.query(`alter table recruiter_users alter column email_verified_at drop default`);
  await pool.query(`alter table recruiter_users add column if not exists session_version integer not null default 0`);
  await pool.query(`alter table recruiter_users alter column password_hash drop not null`);
  await pool.query(`alter table recruiter_users add column if not exists display_name text`);
  await pool.query(`alter table recruiter_users add column if not exists profile_image text`);
  await pool.query(`create table if not exists account_tokens (
    token_hash text primary key,
    user_id uuid not null references recruiter_users(id) on delete cascade,
    purpose text not null check (purpose in ('verify','reset')),
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
  )`);
  await pool.query(`create table if not exists mail_rate_limits (
    email text not null,
    purpose text not null,
    last_sent_at timestamptz not null,
    window_start timestamptz not null,
    requests int not null,
    primary key(email,purpose)
  )`);
  await pool.query(`create table if not exists login_rate_limits (
    email text primary key,
    window_start timestamptz not null,
    attempts integer not null
  )`);
  await pool.query(`create table if not exists recruiter_workspaces (
    user_id uuid primary key references recruiter_users(id) on delete cascade,
    jd text not null default '',
    criteria jsonb not null default '[]'::jsonb,
    post text not null default '',
    reviews jsonb not null default '[]'::jsonb,
    updated_at timestamptz not null default now()
  )`);
  await pool.query(`create table if not exists recruiter_call_prep (
    user_id uuid not null references recruiter_workspaces(user_id) on delete cascade,
    session_id text not null,
    review_id text not null,
    revision integer not null check (revision > 0),
    content jsonb not null,
    primary key (user_id, session_id, review_id)
  )`);
  const { rows } = await pool.query(`select
    (select count(*)::int from recruiter_users) as users,
    (select count(*)::int from recruiter_workspaces) as workspaces`);
  console.log('Database ready. Existing rows:', rows[0]);
} finally {
  await pool.end();
}
