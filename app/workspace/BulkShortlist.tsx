'use client';

import { useId, useMemo, useRef, useState } from 'react';
import {
  confirmableShortlistIds,
  makeShortlistPreview,
  MIN_SUGGESTED_MATCH,
  SHORTLIST_TARGETS,
  type ShortlistTarget,
} from '../../lib/bulk-shortlist';
import type { Review } from '../../lib/screening';

type Props = {
  ranked: readonly Review[];
  existingShortlistedCount?: number;
  onConfirm: (ids: string[]) => void;
  onUndo?: (ids: string[]) => void;
  disabled?: boolean;
};

export function BulkShortlist({ ranked, existingShortlistedCount, onConfirm, onUndo, disabled }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const explanation = useId();
  const [target, setTarget] = useState<ShortlistTarget>(10);
  const [selected, setSelected] = useState<string[]>([]);
  const [lastAdded, setLastAdded] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('');
  const preview = useMemo(() => makeShortlistPreview(ranked, target, existingShortlistedCount), [ranked, target, existingShortlistedCount]);
  const selection = confirmableShortlistIds(preview, selected);
  const selectedIds = new Set(selection);

  function selectPreset(next: ShortlistTarget) {
    setTarget(next);
    setSelected(makeShortlistPreview(ranked, next, existingShortlistedCount).suggestedIds);
  }
  function open() {
    selectPreset(10);
    dialog.current?.showModal();
  }
  function close() { dialog.current?.close(); }
  function confirm() {
    if (disabled || !selection.length) return;
    onConfirm(selection);
    setLastAdded(selection);
    setFeedback(`Added ${selection.length} to shortlist.`);
    close();
  }
  function undo() {
    if (disabled || !onUndo || !lastAdded.length) return;
    onUndo(lastAdded);
    setLastAdded([]);
    setFeedback('Bulk shortlist undone.');
    trigger.current?.focus();
  }

  return (
    <div className="bulk-shortlist">
      <button
        type="button"
        className="outline-btn bulk-shortlist__trigger"
        ref={trigger}
        onClick={open}
        disabled={disabled || !preview.candidates.length}
        aria-haspopup="dialog"
      >Bulk shortlist <span aria-hidden="true">▾</span></button>
      <span role="status" className="bulk-shortlist__status">{feedback}</span>
      {onUndo && lastAdded.length > 0 && (
        <button type="button" disabled={disabled} onClick={undo} className="outline-btn bulk-shortlist__undo">Undo bulk add</button>
      )}
      <dialog
        ref={dialog}
        className="bulk-shortlist__dialog"
        aria-labelledby={title}
        aria-describedby={explanation}
        onClose={() => trigger.current?.focus()}
      >
        <header className="bulk-shortlist__heading">
          <h3 id={title}>Bulk shortlist</h3>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close shortlist preview">×</button>
        </header>
        <p id={explanation}>Preview matches against the approved role criteria. Nothing changes until you confirm.</p>
        <div className="bulk-shortlist__presets" role="group" aria-label="Target shortlist size">
          {SHORTLIST_TARGETS.map(option => <button
            type="button"
            key={option}
            className="outline-btn"
            aria-pressed={target === option}
            onClick={() => selectPreset(option)}
          >Top {option}</button>)}
        </div>
        <p role="status" className="bulk-shortlist__notice">
          {preview.existing} already shortlisted · {selection.length} selected to add
          {preview.capacity === 0 ? ` · The shortlist already meets or exceeds Top ${target}.` : ''}
        </p>
        <p className="bulk-shortlist__notice">
          Matches below {MIN_SUGGESTED_MATCH}%, without clear résumé evidence, with unverified must-haves, or tied at the cutoff are left unchecked for your review.
        </p>
        {preview.ties.size > 0 && <p className="bulk-shortlist__notice">There’s a tie at the cutoff. Choose who to include.</p>}
        <ul className="bulk-shortlist__list" aria-label="Candidates to review">
          {preview.candidates.map(review => {
            const checked = selectedIds.has(review.id);
            const unclear = !review.evidence.some(item => item.score > 0 && item.excerpt.trim().length > 0);
            const notices = [
              review.gaps.length > 0 ? 'Must-have evidence unverified' : '',
              unclear ? 'No clear evidence' : '',
              review.score < MIN_SUGGESTED_MATCH ? 'Below suggestion threshold' : '',
              preview.ties.has(review.id) ? 'Tied at cutoff' : '',
            ].filter(Boolean);
            return (
              <li key={review.id} className="bulk-shortlist__candidate">
                <label>
                  <input type="checkbox" checked={checked} disabled={disabled || (!checked && selection.length >= preview.capacity)} onChange={event => {
                    setSelected(event.target.checked ? [...selection, review.id] : selection.filter(id => id !== review.id));
                  }} />
                  <span><strong>{review.name}</strong> · {review.score}% evidence match
                    {notices.length > 0 && <small>{notices.join(' · ')}</small>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <footer className="bulk-shortlist__actions">
          <button type="button" className="outline-btn" onClick={close}>Cancel</button>
          <button type="button" className="primary-btn" disabled={disabled || !selection.length} onClick={confirm}>
            Confirm {selection.length > 0 ? `and add ${selection.length}` : 'shortlist'}
          </button>
        </footer>
      </dialog>
    </div>
  );
}
