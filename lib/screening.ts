export type Criterion = { id: string; label: string; required: boolean; weight: number };
export type Evidence = { criterion: string; score: number; excerpt: string; note: string };
export type Review = { id: string; name: string; fileName: string; summary: string; score: number; evidence: Evidence[]; gaps: string[]; status: 'review' | 'shortlisted'; roleScope?: string };

const terms = ['React', 'TypeScript', 'JavaScript', 'Python', 'Node.js', 'SQL', 'PostgreSQL', 'AWS', 'Docker', 'Kubernetes', 'Figma', 'User research', 'Product strategy', 'Sales', 'CRM', 'Communication', 'Leadership', 'Testing', 'REST APIs', 'Machine learning', 'Data analysis'];
export function suggestCriteria(jd: string): Criterion[] {
  const found = terms.filter(term => matches(jd, term));
  const selected = found.length ? found.slice(0, 8) : ['Relevant experience', 'Problem solving', 'Communication'];
  return selected.map((label, index) => ({ id: `c${index}`, label, required: index < Math.min(3, selected.length), weight: index < 3 ? 2 : 1 }));
}
function matches(text: string, term: string) {
  const aliases: Record<string, string[]> = { 'Node.js': ['node.js', 'nodejs'], 'REST APIs': ['rest api', 'restful'], 'User research': ['user research', 'user interviews'], 'Machine learning': ['machine learning', 'ml models'], 'CRM': ['crm', 'salesforce', 'hubspot'] };
  return (aliases[term] || [term]).some(alias => new RegExp(`(^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(text));
}
function evidenceFor(text: string, label: string): Evidence {
  const lines = text.split(/\n|(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  const hit = lines.find(line => matches(line, label));
  return hit ? { criterion: label, score: 3, excerpt: hit.slice(0, 220), note: 'Mentioned in the resume. Verify depth in interview.' } : { criterion: label, score: 0, excerpt: '', note: 'No clear evidence found in the resume.' };
}
export function reviewResume(fileName: string, text: string, criteria: Criterion[]): Review {
  const evidence = criteria.map(c => evidenceFor(text, c.label));
  const total = criteria.reduce((sum, c) => sum + c.weight * 4, 0);
  const earned = criteria.reduce((sum, c, i) => sum + c.weight * evidence[i].score, 0);
  const score = total ? Math.round(earned / total * 100) : 0;
  const gaps = criteria.filter((c, i) => c.required && evidence[i].score === 0).map(c => c.label);
  const first = text.split('\n').map(s => s.trim()).find(s => s.length > 2 && s.length < 70) || fileName.replace(/\.[^.]+$/, '');
  const name = first.includes('@') || /resume|curriculum/i.test(first) ? fileName.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ') : first;
  const strengths = evidence.filter(e => e.score > 0).map(e => e.criterion);
  return { id: crypto.randomUUID(), name, fileName, score, evidence, gaps, status: 'review', summary: strengths.length ? `Evidence found for ${strengths.slice(0, 3).join(', ')}${strengths.length > 3 ? ' and more' : ''}.` : 'No clear evidence for the selected criteria was found.' };
}
export function rankReviews(reviews: Review[]) { return [...reviews].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)); }
