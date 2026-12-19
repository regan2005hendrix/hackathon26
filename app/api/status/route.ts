import { NextResponse } from 'next/server';
export async function GET() { return NextResponse.json({ mode: process.env.GEMINI_API_KEY ? 'ai' : 'demo', accounts: Boolean(process.env.DATABASE_URL) }); }
