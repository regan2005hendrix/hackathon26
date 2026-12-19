'use client';

import { useId, useState } from 'react';
import { WandSparkles } from 'lucide-react';
import { composeRoleDescription, roleDescriptionWithoutCriteria, roleProfilePrefill } from '../../lib/role-profile';
import type { RoleDepth, RoleProfileDraft } from '../../lib/role-profile';

type Props = {
  description: string;
  disabled?: boolean;
  onApply: (result: RoleProfileDraft) => void;
};

export default function RoleBuilder({ description, disabled = false, onApply }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [context, setContext] = useState('');
  const [depth, setDepth] = useState<RoleDepth>('quick');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<RoleProfileDraft | null>(null);
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const inputKey = JSON.stringify([title.trim(), context.trim(), depth]);
  const stale = draft !== null && generatedFor !== inputKey;
  const labels = draft?.criteria.map(c => c.label.trim().toLowerCase()) ?? [];
  const canApply = Boolean(draft && draft.description.trim().length >= 30 && labels.length && labels.every(label => label.length >= 2) && new Set(labels).size === labels.length);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    if (!draft) {
      const prefill = roleProfilePrefill(description);
      setTitle(prefill.title);
      setContext(prefill.context);
    }
    setError('');
    setAnnouncement('');
    setOpen(true);
  }

  async function generate() {
    if (disabled || busy || title.trim().length < 2) return;
    setBusy(true);
    setError('');
    setAnnouncement('');
    try {
      const response = await fetch('/api/role-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, context, depth }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result) throw new Error(result?.error || 'Could not build the role draft. Try again.');
      const received = result as RoleProfileDraft;
      setDraft({ ...received, description: roleDescriptionWithoutCriteria(received.description) });
      setGeneratedFor(inputKey);
      setAnnouncement('Draft ready. Review and edit before applying.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not build the role draft.');
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    if (!draft || !canApply || stale || disabled || busy) return;
    const criteria = draft.criteria.map(c => ({ ...c, label: c.label.trim() }));
    onApply({ description: composeRoleDescription(draft.description, criteria), criteria });
    setDraft(null);
    setGeneratedFor(null);
    setAnnouncement('Role draft applied.');
    setOpen(false);
  }

  return (
    <div className="role-builder">
      <button
        type="button"
        className="outline-btn role-builder__toggle"
        aria-expanded={open}
        aria-controls={id + '-panel'}
        onClick={toggle}
        disabled={disabled || busy}
      >
        <WandSparkles size={17} aria-hidden="true" /> Build with AI
      </button>

      {open && (
        <div className="role-builder__panel" id={id + '-panel'}>
          <label className="role-builder__field">
            Role title
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="e.g. Senior Shopify Tech Lead"
              maxLength={140}
              disabled={disabled || busy}
            />
          </label>
          <label className="role-builder__field">
            Role details (optional)
            <textarea
              value={context}
              onChange={event => setContext(event.target.value)}
              placeholder="e.g. Own storefront themes and mentor two developers"
              maxLength={12000}
              rows={3}
              disabled={disabled || busy}
            />
          </label>
          <fieldset className="role-builder__depth" disabled={disabled || busy}>
            <legend>Draft detail</legend>
            <label><input type="radio" name={id + '-depth'} checked={depth === 'quick'} onChange={() => setDepth('quick')} /> Quick</label>
            <label><input type="radio" name={id + '-depth'} checked={depth === 'detailed'} onChange={() => setDepth('detailed')} /> Detailed</label>
          </fieldset>
          <p>AI drafts suggestions from the title and role details. Don’t include candidate information.</p>
          <div className="role-builder__actions">
            <button className="primary-btn" type="button" onClick={generate} disabled={disabled || busy || title.trim().length < 2}>
              {busy ? 'Building draft…' : draft ? 'Regenerate draft' : 'Generate role draft'}
            </button>
          </div>
          {error && <p className="role-builder__status" role="alert">{error}</p>}
          {draft && (
            <div className="role-builder__preview">
              <h3>Review your role draft</h3>
              <p>Applying this replaces the current description and screening criteria. It won’t publish a job post.</p>
              {stale && <p>Role details changed. Regenerate the draft before applying it.</p>}
              <label className="role-builder__field">
                Draft job description (skills are added from the checklist below)
                <textarea
                  value={draft.description}
                  rows={8}
                  maxLength={10900}
                  onChange={event => setDraft({ ...draft, description: event.target.value })}
                  disabled={disabled || busy}
                />
              </label>
              <fieldset disabled={disabled || busy}>
                <legend>Draft screening criteria</legend>
                {draft.criteria.map(c => (
                  <div className="role-builder__field" key={c.id}>
                    <input
                      aria-label="Criterion label"
                      value={c.label}
                      maxLength={80}
                      onChange={event => setDraft({ ...draft, criteria: draft.criteria.map(item => item.id === c.id ? { ...item, label: event.target.value } : item) })}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={c.required}
                        onChange={event => setDraft({ ...draft, criteria: draft.criteria.map(item => item.id === c.id ? { ...item, required: event.target.checked, weight: event.target.checked ? 2 : 1 } : item) })}
                      /> {c.required ? 'Must-have' : 'Nice-to-have'}
                    </label>
                    <button
                      className="outline-btn"
                      type="button"
                      aria-label={`Remove ${c.label || 'criterion'}`}
                      onClick={() => setDraft({ ...draft, criteria: draft.criteria.filter(item => item.id !== c.id) })}
                    >Remove</button>
                  </div>
                ))}
              </fieldset>
              {!canApply && <p>Use at least 30 characters in the description and give each criterion a unique label.</p>}
              <div className="role-builder__actions">
                <button className="primary-btn" type="button" onClick={apply} disabled={disabled || busy || stale || !canApply}>Use this role draft</button>
              </div>
            </div>
          )}
        </div>
      )}
      <p className="role-builder__status" role="status">{busy ? 'Building role draft…' : announcement}</p>
    </div>
  );
}
