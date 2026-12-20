import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth-options';
import { db } from '../../../lib/db';
import { MAX_REVIEWS, MAX_REVIEW_CHARS, validateHiringWorkspace, type HiringWorkspace } from '../../../lib/hiring-sessions';
import { SELECT_HIRING_WORKSPACE, INITIALIZE_HIRING_WORKSPACE, SAVE_HIRING_WORKSPACE, SAVE_LEGACY_WORKSPACE } from '../../../lib/hiring-session-queries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const versionTwo = (request: NextRequest) => request.nextUrl.searchParams.get('version') === '2';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const conflict = () => json({ error: 'The workspace changed in another tab. Reload before saving again.' }, 409);
async function userId() { return (await getServerSession(authOptions))?.user?.id; }

async function readHiringWorkspace(id: string): Promise<HiringWorkspace> {
  const saved = await db().query(SELECT_HIRING_WORKSPACE, [id]);
  if (saved.rows[0]?.hiring_state) return saved.rows[0].hiring_state;
  const initialized = await db().query(INITIALIZE_HIRING_WORKSPACE, [id]);
  if (initialized.rows[0]?.hiring_state) return initialized.rows[0].hiring_state;
  // A concurrent GET already ran the upsert. Read its committed state.
  const concurrent = await db().query(SELECT_HIRING_WORKSPACE, [id]);
  if (!concurrent.rows[0]?.hiring_state) throw new Error('Hiring workspace initialization did not persist.');
  return concurrent.rows[0].hiring_state;
}

export async function GET(request: NextRequest) {
  try {
    const id = await userId();
    if (!id) return json({ error: 'Sign in to view your workspace.' }, 401);
    if (versionTwo(request)) return json({ state: await readHiringWorkspace(id) });
    const { rows } = await db().query('select jd,criteria,post,reviews,(hiring_state is not null) as upgraded from recruiter_workspaces where user_id=$1', [id]);
    const workspace = rows[0];
    if (workspace?.upgraded) return json({ error: 'This workspace now uses hiring sessions. Reload this tab.' }, 409);
    if (!workspace) return json({ workspace: null });
    const { jd, criteria, post, reviews } = workspace;
    return json({ workspace: { jd, criteria, post, reviews } });
  } catch (error) {
    console.error('Workspace load failed', error instanceof Error ? error.message : error);
    return json({ error: 'Could not load workspace.' }, 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const id = await userId();
    if (!id) return json({ error: 'Sign in to save your workspace.' }, 401);
    const payload = await request.json().catch(() => null);
    if (!payload || typeof payload !== 'object') return json({ error: 'Invalid workspace data.' }, 400);
    if (versionTwo(request)) {
      if (!validateHiringWorkspace(payload.state)) return json({ error: 'Workspace is invalid or exceeds its save limits.' }, 400);
      const state: HiringWorkspace = payload.state;
      const revision = state.revision + 1;
      const updated = await db().query(SAVE_HIRING_WORKSPACE, [id, String(state.revision), JSON.stringify({
        revision, activeId: state.activeId,
        sessions: state.sessions.map(({id,name,archived,jd,criteria,post,reviews,draftNeedsRefresh}) => ({
          id,name,archived,jd,criteria,post,reviews,draftNeedsRefresh
        }))
      })]);
      return updated.rowCount ? json({ revision }) : conflict();
    }
    const { jd, criteria, post, reviews } = payload;
    if (typeof jd !== 'string' || jd.length > 12000 || typeof post !== 'string' || post.length > 20000 || !Array.isArray(criteria) || criteria.length > 12 || !Array.isArray(reviews) || reviews.length > MAX_REVIEWS || JSON.stringify(reviews).length > MAX_REVIEW_CHARS) return json({ error: 'Workspace exceeds size limits.' }, 400);
    const updated = await db().query(SAVE_LEGACY_WORKSPACE, [id, jd, JSON.stringify(criteria), post, JSON.stringify(reviews)]);
    return updated.rowCount ? json({ ok: true }) : conflict();
  } catch (error) {
    console.error('Workspace save failed', error instanceof Error ? error.message : error);
    return json({ error: 'Could not save workspace.' }, 500);
  }
}
