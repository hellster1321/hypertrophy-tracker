import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { getSessionType, getActiveExercises, getPhaseName, getPhaseRIR, getPhaseRIRSummary, getSessionWarnings, isLightWeek, isDeload, getNextSessionContext, rirFloor, REENTRY, isModern, slotLabels, supersetRole, estimateMinutes, warmupMinutesFor } from '../lib/session.js';
import { axialViolation, isAxialExercise, pickerOptions, findExerciseName, findExerciseDef, slotKeys } from '../lib/catalog.js';
import ExerciseForm from './ExerciseForm.jsx';
import { getProgressionInstruction, getStall } from '../lib/progression.js';
import { getExercisePrefill, findLastPerformance, prefillSourceLabel, getRecentPerformances, summariseSets, gymName, defaultExerciseForSlot } from '../lib/prefill.js';
import { useRestTimer, restFor, restRangeLabel, formatDuration } from '../lib/rest.js';
import { useDraftAutosave, formatSavedAt } from '../lib/draft.js';
import { getDraft, deleteDraft, clearDraftsUpTo, draftId } from '../db/index.js';
import { programFor } from '../lib/programs.js';
import { MCGILL_BIG_3, backBand } from '../data/program-r3.js';
import { localDate } from '../lib/dates.js';

function makeEmptySet() {
  return { weight: '', reps: '', rir: '', prefilled: false };
}

function emptySets(count) {
  return Array.from({ length: count }, makeEmptySet);
}

// Sets the user has not touched — either untouched prefill or still blank.
// Only these get replaced when the gym or the exercise selection changes.
function isUntouched(sets) {
  return sets.every(s =>
    s.prefilled ||
    (!String(s.weight).trim() && !String(s.reps).trim() && !String(s.rir).trim())
  );
}

function prefillSets(sessions, exerciseId, gymId, setCount) {
  const pf = getExercisePrefill(sessions, exerciseId, gymId, setCount);
  return pf ? pf.sets : emptySets(setCount);
}

// Each slot starts on whatever you last did in it at this gym (so a gym
// without a seated leg curl opens on the lying curl you always use there).
function makeStates(activeExercises, sessions, gymId, custom = [], setCountFor = ex => ex.setCount) {
  return activeExercises.map(ex => {
    const id = defaultExerciseForSlot(sessions, ex, gymId, custom);
    return {
      exerciseId: id,
      substitutedFor: id !== ex.id ? ex.id : null,
      note: '',
      sets: prefillSets(sessions, id, gymId, setCountFor(ex, id))
    };
  });
}

// Rebuild editor state from a stored draft, tolerating a draft written when the
// exercise list looked slightly different (e.g. after a program tweak).
function restoreStates(activeExercises, draft) {
  const saved = draft?.exerciseStates ?? [];
  return activeExercises.map((ex, i) => {
    const match = saved.find(s => s.originalId === ex.id) ?? saved[i];
    if (!match) return { exerciseId: ex.id, substitutedFor: null, note: '', sets: emptySets(ex.setCount) };
    return {
      exerciseId: match.exerciseId ?? ex.id,
      substitutedFor: match.substitutedFor ?? null,
      note: match.note ?? '',
      sets: Array.isArray(match.sets) && match.sets.length
        ? match.sets.map(s => ({
            weight: s.weight ?? '',
            reps: s.reps ?? '',
            rir: s.rir ?? '',
            prefilled: s.prefilled ?? false
          }))
        : emptySets(ex.setCount)
    };
  });
}

// A set counts as performed only when reps were entered. Weight 0 is legitimate
// (bodyweight work) but 0 reps is not — those rows are dropped rather than
// stored as a real 0 kg × 0 rep set. An exercise with no performed sets is
// dropped entirely, which is how "I skipped this one" gets recorded.
function buildExercisesForSave(exerciseStates) {
  return exerciseStates
    .map(ex => ({
      exerciseId: ex.exerciseId,
      substitutedFor: ex.substitutedFor,
      note: ex.note?.trim() ? ex.note.trim() : null,
      sets: ex.sets
        .filter(s => (parseInt(s.reps) || 0) > 0)
        .map(s => ({
          weight: parseFloat(s.weight) || 0,
          reps: parseInt(s.reps),
          rir: String(s.rir).trim() === '' ? null : (parseInt(s.rir) || 0)
        }))
    }))
    .filter(ex => ex.sets.length > 0);
}

// "Has the user typed anything of their own?" — prefilled values don't count,
// otherwise every freshly opened session would look part-logged.
function hasOwnInput(exerciseStates, note) {
  if (note.trim()) return true;
  return exerciseStates.some(ex =>
    ex.substitutedFor ||
    ex.note?.trim() ||
    ex.sets.some(s =>
      !s.prefilled &&
      (String(s.weight).trim() || String(s.reps).trim() || String(s.rir).trim())
    )
  );
}

// Consecutive slots sharing a superset key render together in one group.
function groupSupersets(items) {
  const groups = [];
  for (const item of items) {
    const key = item.ex.superset ?? null;
    const last = groups[groups.length - 1];
    if (key && last?.key === key) last.items.push(item);
    else groups.push({ key, items: [item] });
  }
  return groups;
}

export default function LogSession({
  sessions, blockSessions, blockNumber, scheme = 'legacy36', calibrate = false, gyms, currentGymId, customExercises,
  onSave, onCancel, onChangeGym, onManageGyms, onAddCustomExercise
}) {
  const ctx = useMemo(
    () => getNextSessionContext(sessions, blockSessions, scheme, undefined, { calibrate }),
    [sessions, blockSessions, scheme, calibrate]
  );
  const nextSessionNum = ctx.sessionNumber;
  // Drafts are keyed on position in the block, re-entry sessions included.
  const ordinal = ctx.ordinal;
  const sessionType = getSessionType(ctx.rotationIndex);
  const sessionInfo = programFor(scheme)[sessionType];
  const [reentry, setReentry] = useState(!!ctx.reentry);
  // Pre-session check-in (Revision 3): back stiffness 0–10, McGill Big 3 on
  // lower days, and when the session started (first thing entered).
  const [backScore, setBackScore] = useState(null);
  const [mcgill, setMcgill] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const isR3 = scheme === 'r3';
  const isLowerDay = sessionInfo?.prep === 'mcgill';
  const band = backBand(backScore);
  const backFlag = isR3 && isLowerDay && (band === 'amber' || band === 'red');
  const phaseName = getPhaseName(nextSessionNum, scheme);
  const rirSummary = getPhaseRIRSummary(nextSessionNum, scheme, { reentry, short: true });
  const targetFor = useCallback(tier => getPhaseRIR(nextSessionNum, scheme, { tier }), [nextSessionNum, scheme]);
  const tierLabel = tier => getPhaseRIR(nextSessionNum, scheme, { reentry, tier }).label;
  const warnings = getSessionWarnings(nextSessionNum, scheme, { reentry });
  const deload = !reentry && isDeload(nextSessionNum, scheme);
  const lightOrDeload = !reentry && (isLightWeek(nextSessionNum, scheme) || deload);
  const progressionMode = reentry ? 'reentry'
    : (isModern(scheme) && deload ? 'deload'
    : (ctx.calibration ? 'calibration' : 'normal'));
  const activeExercises = useMemo(
    () => getActiveExercises(sessionType, nextSessionNum, scheme),
    [sessionType, nextSessionNum, scheme]
  );
  // Sets for a slot, given what is selected in it: re-entry is always 3, an
  // alternate can cap it (the Nordic trial is 2), and on an amber back day the
  // rehab back extension drops to 2.
  const setCountFor = useCallback((ex, exerciseId = null) => {
    let n = reentry ? Math.min(REENTRY.sets, ex.maxSets ?? REENTRY.sets) : ex.setCount;
    const pick = exerciseId && exerciseId !== ex.id ? findExerciseDef(exerciseId, customExercises) : null;
    if (pick?.maxSets) n = Math.min(n, pick.maxSets);
    if (backFlag && ex.tier === 'rehab') n = Math.min(n, 2);
    return n;
  }, [reentry, customExercises, backFlag]);

  const [gymId, setGymId] = useState(currentGymId ?? null);
  const [exerciseStates, setExerciseStates] = useState(() => activeExercises.map(ex => ({
    exerciseId: ex.id, substitutedFor: null, sets: emptySets(ex.setCount)
  })));
  const [note, setNote] = useState('');
  const [axialWarning, setAxialWarning] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [restored, setRestored] = useState(false); // showed the "recovered" banner
  const [hydrated, setHydrated] = useState(false); // finished reading IndexedDB
  const prevGym = useRef(gymId);
  const [addingFor, setAddingFor] = useState(null); // slot index awaiting a new exercise
  const [openNotes, setOpenNotes] = useState({}); // which per-exercise notes are expanded
  const [addedOptional, setAddedOptional] = useState([]); // optional exercises taken on today
  const rest = useRestTimer();

  // Load any draft for this session before autosave is allowed to start, so we
  // can never overwrite a good draft with blank or prefilled state. Only when
  // there is no draft do we prefill from history.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const draft = await getDraft(blockNumber, ordinal);
        if (cancelled) return;
        if (draft) {
          const states = restoreStates(activeExercises, draft);
          const draftGym = draft.gymId ?? currentGymId ?? null;
          setExerciseStates(states);
          setNote(draft.note ?? '');
          setGymId(draftGym);
          prevGym.current = draftGym;
          setAddedOptional(Array.isArray(draft.addedOptional) ? draft.addedOptional : []);
          if (typeof draft.reentry === 'boolean') setReentry(draft.reentry);
          if (draft.backScore != null) setBackScore(draft.backScore);
          if (draft.mcgill) setMcgill(true);
          if (draft.startedAt) setStartedAt(draft.startedAt);
          setRestored(hasOwnInput(states, draft.note ?? ''));
        } else {
          setExerciseStates(makeStates(activeExercises, sessions, currentGymId ?? null, customExercises, setCountFor));
        }
      } catch (err) {
        console.error('Could not read draft', err);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockNumber, ordinal, activeExercises]);

  // Switching gym mid-setup re-prefills anything the user has not typed over,
  // because the same exercise takes a different load on different machines.
  useEffect(() => {
    if (!hydrated) return;
    if (prevGym.current === gymId) return;
    prevGym.current = gymId;
    setExerciseStates(prev => prev.map((ex, i) => {
      if (!isUntouched(ex.sets) || ex.note?.trim()) return ex;
      const slot = activeExercises[i];
      if (!slot) return ex;
      // New gym: switch an untouched slot to what you usually do there.
      const id = defaultExerciseForSlot(sessions, slot, gymId, customExercises);
      return {
        ...ex,
        exerciseId: id,
        substitutedFor: id !== slot.id ? slot.id : null,
        sets: prefillSets(sessions, id, gymId, setCountFor(slot, id))
      };
    }));
  }, [gymId, hydrated, sessions, activeExercises, customExercises, setCountFor]);

  // Turning re-entry on or off changes the set count; re-prefill untouched cards.
  const prevReentry = useRef(reentry);
  useEffect(() => {
    if (!hydrated || prevReentry.current === reentry) return;
    prevReentry.current = reentry;
    setExerciseStates(prev => prev.map((ex, i) => {
      if (!isUntouched(ex.sets)) return ex;
      const slot = activeExercises[i];
      return slot ? { ...ex, sets: prefillSets(sessions, ex.exerciseId, gymId, setCountFor(slot, ex.exerciseId)) } : ex;
    }));
  }, [reentry, hydrated, sessions, activeExercises, gymId, setCountFor]);

  // An amber back score on a lower day takes the back extension to 2 sets
  // (and a better score puts the third back), for cards not yet typed into.
  const prevBackFlag = useRef(backFlag);
  useEffect(() => {
    if (!hydrated || prevBackFlag.current === backFlag) return;
    prevBackFlag.current = backFlag;
    setExerciseStates(prev => prev.map((ex, i) => {
      const slot = activeExercises[i];
      if (!slot || slot.tier !== 'rehab' || !isUntouched(ex.sets)) return ex;
      return { ...ex, sets: prefillSets(sessions, ex.exerciseId, gymId, setCountFor(slot, ex.exerciseId)) };
    }));
  }, [backFlag, hydrated, sessions, activeExercises, gymId, setCountFor]);

  // The session clock starts with the first thing you enter, not when the
  // screen is opened (it is often opened at home to look ahead).
  useEffect(() => {
    if (!hydrated || startedAt) return;
    if (backScore != null || mcgill || hasOwnInput(exerciseStates, note)) {
      setStartedAt(new Date().toISOString());
    }
  }, [hydrated, startedAt, backScore, mcgill, exerciseStates, note]);

  const [clockNow, setClockNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setClockNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [startedAt]);
  const elapsedMin = startedAt ? Math.max(0, Math.floor((clockNow - new Date(startedAt).getTime()) / 60000)) : null;

  const buildDraft = useCallback(() => ({
    id: draftId(blockNumber, ordinal),
    sessionNumber: ordinal,
    countedNumber: nextSessionNum,
    blockNumber,
    gymId,
    type: sessionType,
    updatedAt: new Date().toISOString(),
    note,
    reentry,
    backScore,
    mcgill,
    startedAt,
    addedOptional,
    exerciseStates: exerciseStates.map((ex, i) => ({
      ...ex,
      originalId: activeExercises[i]?.id ?? ex.exerciseId
    }))
  }), [blockNumber, ordinal, nextSessionNum, gymId, sessionType, note, reentry, backScore, mcgill, startedAt, addedOptional, exerciseStates, activeExercises]);

  const { status: draftStatus, savedAt } = useDraftAutosave(
    hydrated && !saving,
    buildDraft,
    [exerciseStates, note, gymId, addedOptional, reentry, backScore, mcgill, startedAt]
  );

  const updateSet = useCallback((exIdx, setIdx, field, value) => {
    setExerciseStates(prev => prev.map((ex, i) => {
      if (i !== exIdx) return ex;
      const sets = ex.sets.map((s, j) =>
        // Typing over a prefilled value makes it the user's own number.
        j === setIdx ? { ...s, [field]: value, prefilled: false } : s
      );
      return { ...ex, sets };
    }));
  }, []);

  const updateExerciseNote = useCallback((exIdx, value) => {
    setExerciseStates(prev => prev.map((ex, i) => (i === exIdx ? { ...ex, note: value } : ex)));
  }, []);

  const addSet = useCallback((exIdx) => {
    setExerciseStates(prev =>
      prev.map((ex, i) => i === exIdx
        ? { ...ex, sets: [...ex.sets, makeEmptySet()] }
        : ex
      )
    );
  }, []);

  const removeSet = useCallback((exIdx) => {
    setExerciseStates(prev =>
      prev.map((ex, i) => {
        if (i !== exIdx || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.slice(0, -1) };
      })
    );
  }, []);

  const handleSubstitution = useCallback((exIdx, newId) => {
    if (newId === '__new__') {
      setAddingFor(exIdx);
      return;
    }
    const currentIds = exerciseStates.map((es, i) => (i === exIdx ? newId : es.exerciseId));
    if (isR3 && newId !== activeExercises[exIdx].id && isAxialExercise(newId, customExercises)) {
      // Revision 3 has no heavy spinal loading at all this block. Say so, but
      // leave the call to you (your own exercises can be flagged generously).
      setAxialWarning(
        `${findExerciseName(newId, customExercises)} is flagged as a heavy spinal load. ` +
        `Block 5 has no heavy spinal loading while the back rehab runs; only use it if your back is green today.`
      );
    } else if (!isR3 && newId !== activeExercises[exIdx].id) {
      // Custom exercises flagged as heavy spinal load count here too.
      if (axialViolation(currentIds, exIdx, newId, customExercises)) {
        setAxialWarning(
          `${findExerciseName(newId, customExercises)} is a heavy spinal load, and putting it here would ` +
          `place two of them in the first 3 exercises. Move it later in the session instead.`
        );
        return;
      }
    }
    if (!(isR3 && isAxialExercise(newId, customExercises))) setAxialWarning(null);
    setExerciseStates(prev =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const originalId = activeExercises[i].id;
        // A different exercise means different numbers — re-prefill from the
        // new exercise's own history, unless the user has already typed.
        const sets = isUntouched(ex.sets)
          ? prefillSets(sessions, newId, gymId, setCountFor(activeExercises[i], newId))
          : ex.sets;
        return {
          ...ex,
          exerciseId: newId,
          substitutedFor: newId !== originalId ? originalId : null,
          sets
        };
      })
    );
  }, [exerciseStates, activeExercises, sessions, gymId, customExercises, setCountFor, isR3]);

  // Creating an exercise from inside a session: save it, then select it in the
  // slot that asked for it — subject to the same axial guardrail as any swap.
  const handleCreateForSlot = useCallback(async (exIdx, values) => {
    const created = await onAddCustomExercise(values);
    if (!created) return;
    setAddingFor(null);
    const currentIds = exerciseStates.map((es, i) => (i === exIdx ? created.id : es.exerciseId));
    if (!isR3 && axialViolation(currentIds, exIdx, created.id, [...customExercises, created])) {
      setAxialWarning(
        `${created.name} is saved to your exercises, but it is a heavy spinal load and cannot go ` +
        `here — that would put two of them in the first 3 exercises. Pick it in a later slot.`
      );
      return;
    }
    setAxialWarning(null);
    setExerciseStates(prev => prev.map((ex, i) => {
      if (i !== exIdx) return ex;
      const originalId = activeExercises[i].id;
      const sets = isUntouched(ex.sets)
        ? prefillSets(sessions, created.id, gymId, setCountFor(activeExercises[i], created.id))
        : ex.sets;
      return { ...ex, exerciseId: created.id, substitutedFor: originalId, sets };
    }));
  }, [onAddCustomExercise, exerciseStates, customExercises, activeExercises, sessions, gymId, setCountFor, isR3]);

  // Optional exercises are not part of the session until you choose them.
  // Dropping one clears anything typed into it, so it cannot be saved by accident.
  const toggleOptional = useCallback((exIdx, exerciseId) => {
    setAddedOptional(prev => {
      if (prev.includes(exerciseId)) {
        setExerciseStates(states => states.map((ex, i) => (
          i === exIdx ? { ...ex, note: '', sets: emptySets(ex.sets.length) } : ex
        )));
        return prev.filter(id => id !== exerciseId);
      }
      return [...prev, exerciseId];
    });
  }, []);

  const handleGymChange = useCallback((value) => {
    const next = value === '' ? null : value;
    setGymId(next);
    onChangeGym(next);
  }, [onChangeGym]);

  const handleSave = useCallback(async () => {
    const exercises = buildExercisesForSave(exerciseStates);
    if (exercises.length === 0) {
      alert('Nothing logged yet — enter reps for at least one set before saving.');
      return;
    }
    // Two things worth stopping for: work not logged, and carried-over numbers
    // never confirmed. The second would otherwise record sets as performed on
    // the strength of a prefill the user never looked at.
    const skipped = exerciseStates.length - exercises.length;
    const unconfirmed = exerciseStates.reduce(
      (n, ex) => n + ex.sets.filter(s => s.prefilled && (parseInt(s.reps) || 0) > 0).length,
      0
    );
    const points = [];
    if (skipped > 0) {
      points.push(`• ${skipped} exercise${skipped > 1 ? 's have' : ' has'} no reps entered — recorded as not done.`);
    }
    if (isR3 && backScore == null) {
      points.push('• Back stiffness not recorded — the reviews at sessions 12 and 24 run on it.');
    }
    if (unconfirmed > 0) {
      points.push(`• ${unconfirmed} set${unconfirmed > 1 ? 's' : ''} still show${unconfirmed > 1 ? '' : 's'} last time's numbers, untouched — saved as performed.`);
    }
    if (points.length && !confirm(`Before saving:\n\n${points.join('\n')}\n\nSave this session?`)) return;

    setSaving(true);
    setSaveError(null);
    const session = {
      id: crypto.randomUUID(),
      // Re-entry sessions carry the number of the counted session they precede.
      sessionNumber: nextSessionNum,
      blockNumber,
      gymId,
      type: sessionType,
      date: localDate(),
      note,
      kind: reentry ? 'reentry' : (deload && isModern(scheme) ? 'deload' : 'normal'),
      ...(reentry ? { reentry: true, reentryIndex: ctx.reentry?.index ?? 1 } : {}),
      ...(ctx.calibration ? { calibration: true } : {}),
      ...(backScore != null ? { backScore: Number(backScore) } : {}),
      ...(mcgill ? { prep: { mcgill: true } } : {}),
      ...(startedAt ? {
        startedAt,
        durationMin: Math.max(1, Math.round((Date.now() - new Date(startedAt).getTime()) / 60000))
      } : {}),
      exercises
    };
    try {
      await onSave(session);
      // Only drop the draft once the real session is committed.
      await clearDraftsUpTo(blockNumber, ordinal);
    } catch (err) {
      console.error('Save failed', err);
      setSaveError('Save failed — your entries are still stored as a draft. Try again.');
      setSaving(false);
    }
  }, [blockNumber, nextSessionNum, ordinal, gymId, sessionType, note, exerciseStates, onSave, reentry, deload, scheme, ctx, isR3, backScore, mcgill, startedAt]);

  const handleDiscardDraft = useCallback(async () => {
    if (!confirm('Discard the entries typed for this session? This cannot be undone.')) return;
    await deleteDraft(blockNumber, ordinal);
    setExerciseStates(makeStates(activeExercises, sessions, gymId, customExercises, setCountFor));
    setNote('');
    setBackScore(null);
    setMcgill(false);
    setStartedAt(null);
    setRestored(false);
  }, [blockNumber, ordinal, activeExercises, sessions, gymId, customExercises, setCountFor]);

  const draftLabel =
    draftStatus === 'error' ? 'Draft not saved — check storage'
    : draftStatus === 'pending' ? 'Saving draft…'
    : draftStatus === 'saved' ? `Draft saved ${formatSavedAt(savedAt)}`
    : 'Autosave on';

  // Optional exercises live in their own section at the end, offered rather
  // than prescribed. Indexes stay aligned with exerciseStates either way.
  const indexed = activeExercises.map((ex, exIdx) => ({ ex, exIdx }));
  const coreExercises = indexed.filter(({ ex }) => !ex.optional);
  const optionalExercises = indexed.filter(({ ex }) => ex.optional);

  const labels = slotLabels(activeExercises);
  const estimate = isR3
    ? estimateMinutes(activeExercises, {
        setCountFor: ex => (lightOrDeload ? 2 : setCountFor(ex)),
        restOf: restFor,
        warmupMinutes: warmupMinutesFor(sessionInfo)
      })
    : null;
  const holdIncrease = backFlag
    ? (band === 'red'
        ? 'your back scored above 5 today — hold every lower-body load, and stop anything that hurts.'
        : 'your back is amber today (4–5) — hold lower-body loads until it scores 3 or less.')
    : null;

  const renderExerciseCard = (ex, exIdx) => {
    const exState = exerciseStates[exIdx];
    if (!exState) return null;
    const selectedDef = findExerciseDef(exState.exerciseId, customExercises) ?? ex;
    const tier = selectedDef.tier ?? ex.tier;
    // Every exercise — slot, built-in alternate or custom — is progressed on
    // its own history, so the hint follows whatever is selected.
    const setCount = lightOrDeload ? 2 : setCountFor(ex, exState.exerciseId);
    const prog = getProgressionInstruction(sessions, exState.exerciseId, {
      gymId, gyms, custom: customExercises, setCount,
      target: targetFor(tier), mode: progressionMode,
      holdIncrease: !ex.isUpper ? holdIncrease : null
    });
    const stall = progressionMode === 'normal'
      ? getStall(sessions, exState.exerciseId, { gymId, custom: customExercises })
      : null;
    const source = findLastPerformance(sessions, exState.exerciseId, gymId, customExercises);
    const sourceLabel = prefillSourceLabel(source, gyms);
    const showSource = sourceLabel && exState.sets.some(s => s.prefilled);
    // Your own exercises appear only in the slots you've used them in (plus
    // whatever is selected), so the list isn't padded with every custom lift.
    const keys = slotKeys(ex);
    const usedHere = new Set(
      sessions.flatMap(s => (s.exercises ?? [])
        .filter(e => keys.has(e.substitutedFor))
        .map(e => e.exerciseId))
    );
    const picker = pickerOptions(
      ex, nextSessionNum,
      customExercises.filter(c => usedHere.has(c.id) || c.id === exState.exerciseId)
    );
    const picked = customExercises.find(c => c.id === exState.exerciseId);
    // Show what is actually selected, not the slot it sits in — otherwise a card
    // can read "Front Squat" while the picker says Barbell Back Squat.
    const selected = findExerciseDef(exState.exerciseId, customExercises) ?? ex;
    const isSwapped = exState.exerciseId !== ex.id;
    const recent = getRecentPerformances(sessions, exState.exerciseId, 3);
    const restPeriod = restFor(selected);
    const role = supersetRole(activeExercises, exIdx);
    const partner = role === 'first' ? exerciseStates[exIdx + 1] : null;
    const partnerName = partner ? findExerciseName(partner.exerciseId, customExercises) : null;
    const floor = rirFloor(selected);
    const belowFloor = exState.sets
      .map((st, i) => ({ i, rir: String(st.rir).trim() === '' ? null : parseInt(st.rir) }))
      .filter(x => x.rir != null && Number.isFinite(x.rir) && x.rir < floor);
    const restRunning = rest.timer?.exerciseId === exState.exerciseId;
    const noteOpen = openNotes[exIdx] || !!exState.note;

    return (
      <section key={ex.id} className="card exercise-card">
        <div className="exercise-card-header">
          <div>
            <div className="ex-card-name">
              {labels[exIdx] && <span className="slot-label">{labels[exIdx]}</span>}
              {selected.name}
            </div>
            <div className="ex-card-meta">
              {setCount} sets ·{' '}
              {selected.repLow ?? ex.repLow}–{selected.repHigh ?? ex.repHigh} reps ·{' '}
              {tierLabel(tier)}
              {isModern(scheme) && floor > 0 && !reentry && ` · no set below RIR ${floor}`}
            </div>
            {isSwapped && (
              <div className="ex-card-sub">
                {picked ? 'Your exercise, in' : 'In'} place of {ex.name}
              </div>
            )}
          </div>
          <select
            className="sub-select"
            aria-label={`Exercise for the ${ex.name} slot`}
            value={exState.exerciseId}
            onChange={e => handleSubstitution(exIdx, e.target.value)}
          >
            <option value={ex.id}>{ex.name}</option>
            {picker.alternates.length > 0 && (
              <optgroup label="Alternates">
                {picker.alternates.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </optgroup>
            )}
            {picker.custom.length > 0 && (
              <optgroup label="My exercises">
                {picker.custom.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </optgroup>
            )}
            <option value="__new__">+ New exercise…</option>
          </select>
        </div>

        {addingFor === exIdx && (
          <div className="inline-exercise-form">
            <div className="inline-form-title">New exercise for this slot</div>
            <ExerciseForm
              initial={{ name: '', repLow: '', repHigh: '', isUpper: !!ex.isUpper, isAxial: false }}
              onSubmit={values => handleCreateForSlot(exIdx, values)}
              onCancel={() => setAddingFor(null)}
              submitLabel="Add and use"
            />
          </div>
        )}

        {prog && (
          <div className={`target-box target-${prog.action}`}>
            <div className="target-headline">{prog.headline}</div>
            <div className="target-detail">{prog.detail}</div>
            {prog.progressNote && (
              <div className="target-progress">{prog.progressNote}</div>
            )}
            {stall && (
              <div className="target-stall">⚑ {stall.headline}</div>
            )}
          </div>
        )}

        {showSource && (
          <div className={`prefill-source prefill-${sourceLabel.tone}`}>
            {sourceLabel.text}
          </div>
        )}

        <div className="sets-header">
          <span>Set</span><span>Weight (kg)</span><span>Reps</span><span>RIR</span>
        </div>

        {exState.sets.map((set, setIdx) => (
          <div key={setIdx} className="set-row">
            <span className="set-num">{setIdx + 1}</span>
            <input
              className={`set-input${set.prefilled ? ' prefilled' : ''}`}
              type="number"
              inputMode="decimal"
              placeholder="0"
              value={set.weight}
              onChange={e => updateSet(exIdx, setIdx, 'weight', e.target.value)}
            />
            <input
              className={`set-input${set.prefilled ? ' prefilled' : ''}`}
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={set.reps}
              onChange={e => updateSet(exIdx, setIdx, 'reps', e.target.value)}
            />
            <input
              className={`set-input${isModern(scheme) && setIdx < exState.sets.length - 1 ? ' rir-optional' : ''}`}
              type="number"
              inputMode="numeric"
              placeholder={isModern(scheme) && setIdx < exState.sets.length - 1 ? '–' : 'RIR'}
              aria-label={`RIR for set ${setIdx + 1}`}
              value={set.rir}
              onChange={e => updateSet(exIdx, setIdx, 'rir', e.target.value)}
            />
          </div>
        ))}

        {belowFloor.length > 0 && (
          <div className="floor-warning">
            Set {belowFloor.map(x => x.i + 1).join(', ')} below RIR {floor} — stop {selected.name} sets earlier, and don’t add load next time.
          </div>
        )}

        <div className="set-controls">
          <button className="btn-ghost-sm" onClick={() => removeSet(exIdx)}>− Set</button>
          <button className="btn-ghost-sm" onClick={() => addSet(exIdx)}>+ Set</button>
          {role === 'first' ? (
            <span className="superset-next">No rest · straight to {labels[exIdx + 1]} {partnerName}</span>
          ) : (
            <button
              className={`btn-rest${restRunning ? ' running' : ''}`}
              onClick={() => rest.start(exState.exerciseId, role === 'last' ? `${labels[exIdx - 1]}/${labels[exIdx]} pair` : selected.name, restPeriod.min)}
            >
              {restRunning ? 'Restart rest' : `${role === 'last' ? 'Rest after pair' : 'Rest'} ${restRangeLabel(restPeriod)}`}
            </button>
          )}
        </div>

        {noteOpen ? (
          <div className="ex-note-wrap">
            <label className="note-label" htmlFor={`ex-note-${exIdx}`}>
              Note for {selected.name}
            </label>
            <textarea
              id={`ex-note-${exIdx}`}
              className="note-textarea"
              placeholder="Seat setting, grip, how it felt…"
              value={exState.note ?? ''}
              onChange={e => updateExerciseNote(exIdx, e.target.value)}
              rows={2}
            />
          </div>
        ) : (
          <button
            className="btn-ghost-sm add-note-btn"
            onClick={() => setOpenNotes(o => ({ ...o, [exIdx]: true }))}
          >
            + Note
          </button>
        )}

        {recent.length > 0 && (
          <div className="recent-perf">
            <div className="recent-perf-title">Last {recent.length === 1 ? 'time' : `${recent.length} times`}</div>
            {recent.map(r => (
              <div key={`${r.blockNumber}-${r.sessionNumber}`}>
                <div className="recent-perf-row">
                  <span className="recent-perf-date">{r.date}</span>
                  <span className="recent-perf-sets">{summariseSets(r.sets)}</span>
                  <span className="recent-perf-gym">
                    {gymName(gyms, r.gymId) ?? 'no gym'}
                  </span>
                </div>
                {r.note && <div className="recent-perf-note">{r.note}</div>}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  if (!hydrated) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Restoring session…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onCancel}>← Back</button>
        <div className="header-center">
          <div className="session-header-name">{sessionInfo.name}</div>
          <div className="session-header-sub">
            {reentry ? `Re-entry · before session ${nextSessionNum}` : `Session ${nextSessionNum} · ${phaseName}`} · {rirSummary}
          </div>
          {isR3 && (
            <div className="session-header-clock">
              {elapsedMin != null ? `${elapsedMin} of ~${estimate} min` : `about ${estimate} min`}
            </div>
          )}
        </div>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </header>

      <div className={`draft-status draft-${draftStatus}`}>{draftLabel}</div>

      <main className="log-main">
        {restored && (
          <div className="alert alert-info">
            <div>Recovered your unsaved entries for this session — nothing was lost.</div>
            <button className="btn-ghost-sm inline-discard" onClick={handleDiscardDraft}>
              Start fresh instead
            </button>
          </div>
        )}

        {saveError && <div className="alert alert-danger">{saveError}</div>}

        <section className="card gym-picker-card">
          <label className="note-label" htmlFor="session-gym">Training at</label>
          <div className="gym-picker-row">
            <select
              id="session-gym"
              className="gym-select"
              value={gymId ?? ''}
              onChange={e => handleGymChange(e.target.value)}
            >
              <option value="">Not recorded</option>
              {gyms.map(g => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <button className="btn-ghost-sm" onClick={onManageGyms}>Manage</button>
          </div>
        </section>

        {isModern(scheme) && (
          <label className="reentry-toggle">
            <input
              type="checkbox"
              checked={reentry}
              onChange={e => setReentry(e.target.checked)}
            />
            <span>
              Re-entry session (doesn’t count)
              {ctx.reentry && (
                <span className="reentry-why">
                  {ctx.reentry.index === 1
                    ? ` — ${ctx.gapDays} days since your last session`
                    : ' — second of two after your break'}
                </span>
              )}
            </span>
          </label>
        )}

        {warnings.map(w => (
          <div key={w.type} className={`alert alert-${w.type === 'unlock' ? 'info' : 'warn'}`}>
            {w.message}
          </div>
        ))}

        {ctx.calibration && !reentry && (
          <div className="alert alert-info">
            Calibration: first {sessionInfo.name} of the block. Carried-over lifts at your last load,
            new ones at a load you can do for 3 sets with about 3 reps in reserve.
          </div>
        )}

        {isR3 && (
          <section className="card checkin-card">
            <div className="note-label">Back stiffness right now (0–10)</div>
            <div className="back-score-buttons" role="radiogroup" aria-label="Back stiffness 0 to 10">
              {Array.from({ length: 11 }, (_, n) => (
                <button
                  key={n}
                  role="radio"
                  aria-checked={backScore === n}
                  className={`back-score-btn back-${backBand(n)}${backScore === n ? ' selected' : ''}`}
                  onClick={() => setBackScore(backScore === n ? null : n)}
                >
                  {n}
                </button>
              ))}
            </div>
            {backFlag && band === 'amber' && (
              <div className="alert alert-warn checkin-alert">
                Amber: hold progression on lower-body lifts today and do 2 sets of back extensions.
                Everything else as normal.
              </div>
            )}
            {band === 'red' && (
              <div className="alert alert-danger checkin-alert">
                Red: stop any exercise that hurts (above 5/10 or sharp pain). See a GP or physio promptly
                if pain, numbness or tingling travels into a leg, a leg feels weak, or pain wakes you at night.
              </div>
            )}

            {sessionInfo.warmup && (
              <div className="checkin-warmup">
                <span className="note-label">Warm-up</span> {sessionInfo.warmup}
              </div>
            )}
            {isLowerDay && (
              <label className="mcgill-toggle">
                <input type="checkbox" checked={mcgill} onChange={e => setMcgill(e.target.checked)} />
                <span>
                  McGill Big 3 done
                  <span className="mcgill-dose">
                    {MCGILL_BIG_3.map(x => `${x.name} ${x.dose}`).join(' · ')}
                  </span>
                </span>
              </label>
            )}
          </section>
        )}

        {axialWarning && (
          <div className={`alert ${isR3 ? 'alert-warn' : 'alert-danger'}`}>{axialWarning}</div>
        )}

        {groupSupersets(coreExercises).map(group => (
          group.key ? (
            <div key={`ss-${group.items[0].exIdx}`} className="superset-group">
              <div className="superset-label">
                Superset {group.items.map(({ exIdx }) => labels[exIdx]).join(' + ')} · alternate sets, rest after the pair
              </div>
              {group.items.map(({ ex, exIdx }) => renderExerciseCard(ex, exIdx))}
            </div>
          ) : group.items.map(({ ex, exIdx }) => renderExerciseCard(ex, exIdx))
        ))}

        {optionalExercises.length > 0 && (
          <section className="optional-block">
            <div className="optional-heading">Optional — only if you have it in you</div>
            {optionalExercises.map(({ ex, exIdx }) => (
              addedOptional.includes(ex.id) ? (
                <div key={ex.id} className="optional-added">
                  {renderExerciseCard(ex, exIdx)}
                  <button
                    className="btn-ghost-sm danger optional-drop"
                    onClick={() => toggleOptional(exIdx, ex.id)}
                  >
                    Drop {ex.name} from today
                  </button>
                </div>
              ) : (
                <button
                  key={ex.id}
                  className="optional-offer"
                  onClick={() => toggleOptional(exIdx, ex.id)}
                >
                  <span className="optional-offer-plus">+</span>
                  <span>
                    <span className="optional-offer-name">Add {ex.name}</span>
                    <span className="optional-offer-meta">
                      {setCountFor(ex)} sets · {ex.repLow}–{ex.repHigh} reps
                    </span>
                  </span>
                </button>
              )
            ))}
          </section>
        )}

        <section className="card">
          <label className="note-label" htmlFor="session-note">Session note</label>
          <textarea
            id="session-note"
            className="note-textarea"
            placeholder="Energy, niggles, form cues…"
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
          />
        </section>

        {rest.timer && (
          <div className={`rest-bar${rest.done ? ' done' : ''}`} role="status" aria-live="polite">
            <div className="rest-bar-left">
              <div className="rest-bar-label">{rest.done ? 'Rest complete' : 'Resting'}</div>
              <div className="rest-bar-ex">{rest.timer.label}</div>
            </div>
            <div className="rest-bar-clock">
              {rest.done ? `+${formatDuration(-rest.remaining)}` : formatDuration(rest.remaining)}
            </div>
            <button className="btn-ghost-sm" onClick={rest.stop}>Done</button>
          </div>
        )}

        <div className="save-row">
          <button className="btn-primary btn-large" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Session'}
          </button>
          <p className="save-hint">
            Greyed numbers are carried over from last time — type over them as you go.
            Everything is stored on this phone automatically.
          </p>
        </div>
      </main>
    </div>
  );
}
