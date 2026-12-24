'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { MAX_SESSIONS, type HiringWorkspace } from '../../lib/hiring-sessions';

type Props = {
  state: HiringWorkspace;
  busy: boolean;
  blocked: boolean;
  batchName: string;
  onSwitch: (id: string) => void;
  onCreate: (name: string) => void;
  onArchive: (id: string, archived: boolean) => void;
  onDelete: (id: string) => void;
};

export function SessionManager({ state, busy, blocked, batchName, onSwitch, onCreate, onArchive, onDelete }: Props) {
  const [manage, setManage] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const target = state.sessions.find(s => s.id === confirmId);
  const atLimit = state.sessions.length >= MAX_SESSIONS;
  const active = state.sessions.filter(s => !s.archived);
  const archived = state.sessions.filter(s => s.archived);

  return <section className="session-manager" aria-label="Hiring sessions">
    <div className="session-bar">
      <label className="session-picker">
        <span className="field-label">HIRING SESSION</span>
        <select aria-label="Hiring session" value={state.activeId ?? ''} onChange={event => onSwitch(event.target.value)} disabled={blocked || !active.length}>
          {!state.activeId && <option value="">No active session</option>}
          {active.map((s, index) => <option key={s.id} value={s.id}>{s.name}{active.some(x => x.id !== s.id && x.name === s.name) ? ' · ' + (index + 1) : ''}</option>)}
        </select>
      </label>
      <div className="session-actions">
        <button type="button" className="outline-btn" onClick={() => setCreating(x => !x)} aria-expanded={creating} disabled={blocked || atLimit}><Plus size={16}/> New session</button>
        <button type="button" className="outline-btn" onClick={() => {setManage(x => !x); setConfirmId(null);}} aria-expanded={manage}>Manage</button>
      </div>
    </div>
    <p className="session-note">{state.sessions.length}/{MAX_SESSIONS} saved sessions, including archived.{busy && batchName ? ` Uploads in progress will stay in ${batchName}.` : ''}{atLimit ? ' Delete a session to make room for another.' : ''}</p>
    {creating && <form className="session-create" onSubmit={event => {event.preventDefault(); if (!name.trim() || atLimit || blocked) return; onCreate(name.trim()); setCreating(false); setName('');}}>
      <label>Session name<input autoFocus value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Design team" maxLength={80} required/></label>
      <button className="primary-btn" type="submit" disabled={!name.trim() || blocked || atLimit}>Create session</button>
      <button className="outline-btn" type="button" onClick={() => setCreating(false)}>Cancel</button>
    </form>}
    {manage && <div className="session-list">
      {[{ title: 'Active sessions', rows: active }, { title: 'Archived sessions', rows: archived }].map(({title, rows}) => <div key={title}>
        <h2>{title}</h2>
        {!rows.length && <p className="session-note">None</p>}
        {rows.map(s => <div key={s.id} className="session-row">
          <div><strong>{s.name}{s.id === state.activeId ? ' (current)' : ''}</strong><small>{s.reviews.length} reviews · {s.reviews.filter(r => r.status === 'shortlisted').length} shortlisted</small></div>
          <div className="session-actions">
            {s.archived && <button className="outline-btn" type="button" onClick={() => onArchive(s.id, false)} disabled={blocked}>Restore</button>}
            {!s.archived && <button className="outline-btn" type="button" onClick={() => onArchive(s.id, true)} disabled={busy || blocked}>Archive</button>}
            <button className="remove-btn" type="button" onClick={() => setConfirmId(s.id)} disabled={busy || blocked} aria-label={`Delete ${s.name}`}>Delete</button>
          </div>
          {target?.id === s.id && <div className="session-confirm" role="group" aria-label={`Confirm deleting ${target.name}`}>
            <p>Delete <strong>{target.name}</strong> and its {target.reviews.length} candidate reviews, including {target.reviews.filter(r => r.status === 'shortlisted').length} shortlist picks, along with all call guides, notes and summaries? This can’t be undone.</p>
            <div className="session-actions">
              <button className="outline-btn" type="button" onClick={() => setConfirmId(null)}>Cancel</button>
              <button className="remove-btn" type="button" onClick={() => { onDelete(target.id); setConfirmId(null); }} disabled={busy || blocked}>Delete session permanently</button>
            </div>
          </div>}
        </div>)}
      </div>)}
    </div>}
  </section>;
}
