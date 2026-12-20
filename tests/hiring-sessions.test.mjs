import test from 'node:test';
import assert from 'node:assert/strict';
import { emptySession, validateHiringWorkspace } from '../lib/hiring-sessions.ts';

const workspace = (sessions, activeId = sessions.find(s => !s.archived)?.id ?? null) => ({ revision: 0, activeId, sessions });
const reviewed = (n, text = '') => Array.from({ length: n }, (_, i) => ({ id: String(i), name: 'Fictional review', fileName: 'test.pdf', summary: text, score: 0, evidence: [], gaps: [], status: 'review' }));

test('separate sessions may share a role label but never an identifier', () => {
  const tech = emptySession('tech', 'Tech');
  const design = emptySession('design', 'Tech');
  tech.reviews = reviewed(3);
  assert.deepEqual(design.reviews, []);
  assert(validateHiringWorkspace(workspace([tech, design], 'design')));
  assert(!validateHiringWorkspace(workspace([tech, { ...design, id: 'tech' }])));
});

test('archives count against the session and review caps, but cannot be active', () => {
  const sessions = Array.from({ length: 20 }, (_, i) => ({ ...emptySession(`role-${i}`, 'Role'), archived: true }));
  sessions[0].reviews = reviewed(499);
  sessions[19].reviews = reviewed(1);
  assert(validateHiringWorkspace(workspace(sessions)));
  assert(!validateHiringWorkspace(workspace(sessions, 'role-0')));
  assert(!validateHiringWorkspace(workspace([...sessions, emptySession('overflow', 'New')])));
  sessions[19].reviews.push(...reviewed(1));
  assert(!validateHiringWorkspace(workspace(sessions)));
});

test('metadata cap spans all sessions and deletion may leave an empty account', () => {
  const a = { ...emptySession('a', 'Tech'), reviews: reviewed(1, 'x'.repeat(1_100_000)) };
  const b = { ...emptySession('b', 'Design'), reviews: reviewed(1, 'y'.repeat(1_100_000)) };
  assert(validateHiringWorkspace(workspace([a])));
  assert(!validateHiringWorkspace(workspace([a,b])));
  assert(validateHiringWorkspace(workspace([])));
  assert(!validateHiringWorkspace(workspace([], 'a')));
  assert(!validateHiringWorkspace({ ...workspace([]), revision: -1 }));
});
