import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewResume, rankReviews, suggestCriteria } from '../lib/screening.ts';

test('suggests editable criteria from a job description', () => {
  const criteria = suggestCriteria('Build React and TypeScript apps with testing.');
  assert.deepEqual(criteria.map(c => c.label), ['React', 'TypeScript', 'Testing']);
  assert.equal(criteria[0].required, true);
});
test('ranks by verified evidence and marks missing required criteria as unverified', () => {
  const criteria = [{ id:'a',label:'React',required:true,weight:2 },{ id:'b',label:'AWS',required:true,weight:2 }];
  const strong = reviewResume('Ada.docx','Ada Lovelace\nBuilt React apps and deployed them on AWS.',criteria);
  const partial = reviewResume('Ben.pdf','Ben Example\nBuilt React apps for customers.',criteria);
  assert.equal(strong.score,75);
  assert.equal(partial.score,38);
  assert.deepEqual(partial.gaps,['AWS']);
  assert.deepEqual(rankReviews([partial,strong]).map(x=>x.name),['Ada Lovelace','Ben Example']);
});
test('does not count a skill inside an unrelated word', () => {
  const criteria = [{ id:'a',label:'React',required:true,weight:2 }];
  assert.equal(reviewResume('One.pdf','One Candidate\nCreated reactive artwork.',criteria).score,0);
});
