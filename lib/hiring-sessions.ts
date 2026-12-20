import type { Criterion, Review } from './screening';

export const MAX_SESSIONS = 20;
export const MAX_REVIEWS = 500;
export const MAX_REVIEW_CHARS = 2_000_000;

export type HiringSession = {
  id: string;
  name: string;
  archived: boolean;
  jd: string;
  criteria: Criterion[];
  post: string;
  reviews: Review[];
  draftNeedsRefresh: boolean;
};

export type HiringWorkspace = {
  revision: number;
  activeId: string | null;
  sessions: HiringSession[];
};

export function emptySession(id: string, name: string): HiringSession {
  return { id, name, archived: false, jd: '', criteria: [], post: '', reviews: [], draftNeedsRefresh: false };
}

// These checks are shared by client and server. Legacy arrays can be carried over
// verbatim, including reviews without a role fingerprint.
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function criterion(value: unknown): value is Criterion {
  return object(value) && Object.keys(value).length === 4
    && typeof value.id === 'string' && value.id.length <= 100
    && typeof value.label === 'string' && value.label.length <= 12_000
    && typeof value.required === 'boolean'
    && typeof value.weight === 'number' && value.weight >= 1 && value.weight <= 3;
}

function review(value: unknown): value is Review {
  return object(value) && typeof value.id === 'string' && !!value.id
    && typeof value.name === 'string' && typeof value.fileName === 'string' && typeof value.summary === 'string'
    && typeof value.score === 'number' && Number.isFinite(value.score)
    && (value.status === 'review' || value.status === 'shortlisted')
    && (value.roleScope === undefined || typeof value.roleScope === 'string')
    && Array.isArray(value.gaps) && value.gaps.every(gap => typeof gap === 'string')
    && Array.isArray(value.evidence) && value.evidence.every(item => object(item)
      && typeof item.criterion === 'string' && typeof item.score === 'number'
      && typeof item.excerpt === 'string' && typeof item.note === 'string');
}

export function validateHiringWorkspace(value: unknown): value is HiringWorkspace {
  if (!value || typeof value !== 'object') return false;
  const state = value as HiringWorkspace;
  if (!Number.isSafeInteger(state.revision) || state.revision < 0 || state.revision >= Number.MAX_SAFE_INTEGER
    || !Array.isArray(state.sessions) || state.sessions.length > MAX_SESSIONS) return false;
  const ids = new Set<string>();
  let reviewCount = 0;
  // Compare against the old API's single JSON array, not per-session wrappers.
  const combinedReviews: Review[] = [];
  for (const session of state.sessions) {
    if (!session || typeof session !== 'object'
      || typeof session.id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(session.id) || ids.has(session.id)
      || typeof session.name !== 'string' || !session.name.trim() || session.name.length > 100
      || typeof session.archived !== 'boolean' || typeof session.draftNeedsRefresh !== 'boolean'
      || typeof session.jd !== 'string' || session.jd.length > 12_000
      || typeof session.post !== 'string' || session.post.length > 20_000
      || !Array.isArray(session.criteria) || session.criteria.length > 12 || !session.criteria.every(criterion)
      || !Array.isArray(session.reviews) || session.reviews.length > MAX_REVIEWS || !session.reviews.every(review)) return false;
    ids.add(session.id);
    reviewCount += session.reviews.length;
    if (reviewCount > MAX_REVIEWS) return false;
    combinedReviews.push(...session.reviews);
  }
  if (JSON.stringify(combinedReviews).length > MAX_REVIEW_CHARS) return false;
  if (state.activeId === null) return true;
  return typeof state.activeId === 'string' && state.sessions.some(session => session.id === state.activeId && !session.archived);
}
