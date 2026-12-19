import { useState, useEffect, useCallback, useRef } from 'react';
import { REST_PERIODS } from '../data/program.js';

const STORAGE_KEY = 'hypertrack-rest-timer';

export function restFor(slot) {
  // Revision 3 slots can set their own rest (machine isolation 90–120 s,
  // the second exercise of a superset 60–90 s after the pair).
  if (slot?.rest) return slot.rest;
  return REST_PERIODS[slot?.tier] ?? REST_PERIODS.isolation;
}

export function formatDuration(seconds) {
  const abs = Math.abs(Math.round(seconds));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function restRangeLabel(rest) {
  return `${formatDuration(rest.min)}–${formatDuration(rest.max)}`;
}

/**
 * A single rest timer shared by the whole session — you only rest between one
 * pair of sets at a time, and starting a new rest replaces the old one.
 *
 * The end time is kept in localStorage rather than a React counter, so the
 * timer stays correct if the phone locks or iOS suspends the tab: on return we
 * work out the remaining time from the clock, not from ticks we may have missed.
 */
export function useRestTimer() {
  const [timer, setTimer] = useState(null); // { exerciseId, label, startedAt, target }
  const [now, setNow] = useState(() => Date.now());
  const buzzed = useRef(false);

  // Restore a rest that was running when the app was last open.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      // Anything older than 20 minutes is stale — that rest is long over.
      if (Date.now() - saved.startedAt < 20 * 60 * 1000) {
        setTimer(saved);
        buzzed.current = true; // don't buzz for a rest that finished while away
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer]);

  const start = useCallback((exerciseId, label, target) => {
    const next = { exerciseId, label, startedAt: Date.now(), target };
    buzzed.current = false;
    setTimer(next);
    setNow(Date.now());
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage full */ }
  }, []);

  const stop = useCallback(() => {
    setTimer(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }, []);

  const elapsed = timer ? (now - timer.startedAt) / 1000 : 0;
  const remaining = timer ? timer.target - elapsed : 0;
  const done = !!timer && remaining <= 0;

  // A short buzz when the rest is up. iOS Safari ignores this, so the on-screen
  // change is the real signal — the bar turns green and reads "Rest complete".
  useEffect(() => {
    if (done && !buzzed.current) {
      buzzed.current = true;
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [done]);

  return { timer, remaining, elapsed, done, start, stop };
}
