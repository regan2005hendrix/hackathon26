import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmableShortlistIds, makeShortlistPreview } from '../lib/bulk-shortlist.ts';

function fake(id, score, { gaps = [], status = 'review', hasEvidence = true } = {}) {
  return {
    id, name: `Fictional candidate ${id}`, fileName: `${id}.pdf`, summary: '', score, status, gaps,
    evidence: hasEvidence ? [{criterion:'QA',score:3,excerpt:'Led automated tests.',note:''}] : [],
  };
}

test('preserves existing shortlist and interprets presets as a total', () => {
  const p = makeShortlistPreview([fake('yes', 89), fake('old', 95, {status: 'shortlisted'})], 10, 9);
  assert.equal(p.capacity, 1);
  assert.deepEqual(p.suggestedIds, ['yes']);
  assert.deepEqual(confirmableShortlistIds(p, ['old', 'made-up', 'yes', 'yes']), ['yes']);
});

test('does not fill slots with low scores, no evidence, or missing requirements', () => {
  const p = makeShortlistPreview([
    fake('gap', 94, {gaps: ['QA']}),
    fake('good', 80),
    fake('no-evidence', 61, {hasEvidence: false}),
    fake('weak', 49),
    fake('zero', 0),
  ], 10);
  assert.deepEqual(p.suggestedIds, ['good']);
  assert.equal(p.candidates.length, 5);
  assert.deepEqual(confirmableShortlistIds(p, ['good', 'gap']), ['good', 'gap']);
});

test('holds back all equally scored candidates crossing the cutoff', () => {
  const p = makeShortlistPreview([fake('first', 95), fake('tie-a', 81), fake('tie-b', 81), fake('below', 70)], 10, 8);
  assert.deepEqual(p.suggestedIds, ['first']);
  assert.deepEqual([...p.ties], ['tie-a', 'tie-b']);
  assert.deepEqual(confirmableShortlistIds(p, ['first', 'tie-b', 'tie-a']), ['first', 'tie-b']);
});

test('does not discard anyone when a target is already met', () => {
  const p = makeShortlistPreview([fake('strong', 100)], 10, 12);
  assert.equal(p.capacity, 0);
  assert.deepEqual(p.suggestedIds, []);
  assert.deepEqual(confirmableShortlistIds(p, ['strong']), []);
});
