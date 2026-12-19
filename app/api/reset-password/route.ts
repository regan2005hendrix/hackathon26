import { NextRequest, NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { db } from '../../../lib/db';
import { tokenHash } from '../../../lib/account-email';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    const { token, password } = await request.json();
    if (typeof token !== 'string' || token.length < 30 || token.length > 100 || typeof password !== 'string' || password.length < 12 || password.length > 128) return NextResponse.json({ error: 'Use a valid link and a password of at least 12 characters.' }, { status: 400 });
    const passwordHash = await hash(password, 12);
    const { rowCount } = await db().query(`with used as (
      delete from account_tokens where token_hash=$1 and purpose='reset' and expires_at>now() returning user_id
    ) update recruiter_users set password_hash=$2,email_verified_at=now(),session_version=session_version+1
      where id=(select user_id from used)`, [tokenHash(token), passwordHash]);
    if (!rowCount) return NextResponse.json({ error: 'This reset link has expired or was already used.' }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: 'Could not reset password.' }, { status: 500 }); }
}
