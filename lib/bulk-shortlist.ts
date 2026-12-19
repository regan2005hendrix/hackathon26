import type { Review } from './screening';

export const SHORTLIST_TARGETS = [10, 20, 50] as const;
export type ShortlistTarget = typeof SHORTLIST_TARGETS[number];
export const MIN_SUGGESTED_MATCH = 50;

export type ShortlistPreview = {
  existing: number;
  capacity: number;
  candidates: Review[];
  suggestedIds: string[];
  ties: Set<string>;
};

export function makeShortlistPreview(
  ranked: readonly Review[],
  target: ShortlistTarget,
  externalExistingCount = 0,
): ShortlistPreview {
  const unique = [...new Map(ranked.map(review => [review.id, review])).values()];
  const existing = Math.max(unique.filter(review => review.status === 'shortlisted').length, externalExistingCount);
  const capacity = Math.max(0, target - existing);
  const candidates = unique.filter(review => review.status === 'review');
  const eligible = candidates.filter(review =>
    Number.isFinite(review.score) && review.score >= MIN_SUGGESTED_MATCH &&
    review.gaps.length === 0 && review.evidence.some(item => item.score > 0 && item.excerpt.trim().length > 0),
  ).sort((a, b) => b.score - a.score);
  const provisional = eligible.slice(0, capacity);
  const boundaryScore = provisional.at(-1)?.score;
  const ties = new Set<string>();
  if (boundaryScore !== undefined && eligible[capacity]?.score === boundaryScore) {
    for (const review of eligible) {
      if (review.score === boundaryScore) ties.add(review.id);
    }
  }
  return {
    existing, capacity, candidates, ties,
    suggestedIds: provisional.filter(review => !ties.has(review.id)).map(review => review.id),
  };
}

export function confirmableShortlistIds(preview: ShortlistPreview, requested: Iterable<string>): string[] {
  const candidates = new Set(preview.candidates.map(review => review.id));
  return [...new Set(requested)].filter(id => candidates.has(id)).slice(0, preview.capacity);
}
