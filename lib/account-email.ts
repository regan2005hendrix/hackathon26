import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from './db';

export type MailPurpose = 'verify' | 'reset';
export function emailConfigured() { return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.EMAIL_FROM); }
export function tokenHash(token: string) { return createHash('sha256').update(token).digest('hex'); }

export async function sendAccountLink(userId: string, email: string, purpose: MailPurpose) {
  if (!emailConfigured()) throw new Error('Email delivery is not configured.');
  const limit = await db().query(`insert into mail_rate_limits(email,purpose,last_sent_at,window_start,requests)
    values($1,$2,now(),now(),1)
    on conflict(email,purpose) do update set
      last_sent_at=now(),
      requests=case when mail_rate_limits.window_start < now()-interval '1 day' then 1 else mail_rate_limits.requests+1 end,
      window_start=case when mail_rate_limits.window_start < now()-interval '1 day' then now() else mail_rate_limits.window_start end
    where mail_rate_limits.last_sent_at < now()-interval '60 seconds'
      and (mail_rate_limits.window_start < now()-interval '1 day' or mail_rate_limits.requests < 5)
    returning requests`, [email, purpose]);
  if (!limit.rowCount) return false;
  const token = randomBytes(32).toString('base64url');
  const hash = tokenHash(token);
  await db().query('delete from account_tokens where user_id=$1 and purpose=$2', [userId, purpose]);
  await db().query(`insert into account_tokens(token_hash,user_id,purpose,expires_at) values($1,$2,$3,now()+interval '30 minutes')`, [hash, userId, purpose]);
  const base = process.env.NEXTAUTH_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
  const link = `${base}/login#${purpose}=${encodeURIComponent(token)}`;
  try {
    const port = Number(process.env.SMTP_PORT || '465');
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await transport.sendMail({ from: process.env.EMAIL_FROM, to: email, subject: purpose === 'verify' ? 'Verify your Shortlist Studio email' : 'Reset your Shortlist Studio password', text: purpose === 'verify' ? `Verify your email by opening this link within 30 minutes:\n\n${link}\n\nIf you did not create an account, ignore this email.` : `Reset your password by opening this link within 30 minutes:\n\n${link}\n\nIf you did not request a reset, ignore this email.` });
  } catch (error) {
    console.error('Email delivery failed', error instanceof Error ? error.name : 'unknown');
    await db().query('delete from account_tokens where token_hash=$1', [hash]);
    throw new Error('Email delivery failed. Please try again later.');
  }
  return true;
}
