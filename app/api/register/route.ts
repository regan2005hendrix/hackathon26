import { NextRequest, NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { db } from '../../../lib/db';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) return NextResponse.json({ error: 'Accounts are not configured.' }, { status: 503 });
    const { email, password } = await request.json();
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 12 || password.length > 128) return NextResponse.json({ error: 'Enter a valid email and a password of at least 12 characters.' }, { status: 400 });
    await db().query('insert into recruiter_users(id,email,password_hash) values($1,$2,$3)', [crypto.randomUUID(), email.trim().toLowerCase(), await hash(password, 12)]);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === '23505') return NextResponse.json({ error: 'An account already exists for this email.' }, { status: 409 });
    console.error('Registration failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not create account.' }, { status: 500 });
  }
}
