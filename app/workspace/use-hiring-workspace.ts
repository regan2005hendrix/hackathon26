'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { HiringWorkspace } from '../../lib/hiring-sessions';

const endpoint = '/api/workspace?version=2';
export function useHiringWorkspace(accountId: string | null) {
  const [state, setState] = useState<HiringWorkspace | null>(null);
  const [status, setStatus] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const latest = useRef<HiringWorkspace | null>(null);
  const revision = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const conflicted = useRef(false);
  const dirty = useRef(false);
  const saved = useRef<HiringWorkspace | null>(null);
  const generation = useRef(0);

  useEffect(() => {
    if (!accountId) return;
    const token = ++generation.current;
    const ctrl = new AbortController();
    setStatus('Loading hiring sessions…');
    fetch(endpoint, { signal: ctrl.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Load failed');
        const { state: incoming } = await response.json() as {state: HiringWorkspace};
        if (!incoming || !Array.isArray(incoming.sessions) || !Number.isSafeInteger(incoming.revision)) throw new Error('Invalid workspace');
        if (generation.current !== token) return;
        revision.current = incoming.revision;
        saved.current = latest.current = incoming;
        dirty.current = conflicted.current = false;
        setState(incoming); setFailed(false); setBlocked(false); setStatus('Saved to your account');
      })
      .catch(() => { if (!ctrl.signal.aborted && generation.current === token) { setFailed(true); setStatus('Could not load hiring sessions.'); } });
    return () => { ++generation.current; ctrl.abort(); if (timer.current) clearTimeout(timer.current); };
  }, [accountId, loadAttempt]);

  const flush = useCallback((): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const token = generation.current;
    queue.current = queue.current.catch(() => false).then(async () => {
      const snapshot = latest.current;
      if (generation.current !== token || conflicted.current || !snapshot) return false;
      if (snapshot === saved.current) return true;
      setStatus('Saving…'); setFailed(false);
      try {
        const response = await fetch(endpoint, {
          method: 'PUT', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ state: { ...snapshot, revision: revision.current } }),
        });
        const result = await response.json().catch(() => null);
        if (generation.current !== token) return false;
        if (response.status === 409) {
          conflicted.current = true;
          setBlocked(true); setStatus('Another tab or device saved newer changes. Reload before making more edits. Unsaved edits in this tab won’t overwrite the newer version.');
          return false;
        }
        if (!response.ok || !Number.isSafeInteger(result?.revision)) {
          setFailed(true); setStatus(result?.error || 'Could not save your changes.'); return false;
        }
        revision.current = result.revision;
        saved.current = snapshot;
        dirty.current = latest.current !== snapshot;
        if (!dirty.current) setStatus('Saved to your account');
        return true;
      } catch {
        if (generation.current === token) { setFailed(true); setStatus('Could not save your changes.'); }
        return false;
      }
    });
    return queue.current;
  }, []);

  function update(change: (previous: HiringWorkspace) => HiringWorkspace) {
    if (!latest.current || conflicted.current) return false;
    const next = change(latest.current);
    if (next === latest.current) return false;
    latest.current = next; dirty.current = true; setState(next); setStatus('Saving…'); setFailed(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 550);
    return true;
  }

  useEffect(() => {
    const preventLoss = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      event.preventDefault(); event.returnValue = '';
    };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, []);

  return { state, status, blocked, failed, update, flush, retryLoad: () => setLoadAttempt(x => x + 1) };
}
