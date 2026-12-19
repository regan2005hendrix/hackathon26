import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from './auth-options';

export async function requireRecruiter() {
  if (!process.env.DATABASE_URL) return null;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in to use AI analysis.' }, { status: 401 });
  return null;
}
