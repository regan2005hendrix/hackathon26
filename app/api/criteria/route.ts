import { NextRequest, NextResponse } from 'next/server';
import { aiCriteria } from '../../../lib/ai';
import { requireRecruiter } from '../../../lib/require-auth';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    const authError = await requireRecruiter(request);
    if (authError) return authError;
    if (!process.env.GEMINI_API_KEY) return NextResponse.json({ error: 'AI key is not configured.' }, { status: 503 });
    const { jd } = await request.json();
    if (typeof jd !== 'string' || jd.trim().length < 30 || jd.length > 12000) return NextResponse.json({ error: 'Enter a job description between 30 and 12,000 characters.' }, { status: 400 });
    return NextResponse.json({ criteria: await aiCriteria(jd) });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not suggest criteria.' }, { status: 502 }); }
}
