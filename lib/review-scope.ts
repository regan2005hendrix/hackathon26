import type { Criterion } from './screening';

/** Identifies the exact approved text and criterion settings used for a review. */
export async function reviewScope(description: string, criteria: readonly Criterion[]): Promise<string> {
  const ordered = criteria.map(({label,required,weight}) =>
    [label.trim().replace(/\s+/g, ' '), required, weight] as const
  ).sort((a,b) => {
    const ka=JSON.stringify(a), kb=JSON.stringify(b);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const input = JSON.stringify([description.trim().replace(/\s+/g, ' '), ordered]);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,'0')).join('');
}
