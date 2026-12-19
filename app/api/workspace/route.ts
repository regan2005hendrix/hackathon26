import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth-options';
import { db } from '../../../lib/db';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function userId() { return (await getServerSession(authOptions))?.user?.id; }
export async function GET() {
  try {
    const id = await userId();
    if (!id) return NextResponse.json({ error: 'Sign in to view your workspace.' }, { status: 401 });
    const { rows } = await db().query('select jd,criteria,post,reviews from recruiter_workspaces where user_id=$1', [id]);
    return NextResponse.json({ workspace: rows[0] || null });
  } catch (error) { console.error('Workspace load failed', error instanceof Error ? error.message : error); return NextResponse.json({ error: 'Could not load workspace.' }, { status: 500 }); }
}
export async function PUT(request: NextRequest) {
  try {
    const id = await userId();
    if (!id) return NextResponse.json({ error: 'Sign in to save your workspace.' }, { status: 401 });
    const { jd, criteria, post, reviews } = await request.json();
    if (typeof jd !== 'string' || jd.length > 12000 || typeof post !== 'string' || post.length > 20000 || !Array.isArray(criteria) || criteria.length > 12 || !Array.isArray(reviews) || reviews.length > 500 || JSON.stringify(reviews).length > 2_000_000) return NextResponse.json({ error: 'Workspace exceeds size limits.' }, { status: 400 });
    await db().query(`insert into recruiter_workspaces(user_id,jd,criteria,post,reviews) values($1,$2,$3::jsonb,$4,$5::jsonb)
      on conflict(user_id) do update set jd=excluded.jd,criteria=excluded.criteria,post=excluded.post,reviews=excluded.reviews,updated_at=now()`, [id, jd, JSON.stringify(criteria), post, JSON.stringify(reviews)]);
    return NextResponse.json({ ok: true });
  } catch (error) { console.error('Workspace save failed', error instanceof Error ? error.message : error); return NextResponse.json({ error: 'Could not save workspace.' }, { status: 500 }); }
}
