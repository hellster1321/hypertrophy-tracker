import { useEffect, useRef, useState } from 'react';
import { saveDraft } from '../db/index.js';

const DEBOUNCE_MS = 500;

/**
 * Writes `buildDraft()` to IndexedDB whenever `deps` change, debounced so we do
 * one write per short burst of typing rather than one per keystroke.
 *
 * Also flushes immediately when the tab is backgrounded or hidden — that is the
 * exact moment iOS is allowed to kill the page, so we must not still be sitting
 * inside the debounce window.
 *
 * Returns { status, savedAt } for a small on-screen indicator.
 */
export function useDraftAutosave(enabled, buildDraft, deps) {
  const [status, setStatus] = useState('idle'); // idle | pending | saved | error
  const [savedAt, setSavedAt] = useState(null);
  const buildRef = useRef(buildDraft);
  buildRef.current = buildDraft;

  const flush = useRef(async () => {});
  flush.current = async () => {
    if (!enabled) return;
    try {
      await saveDraft(buildRef.current());
      setStatus('saved');
      setSavedAt(new Date());
    } catch (err) {
      console.error('Draft autosave failed', err);
      setStatus('error');
    }
  };

  // Debounced write on every change.
  useEffect(() => {
    if (!enabled) return;
    setStatus('pending');
    const t = setTimeout(() => { flush.current(); }, DEBOUNCE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  // Immediate write when the page is about to be hidden, frozen or torn down.
  useEffect(() => {
    if (!enabled) return;
    const onHide = () => { flush.current(); };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush.current(); };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('freeze', onHide);
    window.addEventListener('blur', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('freeze', onHide);
      window.removeEventListener('blur', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  return { status, savedAt };
}

export function formatSavedAt(date) {
  if (!date) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
