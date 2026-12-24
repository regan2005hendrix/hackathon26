'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallPrep } from '../../lib/call-prep';

type Operation = 'guide' | 'summary' | 'approve';
type Edits = Partial<Pick<CallPrep, 'guide' | 'notes' | 'summary'>>;

async function readCall(response: Response): Promise<CallPrep> {
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.call) {
    throw new Error(result?.error || 'Call prep is unavailable. Please try again.');
  }
  return result.call;
}

// The parent keys this hook's component by both the session and review.
export function useCallPrep(sessionId: string, reviewId: string, flushWorkspace: () => Promise<boolean>) {
  const [call, setCall] = useState<CallPrep | null>(null);
  const [error, setError] = useState('');
  const [operation, setOperation] = useState<Operation | null>(null);
  const [dirty, setDirty] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const saved = useRef<CallPrep | null>(null);
  const latest = useRef<CallPrep | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);
  const locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const accept = useCallback((next: CallPrep) => {
    saved.current = latest.current = next;
    setCall(next);
    setDirty(false);
    setError('');
  }, []);

  useEffect(() => {
    if (!reviewId) return;
    const controller = new AbortController();
    async function load() {
      setError('');
      // An uploaded review may still be waiting for the workspace debounce.
      if (!await flushWorkspace()) throw new Error('Save this hiring session first, then retry.');
      if (controller.signal.aborted) return;
      const params = new URLSearchParams({ sessionId, reviewId });
      const response = await fetch('/api/call-prep?' + params, { cache: 'no-store', signal: controller.signal });
      const result = await readCall(response);
      if (!controller.signal.aborted) accept(result);
    }
    void load().catch(err => {
      if (!controller.signal.aborted) setError(err.message || 'Could not load call prep.');
    });
    function preventLoss(e: BeforeUnloadEvent) {
      if (latest.current !== saved.current) { e.preventDefault(); e.returnValue = ''; }
    }
    window.addEventListener('beforeunload', preventLoss);
    return () => {
      controller.abort();
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener('beforeunload', preventLoss);
    };
  }, [accept, sessionId, reviewId, flushWorkspace, attempt]);

  async function request(method: 'POST' | 'PUT', data: Record<string, unknown>) {
    return readCall(await fetch('/api/call-prep', {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, reviewId, revision: saved.current?.revision, ...data }),
    }));
  }

  function persist(value: CallPrep, approve: boolean) {
    const { guide, notes, summary } = value;
    return request('PUT', { guide, notes, summary, approve });
  }

  async function flush(): Promise<boolean> {
    if (timer.current) clearTimeout(timer.current);
    if (saving.current) return saving.current;
    if (latest.current === saved.current) return true;
    saving.current = (async () => {
      try {
        // A later keystroke must win over any earlier response.
        while (latest.current && latest.current !== saved.current) {
          const snapshot = latest.current;
          if (snapshot.guide.some(item => !item.question.trim() || !item.listenFor.trim())) {
            throw new Error('Complete each question and listening cue to save your changes.');
          }
          const result = await persist(snapshot, false);
          saved.current = result;
          if (latest.current === snapshot) accept(result);
        }
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save your changes.');
        return false;
      } finally {
        saving.current = null;
      }
    })();
    return saving.current;
  }

  function edit(changes: Edits) {
    if (!latest.current || locked.current) return;
    const next = { ...latest.current, ...changes };
    if ('summary' in changes || 'notes' in changes) next.approved = false;
    latest.current = next;
    setCall(next);
    setDirty(true);
    setError('');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  }

  async function run(action: Operation) {
    if (locked.current || !latest.current) return false;
    locked.current = true;
    setOperation(action);
    setError('');
    try {
      if (!(await flush()) || !saved.current) return false;
      if (action === 'approve') accept(await persist(saved.current, true));
      else accept(await request('POST', { action }));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
      return false;
    } finally {
      locked.current = false;
      setOperation(null);
    }
  }

  async function leave() {
    if (locked.current && !window.confirm('Call prep is still working. Leave this screen while it finishes?')) return false;
    if (await flush()) return true;
    return window.confirm('Your call changes could not be saved. Discard the unsaved edits and leave?');
  }

  function reload() {
    if (dirty && !window.confirm('Discard unsaved edits and reload this call from your account?')) return;
    latest.current = saved.current = null;
    setCall(null);
    setDirty(false);
    setAttempt(value => value + 1);
  }

  return { call, error, operation, dirty, edit, run, leave, flush, reload };
}
