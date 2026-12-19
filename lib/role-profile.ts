import type { Criterion } from './screening';

export type RoleDepth = 'quick' | 'detailed';
export type RoleProfileInput = { title: string; context: string; depth: RoleDepth };
export type RoleProfileDraft = { description: string; criteria: Criterion[] };

const depthLimit = { quick: 6, detailed: 12 };
const titleLimit = 140;
const contextLimit = 12000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function parseRoleProfileInput(value: unknown): RoleProfileInput {
  if (!isRecord(value) || typeof value.title !== 'string') throw new Error('Enter a role title.');
  const title = value.title.trim();
  if (title.length < 2 || title.length > titleLimit || /[\r\n]/.test(title) || !/[\p{L}\p{N}]/u.test(title)) {
    throw new Error('Enter a role title between 2 and 140 characters.');
  }
  const context = value.context === undefined ? '' : value.context;
  if (typeof context !== 'string' || context.length > contextLimit) throw new Error('Keep role details under 12,000 characters.');
  const depth = value.depth === undefined ? 'quick' : value.depth;
  if (depth !== 'quick' && depth !== 'detailed') throw new Error('Choose Quick or Detailed.');
  return { title, context: context.trim(), depth };
}

export function roleProfilePrefill(description: string): Pick<RoleProfileInput, 'title' | 'context'> {
  const value = description.trim();
  if (value.length <= titleLimit && !/[\r\n]/.test(value)) return { title: value, context: '' };
  const firstLine = value.split(/\r?\n/, 1)[0].trim().replace(/^#+\s*/, '');
  return { title: firstLine.length <= titleLimit && !/[.:;!?]$/.test(firstLine) ? firstLine : '', context: value.slice(0, contextLimit) };
}

function cleanLine(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const clean = value.trim().replace(/\s+/g, ' ');
  return clean.length <= max ? clean : '';
}

function cleanList(value: unknown, limit: number, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const lines = value.map(item => cleanLine(item, max)).filter(Boolean);
  const used = new Set<string>();
  return lines.filter(line => {
    const key = line.toLowerCase();
    if (used.has(key)) return false;
    used.add(key);
    return true;
  }).slice(0, limit);
}

export function normalizeRoleProfile(value: unknown, input: RoleProfileInput): RoleProfileDraft {
  if (!isRecord(value)) throw new Error('AI returned an invalid role draft.');
  const summary = cleanLine(value.summary, 500);
  const responsibilities = cleanList(value.responsibilities, input.depth === 'quick' ? 4 : 7, 220);
  const stack = cleanList(value.stack, input.depth === 'quick' ? 6 : 12, 80);
  if (!summary || !responsibilities.length || !Array.isArray(value.criteria)) throw new Error('AI returned an incomplete role draft.');

  const criteria: Criterion[] = [];
  const used = new Set<string>();
  for (const item of value.criteria) {
    if (!isRecord(item)) continue;
    const label = cleanLine(item.label, 80);
    if (label.length < 2 || used.has(label.toLowerCase())) continue;
    used.add(label.toLowerCase());
    // Missing or malformed priority must never introduce a mandatory screening requirement.
    const required = item.required === true;
    criteria.push({ id: 'role-' + (criteria.length + 1), label, required, weight: required ? 2 : 1 });
    if (criteria.length >= depthLimit[input.depth]) break;
  }
  if (!criteria.length) throw new Error('AI did not return usable screening criteria.');

  const description = [
    input.title,
    summary,
    ...section('Responsibilities', responsibilities),
    ...section('Tools and stack to confirm', stack),
  ].join('\n\n');
  return { description: composeRoleDescription(description, criteria), criteria };
}

function section(heading: string, rows: string[]): string[] {
  return rows.length ? [heading + '\n' + rows.map(row => '- ' + row).join('\n')] : [];
}

export function roleDescriptionWithoutCriteria(value: string): string {
  return value.split(/\n\n(?:Must-have skills|Nice-to-have skills)\n- /, 1)[0];
}

export function composeRoleDescription(description: string, criteria: Criterion[]): string {
  return [
    description.trim(),
    ...section('Must-have skills', criteria.filter(c => c.required).map(c => c.label.trim())),
    ...section('Nice-to-have skills', criteria.filter(c => !c.required).map(c => c.label.trim())),
  ].join('\n\n');
}
