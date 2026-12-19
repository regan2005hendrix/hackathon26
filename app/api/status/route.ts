import { NextResponse } from 'next/server';
import { emailConfigured } from '../../../lib/account-email';
export async function GET() { return NextResponse.json({ mode: process.env.GEMINI_API_KEY ? 'ai' : 'unavailable', accounts: Boolean(process.env.DATABASE_URL), emailEnabled: emailConfigured(), googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) }); }
