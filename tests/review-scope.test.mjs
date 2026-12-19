import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewScope } from '../lib/review-scope.ts';
const a={id:'old1',label:'Shopify theme development',required:true,weight:3};
const b={id:'old2',label:'GraphQL',required:false,weight:1};
test('matching text and criteria retain scope despite reordered or regenerated IDs', async()=>{
  const previous=await reviewScope('Lead the storefront', [a,b]);
  assert.equal(previous,await reviewScope(' Lead   the storefront ', [{...b,id:'1'},{...a,id:'2'}]));
});
test('role, weights and requirement edits invalidate prior scores for bulk selection', async()=>{
  const previous=await reviewScope('Lead the storefront', [a,b]);
  assert.notEqual(previous,await reviewScope('Lead analytics', [a,b]));
  assert.notEqual(previous,await reviewScope('Lead the storefront', [{...a,weight:1},b]));
  assert.notEqual(previous,await reviewScope('Lead the storefront', [{...a,required:false},b]));
  assert.notEqual(previous,await reviewScope('Lead the storefront', [{...a,label:'Ruby'},b]));
});
