'use client';

import { type Ref, useImperativeHandle, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Clipboard, FileText, Headphones, MessagesSquare, Pencil, PhoneCall, RefreshCw, Sparkles } from 'lucide-react';
import type { Review } from '../../lib/screening';
import type { HiringSession } from '../../lib/hiring-sessions';
import type { CallQuestion } from '../../lib/call-prep';
import { useCallPrep } from './use-call-prep';
import './call-prep.css';

export type CallHandle = { leave: () => Promise<boolean> };
type Props = {
  ref: Ref<CallHandle>;
  session: HiringSession;
  review?: Review;
  ranked: Review[];
  scope: string | null;
  blocked: boolean;
  flushWorkspace: () => Promise<boolean>;
  onChoose: (id: string) => void;
  onScreen: () => void;
};

function Question({ item, index, review, editing, disabled, onChange }: {
  item: CallQuestion; index: number; review: Review; editing: boolean;
  disabled: boolean; onChange: (value: CallQuestion) => void;
}) {
  const evidence = review.evidence[item.evidenceIndex];
  const found = evidence?.score > 0 && !!evidence.excerpt;
  return <li className="call-question">
    <span className="call-number">{index + 1}</span>
    <div>
      {editing ? <>
        <label>Question {index + 1}
          <textarea maxLength={600} rows={3} value={item.question} disabled={disabled} required
            onChange={e => onChange({ ...item, question: e.target.value })}/>
        </label>
        <label>Listen for
          <textarea maxLength={600} rows={3} value={item.listenFor} disabled={disabled} required
            onChange={e => onChange({ ...item, listenFor: e.target.value })}/>
        </label>
      </> : <>
        <h3>{item.question}</h3>
        <div className="call-cue"><Headphones size={15} aria-hidden="true"/>
          <p><strong>Listen for</strong> {item.listenFor}</p>
        </div>
      </>}
      {evidence && <details>
        <summary>{found ? 'Resume excerpt' : 'To clarify'} · {evidence.criterion}</summary>
        <p>{found ? '“' + evidence.excerpt + '”' : 'The resume review did not verify this criterion. Ask the candidate for an example.'}</p>
      </details>}
    </div>
  </li>;
}

export function CallPrep({ ref, session, review, ranked, scope, blocked, flushWorkspace, onChoose, onScreen }: Props) {
  const { call, dirty, error, operation, edit, run, leave, reload, flush } =
    useCallPrep(session.id, review?.id ?? '', flushWorkspace);
  useImperativeHandle(ref, () => ({ leave }));
  const [editing, setEditing] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const disabled = blocked || !!operation;
  const hasGuide = !!call?.guide.length;
  const validGuide = call?.guide.every(q => q.question.trim() && q.listenFor.trim());
  const hasSummary = !!call?.summary.trim();
  const previousRole = !!review && (!review.roleScope || (!!scope && scope !== review.roleScope));

  async function generate(action: 'guide' | 'summary') {
    const replace = action === 'guide' ? hasGuide : hasSummary;
    if (replace && !window.confirm('Replace the current ' + (action === 'guide' ? 'guide' : 'summary') + ' and your edits with a new draft?')) return;
    setCopyStatus('');
    if (await run(action)) {
      const section = action === 'guide' ? 'call-Guide' : 'call-Summary';
      requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ block: 'nearest' }));
    }
  }

  async function copySummary() {
    if (!call?.approved) return;
    try { await navigator.clipboard.writeText(call.summary); setCopyStatus('Copied'); }
    catch { setCopyStatus('Select the summary and copy it manually.'); }
  }

  return <div className="page-content call-prep">
    <div className="page-title">
      <div>
        <div className="eyebrow">CALL PREP</div>
        <h1>Plan the <em>conversation.</em></h1>
        <p>Prepare questions, capture answers and review your summary.</p>
      </div>
      {review && <label className="call-picker">
        <span className="field-label">CANDIDATE</span>
        <select disabled={!!operation} value={review.id} onChange={e => onChoose(e.target.value)}>
          {['shortlisted','review'].map(group => {
            const people = ranked.filter(r => r.status === group);
            return !!people.length && <optgroup key={group} label={group === 'shortlisted' ? 'Shortlisted' : 'Other candidates'}>
              {people.map(r => <option key={r.id} value={r.id}>{r.name} · {r.fileName}</option>)}
            </optgroup>;
          })}
        </select>
      </label>}
    </div>

    {!review ? <section className="panel call-empty">
      <PhoneCall size={30} aria-hidden="true"/>
      <h2>Start with a candidate</h2>
      <p>Screen a resume in this hiring session to create a call guide.</p>
      <button className="primary-btn" onClick={onScreen}>Go to screening <ArrowRight size={16}/></button>
    </section> : <>
      {error && <div className="call-alert" role="alert">
        <span>{error}</span>
        {dirty && <button className="outline-btn" onClick={() => void flush()}>Retry save</button>}
        <button className="outline-btn" onClick={reload}>{call ? 'Reload call' : 'Retry loading'}</button>
      </div>}
      {!call && !error && <p role="status">Loading call prep…</p>}
      {call && <>
        <div className="call-context">
          <details>
            <summary><FileText size={15} aria-hidden="true"/> View job description</summary>
            <p>{session.jd || 'No job description yet.'}</p>
          </details>
          <span role="status">{!dirty && <Check size={15}/>}{dirty ? (error ? 'Unsaved call changes' : 'Saving call…') : call.revision ? 'Call saved' : 'Notes save automatically'}</span>
        </div>
        {hasGuide && call.jd !== session.jd ? <p className="call-alert">This guide uses an earlier job description. Regenerate it to use the current one.</p>
          : previousRole && <p className="call-alert">This review may use earlier criteria. Check the excerpts against the current job description.</p>}
        {hasGuide && <div className="call-jump">
          {['Guide','Notes','Summary'].map(title => <button key={title} onClick={() => document.getElementById('call-' + title)?.scrollIntoView()}>{title}</button>)}
        </div>}
        <div className="call-grid">
          <section className="panel" id="call-Guide">
            <div className="call-heading">
              <h2><MessagesSquare size={20}/> Call guide</h2>
              {hasGuide && <button className="outline-btn" disabled={disabled || (editing && !validGuide)} onClick={() => setEditing(!editing)}>
                {editing ? <Check size={15}/> : <Pencil size={15}/>}{editing ? 'Done' : 'Edit guide'}
              </button>}
            </div>
            <p className="call-help">Questions use the job description and saved excerpts, which cover only part of the resume.</p>
            {hasGuide ? <ol className="call-questions">
              {call.guide.map((item, i) => <Question key={i} item={item} index={i} review={review} editing={editing} disabled={disabled}
                onChange={value => edit({ guide: call.guide.map((q,j) => j === i ? value : q) })}/>)}
            </ol> : <div className="call-source">
              <strong>From the resume review</strong>
              <p>{review.summary}</p>
              {review.evidence.map((e,i) => <details key={i}>
                <summary>{e.criterion} · {e.score && e.excerpt ? 'Found' : 'To clarify'}</summary>
                <p>{e.score && e.excerpt ? e.excerpt : 'No verified excerpt for this criterion.'}</p>
              </details>)}
            </div>}
            {!session.jd.trim() || !review.evidence.length ? <>
              <p className="call-help">{!session.jd.trim() ? 'Add a job description to create a guide.' : 'Review the resume against at least one criterion first.'}</p>
              <button className="outline-btn" onClick={onScreen}>Go to screening <ArrowRight size={16}/></button>
            </> : !editing && <button className={hasGuide ? 'outline-btn' : 'primary-btn'} disabled={disabled} onClick={() => generate('guide')}>
              {hasGuide ? <RefreshCw size={15}/> : <Sparkles size={16}/>}
              {operation === 'guide' ? 'Preparing questions…' : hasGuide ? 'Regenerate guide' : 'Generate call guide'}
            </button>}
          </section>
          <div className="call-record">
            <section className="panel" id="call-Notes">
              <div className="call-heading"><h2><Pencil size={18}/> Call notes</h2></div>
              <p className="call-help">Write down what the candidate said. Leave out personal or sensitive details.</p>
              <textarea aria-label="Call notes" rows={7} value={call.notes} disabled={disabled} maxLength={12000}
                placeholder="What did they do? What did they learn? What needs a follow-up?"
                onChange={e => { setCopyStatus(''); edit({ notes: e.target.value }); }}/>
              <div className="call-actions">
                <button className={hasSummary ? 'outline-btn' : 'primary-btn'} disabled={disabled || !validGuide || !call.notes.trim()} onClick={() => generate('summary')}>
                  <Sparkles size={16}/>{operation === 'summary' ? 'Drafting…' : hasSummary ? 'Redraft summary' : 'Draft summary'}
                </button>
                <small>{call.notes.length.toLocaleString('en-US')} / 12,000</small>
              </div>
            </section>
            <section className="panel" id="call-Summary">
              <div className="call-heading">
                <h2><FileText size={19}/> Call summary</h2>
                {hasSummary && <span className={call.approved ? 'call-badge approved' : 'call-badge'}>{call.approved ? 'Approved' : 'Draft'}</span>}
              </div>
              <p className="call-help">{call.approved ? 'Editing the notes or summary will reopen this draft.' : 'AI uses only your notes. Check the wording against them before approving.'}</p>
              <textarea aria-label="Call summary" value={call.summary} rows={hasSummary ? 6 : 3} disabled={disabled} maxLength={4000}
                placeholder="Draft from notes or write a summary here."
                onChange={e => { setCopyStatus(''); edit({ summary: e.target.value }); }}/>
              <div className="call-actions">
                {call.approved ? <button className="outline-btn" disabled={dirty || disabled} onClick={copySummary}>
                  <Clipboard size={15}/> Copy summary
                </button> : <button className="primary-btn" disabled={disabled || !validGuide || !hasSummary || !call.notes.trim()} onClick={() => void run('approve')}>
                  <CheckCircle2 size={16}/>{operation === 'approve' ? 'Saving…' : 'Approve & save'}
                </button>}
                <span role="status">{copyStatus}</span>
              </div>
            </section>
          </div>
        </div>
      </>}
    </>}
  </div>;
}
