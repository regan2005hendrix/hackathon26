import { NextRequest, NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { db } from '../../../lib/db';
import { emailConfigured, sendAccountLink } from '../../../lib/account-email';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) return NextResponse.json({ error: 'Accounts are not configured.' }, { status: 503 });
    if (!emailConfigured()) return NextResponse.json({ error: 'Email verification is being configured. Please try again soon.' }, { status: 503 });
    const { email, password } = await request.json();
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 12 || password.length > 128) return NextResponse.json({ error: 'Enter a valid email and a password of at least 12 characters.' }, { status: 400 });
    const id = crypto.randomUUID();
    const normalizedEmail = email.trim().toLowerCase();
    await db().query('insert into recruiter_users(id,email,password_hash,email_verified_at) values($1,$2,$3,$4)', [id, normalizedEmail, await hash(password, 12), null]);
    try { await sendAccountLink(id, normalizedEmail, 'verify'); }
    catch { return NextResponse.json({ ok: true, verificationRequired: true, emailDeliveryFailed: true }, { status: 201 }); }
    return NextResponse.json({ ok: true, verificationRequired: true }, { status: 201 });
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === '23505') return NextResponse.json({ error: 'An account already exists for this email.' }, { status: 409 });
    console.error('Registration failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not create account.' }, { status: 500 });
  }
}
