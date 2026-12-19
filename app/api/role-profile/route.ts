import { NextRequest, NextResponse } from 'next/server';
import { aiRoleProfile } from '../../../lib/ai';
import { requireRecruiter } from '../../../lib/require-auth';
import { parseRoleProfileInput } from '../../../lib/role-profile';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const authError = await requireRecruiter();
  if (authError) return authError;

  let input;
  try {
    input = parseRoleProfileInput(await request.json());
  } catch (error) {
    return NextResponse.json({ error: error instanceof SyntaxError ? 'Enter a valid role title and details.' : error instanceof Error ? error.message : 'Enter a role title.' }, { status: 400 });
  }
  if (!process.env.GEMINI_API_KEY) return NextResponse.json({ error: 'AI isn’t configured. You can still enter your role manually.' }, { status: 503 });

  try {
    return NextResponse.json(await aiRoleProfile(input));
  } catch (error) {
    const busy = error instanceof Error && /temporarily busy/.test(error.message);
    return NextResponse.json({ error: busy ? 'AI is temporarily busy. Please try again.' : 'Could not build the role draft. Try again or enter your requirements manually.' }, { status: busy ? 503 : 502 });
  }
}
