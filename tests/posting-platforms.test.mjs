import test from 'node:test';
import assert from 'node:assert/strict';
import { postingPlatforms } from '../lib/posting-platforms.ts';

test('employer destinations remain visible even with a title only or no India keyword',()=>{
  for(const jd of ['', 'Senior Shopify Tech Lead', 'Software engineering intern']) {
    const result=postingPlatforms(jd);
    assert.deepEqual(result.map(p=>p.name), ['LinkedIn','Naukri','Internshala','Indeed','Wellfound','Hirist']);
    assert.equal(result.find(p=>p.name==='Naukri')?.url,'https://recruit.naukri.com/');
    assert.equal(result.find(p=>p.name==='Internshala')?.url,'https://internshala.com/hire-talent/');
  }
});

test('design roles include the design-specific destination without hiding the main options',()=>{
  const result=postingPlatforms('UI/UX designer');
  assert.equal(result.at(-1)?.name,'Dribbble');
  assert.equal(new Set(result.map(p=>p.url)).size,result.length);
  assert.ok(result.every(p=>new URL(p.url).protocol==='https:'));
});
