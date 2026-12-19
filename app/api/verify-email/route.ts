import { NextRequest, NextResponse } from 'next/server';
import { db } from '../../../lib/db';
import { tokenHash } from '../../../lib/account-email';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    const { token } = await request.json();
    if (typeof token !== 'string' || token.length < 30 || token.length > 100) return NextResponse.json({ error: 'Invalid verification link.' }, { status: 400 });
    const { rowCount } = await db().query(`with used as (
      delete from account_tokens where token_hash=$1 and purpose='verify' and expires_at>now() returning user_id
    ) update recruiter_users set email_verified_at=now() where id=(select user_id from used)`, [tokenHash(token)]);
    if (!rowCount) return NextResponse.json({ error: 'This verification link has expired or was already used.' }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: 'Could not verify your email.' }, { status: 500 }); }
}
