import test from 'node:test';
import assert from 'node:assert/strict';
import { composeRoleDescription, normalizeRoleProfile, parseRoleProfileInput, roleDescriptionWithoutCriteria, roleProfilePrefill } from '../lib/role-profile.ts';

test('accepts a short title, defaults to Quick, and validates optional fields', () => {
  assert.deepEqual(parseRoleProfileInput({ title: '  Shopify Lead ' }), { title: 'Shopify Lead', depth: 'quick', context: '' });
  assert.equal(parseRoleProfileInput({ title: 'AI', depth: 'detailed', context: ' UK ' }).context, 'UK');
  assert.throws(() => parseRoleProfileInput({ title: '  ' }), /title/);
  assert.throws(() => parseRoleProfileInput({ title: 'x\nx' }), /title/);
  assert.throws(() => parseRoleProfileInput({ title: 'QA lead', depth: 'expert' }), /Quick or Detailed/);
  assert.throws(() => parseRoleProfileInput({ title: 'QA lead', context: 'x'.repeat(12001) }), /12,000/);
});

test('normalizes role output and never treats malformed priorities as required', () => {
  const input = parseRoleProfileInput({ title: 'Shopify Lead' });
  const draft = normalizeRoleProfile({
    summary: 'Own the storefront.',
    responsibilities: ['Review theme changes.'],
    stack: ['Liquid', 'liquid'],
    criteria: [{ label: ' Liquid ', required: true }, { label: 'liquid', required: false }, { label: 'SQL', required: 'true' }, null],
  }, input);
  assert.equal(draft.criteria.length, 2);
  assert.equal(draft.criteria[0].required, true);
  assert.equal(draft.criteria[1].required, false);
  assert.match(draft.description, /Must-have skills\n- Liquid/);
  assert.match(draft.description, /Nice-to-have skills\n- SQL/);
  assert.throws(() => normalizeRoleProfile({ summary: 'missing both arrays' }, input), /incomplete/);
  assert.throws(() => normalizeRoleProfile({ summary: 'Draft', responsibilities: ['Edit'], criteria: [null, { label: '' }] }, input), /usable/);
});

test('Quick and Detailed cover the same role without altering input seniority', () => {
  const value = {
    summary: 'Own the storefront.',
    responsibilities: Array.from({ length: 8 }, (_, i) => 'Responsibility ' + i),
    criteria: Array.from({ length: 14 }, (_, i) => ({ label: 'Criterion ' + i })),
  };
  const quick = normalizeRoleProfile(value, parseRoleProfileInput({ title: 'Senior Shopify Tech Lead' }));
  const detailed = normalizeRoleProfile(value, parseRoleProfileInput({ title: 'Senior Shopify Tech Lead', depth: 'detailed' }));
  assert.equal(quick.criteria.length, 6);
  assert.equal(detailed.criteria.length, 12);
  assert.ok(quick.description.startsWith('Senior Shopify Tech Lead\n\n'));
  assert.ok(detailed.description.startsWith('Senior Shopify Tech Lead\n\n'));
  assert.deepEqual(roleProfilePrefill('Shopify Lead'), { title: 'Shopify Lead', context: '' });
  assert.deepEqual(roleProfilePrefill('## Shopify Lead\nOwn the storefront.'), { title: 'Shopify Lead', context: '## Shopify Lead\nOwn the storefront.' });
});

test('applying an edited checklist regenerates the job description skills sections', () => {
  const criteria = [{ id: 'role-1', label: 'Theme testing', required: false, weight: 1 }];
  const source = 'Shopify Lead\n\nOwn storefront changes.';
  const previousDraft = composeRoleDescription(source, [{ ...criteria[0], label: 'Theme delivery', required: true }]);
  const next = composeRoleDescription(roleDescriptionWithoutCriteria(previousDraft), criteria);
  assert.doesNotMatch(next, /Must-have|Theme delivery/);
  assert.match(next, /Nice-to-have skills\n- Theme testing/);
});
