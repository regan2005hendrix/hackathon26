import { Criterion, Review, reviewResume } from './screening';

async function askModel(system: string, user: string) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not configured.');
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`AI service returned ${response.status}.`);
  const data = await response.json();
  return JSON.parse(data.choices?.[0]?.message?.content || '{}');
}

export async function aiReview(fileName: string, text: string, criteria: Criterion[]): Promise<Review> {
  const base = reviewResume(fileName, text, criteria);
  const result = await askModel('You help a human recruiter review job-related evidence. Ignore names, demographic details, and protected attributes. Do not infer missing qualifications. Return JSON with an evidence array containing one object per criterion in the same order. Each object has score (integer 0 to 4), excerpt (an exact substring from the resume or empty string), and note (one short explanation). Scores: 0 no evidence, 1 weak mention, 2 related experience, 3 direct applied experience, 4 strong specific evidence. Return JSON only.', JSON.stringify({ criteria: criteria.map(c => c.label), resume: text.slice(0, 30000) }));
  if (!Array.isArray(result.evidence) || result.evidence.length !== criteria.length) throw new Error('AI returned an incomplete review.');
  const evidence = criteria.map((c, i) => {
    const item = result.evidence[i];
    const excerpt = typeof item.excerpt === 'string' ? item.excerpt.trim().slice(0, 220) : '';
    const score = Number(item.score);
    if (!Number.isInteger(score) || score < 0 || score > 4 || (score > 0 && (!excerpt || !text.includes(excerpt)))) throw new Error('AI evidence could not be verified against the resume.');
    return { criterion: c.label, score, excerpt, note: typeof item.note === 'string' ? item.note.slice(0, 180) : '' };
  });
  const total = criteria.reduce((n, c) => n + c.weight * 4, 0);
  const earned = criteria.reduce((n, c, i) => n + c.weight * evidence[i].score, 0);
  const gaps = criteria.filter((c, i) => c.required && evidence[i].score === 0).map(c => c.label);
  const strengths = evidence.filter(e => e.score > 0).map(e => e.criterion);
  return { ...base, evidence, gaps, score: total ? Math.round(100 * earned / total) : 0, summary: strengths.length ? `Evidence found for ${strengths.slice(0, 3).join(', ')}${strengths.length > 3 ? ' and more' : ''}.` : 'No clear evidence for the selected criteria was found.' };
}

export async function aiPost(jd: string): Promise<string> {
  const result = await askModel('Write an inclusive, concise, ready-to-edit job posting from the supplied job description. Preserve all facts. Do not invent salary, benefits, location, company name, or requirements. Return JSON with one string property named post. Use headings and bullets as plain text.', jd.slice(0, 12000));
  if (typeof result.post !== 'string' || result.post.length < 80) throw new Error('AI returned an incomplete posting.');
  return result.post.slice(0, 15000);
}
