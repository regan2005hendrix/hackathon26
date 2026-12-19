import { NextRequest, NextResponse } from 'next/server';
import { db } from '../../../lib/db';
import { emailConfigured, MailPurpose, sendAccountLink } from '../../../lib/account-email';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    if (!emailConfigured()) return NextResponse.json({ error: 'Email delivery is not configured.' }, { status: 503 });
    const { email, purpose } = await request.json();
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !['verify','reset'].includes(purpose)) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
    const normalized = email.trim().toLowerCase();
    const { rows } = await db().query<{id:string;email_verified_at:string|null}>('select id,email_verified_at from recruiter_users where email=$1', [normalized]);
    if (rows[0] && (purpose === 'reset' || !rows[0].email_verified_at)) {
      try { await sendAccountLink(rows[0].id, normalized, purpose as MailPurpose); } catch { /* Keep account existence private. */ }
    }
    return NextResponse.json({ ok: true, message: 'If this account exists, check your email for a link.' });
  } catch { return NextResponse.json({ error: 'Could not process the request.' }, { status: 500 }); }
}
