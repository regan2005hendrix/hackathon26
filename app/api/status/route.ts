import { NextResponse } from 'next/server';
export async function GET() { return NextResponse.json({ mode: process.env.OPENAI_API_KEY ? 'ai' : 'demo' }); }
