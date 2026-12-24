import test from 'node:test';
import assert from 'node:assert/strict';
import { editCall, emptyCall, generateCall } from '../lib/call-prep.ts';

const source = {
  jd: 'Develop customer order APIs in Node.js.',
  criteria: [{ label: 'Node.js', required: true }, { label: 'Testing', required: false }],
  evidence: [
    { criterion: 'Node.js', score: 3, excerpt: 'Built an orders API.', note: 'Private review.' },
    { criterion: 'Testing', score: 0, excerpt: '', note: 'No mention of testing.' },
  ],
};
const question = {
  question: 'How would you test an order API?',
  listenFor: 'Ask about failed orders, retries and edge cases.',
  evidenceIndex: 1,
};
const confirmed = {
  ...emptyCall(), notes: 'Used mocks for errors.', summary: 'Candidate described error testing.', approved: true,
};

test('guide generation cites an unverified criterion without sending notes or replacing an approved summary', async () => {
  let payload;
  const next = await generateCall(confirmed, source, 'guide', async (_, user) => {
    payload = JSON.parse(user);
    return { guide: [question] };
  });
  assert.deepEqual(payload, {
    jd: source.jd, criteria: source.criteria,
    evidence: [
      { evidenceIndex: 0, criterion: 'Node.js', excerpt: 'Built an orders API.' },
      { evidenceIndex: 1, criterion: 'Testing', excerpt: '' },
    ],
  });
  assert.deepEqual(next, { ...confirmed, guide: [question], jd: source.jd });
});

test('missing inputs block AI calls and malformed guide references are rejected', async () => {
  const noAI = () => assert.fail('Unexpected model call');
  await assert.rejects(generateCall(emptyCall(), source, 'summary', noAI), { status: 400 });
  await assert.rejects(generateCall(emptyCall(), { ...source, jd: ' ' }, 'guide', noAI), { status: 400 });
  await assert.rejects(generateCall(emptyCall(), { ...source, evidence: [] }, 'guide', noAI), { status: 400 });
  for (const guide of [[], [{}], [{ ...question, evidenceIndex: 2 }], [{ ...question, listenFor: ' ' }]]) {
    await assert.rejects(generateCall(emptyCall(), source, 'guide', async () => ({ guide })), { status: 502 });
  }
});

test('drafting sends only saved notes and never approves AI output', async () => {
  const draft = await generateCall(confirmed, source, 'summary', async (_, user) => {
    assert.deepEqual(JSON.parse(user), { notes: confirmed.notes });
    return { summary: 'Used mocks to test for errors.', approved: true };
  });
  assert.equal(draft.approved, false);
  assert.equal(draft.summary, 'Used mocks to test for errors.');
  await assert.rejects(generateCall(confirmed, source, 'summary', async () => ({ summary: '  ' })), { status: 502 });
});

test('approval requires a reviewed summary and notes and is revoked on subsequent edits to either', () => {
  const edits = { ...confirmed, approve: true };
  assert.throws(() => editCall(emptyCall(), { ...edits, notes: ' ' }, 2), { status: 400 });
  assert.throws(() => editCall(emptyCall(), { ...edits, summary: '' }, 2), { status: 400 });
  const approved = editCall(emptyCall(), edits, 2);
  assert.equal(approved.approved, true);
  const autosave = { ...edits, approve: false };
  assert.equal(editCall(approved, { ...autosave, guide: [question] }, 2).approved, true);
  assert.equal(editCall(approved, { ...autosave, notes: 'Corrected note' }, 2).approved, false);
  assert.equal(editCall(approved, { ...autosave, summary: 'Updated draft' }, 2).approved, false);
});

test('manual saves reject oversized data and invalid references and cannot set role, revision or approval directly', () => {
  const edits = { ...confirmed, approve: false, jd: 'Replacement', revision: 42 };
  const saved = editCall(emptyCall(), edits, 2);
  assert.deepEqual(saved, { ...confirmed, approved: false });
  for (const patch of [
    { guide: [{ ...question, evidenceIndex: -1 }] }, { guide: [{ ...question, question: 'x'.repeat(601) }] },
    { notes: 'x'.repeat(12_001) }, { summary: 'x'.repeat(4001) }, { approve: 'true' },
  ]) {
    assert.throws(() => editCall(emptyCall(), { ...edits, ...patch }, 2), { status: 400 });
  }
});
