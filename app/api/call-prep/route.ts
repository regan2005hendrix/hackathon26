import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { askGemini } from '../../../lib/ai';
import { authOptions } from '../../../lib/auth-options';
import { CallPrepError, editCall, emptyCall, generateCall, type CallPrep, type CallSource } from '../../../lib/call-prep';
import { LOAD_CALL, SAVE_CALL } from '../../../lib/call-queries';
import { db } from '../../../lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const conflict = () => json({ error: 'The call or hiring session changed. Reload before trying again.' }, 409);

async function requestData(request: NextRequest): Promise<Record<string, unknown>> {
  if (request.method === 'GET') return Object.fromEntries(request.nextUrl.searchParams);
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    throw new CallPrepError('Send call prep changes as JSON.', 415);
  }
  if (Number(request.headers.get('content-length')) > 150_000) {
    throw new CallPrepError('Call prep changes are too large.', 413);
  }
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || !Number.isSafeInteger(input.revision) || input.revision < 0) {
    throw new CallPrepError('Invalid call prep request.');
  }
  return input;
}

async function handle(request: NextRequest) {
  try {
    const userId = (await getServerSession(authOptions))?.user?.id;
    if (!userId) return json({ error: 'Sign in to use call prep.' }, 401);
    const input = await requestData(request);
    const { sessionId, reviewId, action } = input;
    if (typeof sessionId !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(sessionId)
      || typeof reviewId !== 'string' || !reviewId.trim() || reviewId.length > 200 || reviewId.includes('\0')) {
      return json({ error: 'Select a hiring session and candidate.' }, 400);
    }
    const key = [userId, sessionId, reviewId];
    const { rows } = await db().query<{ source: CallSource; call: CallPrep | null }>(LOAD_CALL, key);
    if (!rows[0]) return json({ error: 'This candidate is unavailable. Check that your session is saved.' }, 404);
    const { source } = rows[0];
    const call = rows[0].call ?? emptyCall();
    if (request.method === 'GET') return json({ call });
    if (input.revision !== call.revision) return conflict();

    let next: CallPrep;
    if (request.method === 'PUT') {
      next = editCall(call, input, source.evidence.length);
    } else {
      if (!process.env.GEMINI_API_KEY) return json({ error: 'AI is unavailable. You can still save notes manually.' }, 503);
      try {
        next = await generateCall(call, source, action, askGemini);
      } catch (error) {
        if (error instanceof CallPrepError) throw error;
        if (error instanceof Error && error.message.includes('temporarily busy')) {
          return json({ error: 'AI is temporarily busy. Please try again.' }, 503);
        }
        return json({ error: 'AI could not complete the request. Your saved work is intact. Please try again.' }, 502);
      }
    }
    const { revision, ...content } = next;
    const expected = request.method === 'POST' && action === 'guide' ? JSON.stringify(source) : null;
    const saved = await db().query(SAVE_CALL, [...key, revision, JSON.stringify(content), expected]);
    return saved.rows[0] ? json({ call: saved.rows[0].call }) : conflict();
  } catch (error) {
    if (error instanceof CallPrepError) return json({ error: error.message }, error.status);
    console.error('Call prep request failed', request.method);
    return json({ error: 'Could not access call prep. Please try again.' }, 500);
  }
}

export { handle as GET, handle as PUT, handle as POST };
