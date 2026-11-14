import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { getSessionType, getActiveExercises, getPhaseName, getPhaseRIR, getSessionWarnings, isLightWeek, isDeload, getNextSessionContext, rirFloor, REENTRY } from '../lib/session.js';
import { axialViolation, pickerOptions, findExerciseName, findExerciseDef } from '../lib/catalog.js';
import ExerciseForm from './ExerciseForm.jsx';
import { getProgressionInstruction, getStall } from '../lib/progression.js';
import { getExercisePrefill, findLastPerformance, prefillSourceLabel, getRecentPerformances, summariseSets, gymName, defaultExerciseForSlot } from '../lib/prefill.js';
import { useRestTimer, restFor, restRangeLabel, formatDuration } from '../lib/rest.js';
import { useDraftAutosave, formatSavedAt } from '../lib/draft.js';
import { getDraft, deleteDraft, clearDraftsUpTo, draftId } from '../db/index.js';
import { PROGRAM } from '../data/program.js';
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
      sets: prefillSets(sessions, id, gymId, setCountFor(ex))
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

export default function LogSession({
  sessions, blockSessions, blockNumber, scheme = 'legacy36', gyms, currentGymId, customExercises,
  onSave, onCancel, onChangeGym, onManageGyms, onAddCustomExercise
}) {
  const ctx = useMemo(
    () => getNextSessionContext(sessions, blockSessions, scheme),
    [sessions, blockSessions, scheme]
  );
  const nextSessionNum = ctx.sessionNumber;
  // Drafts are keyed on position in the block, re-entry sessions included.
  const ordinal = ctx.ordinal;
  const sessionType = getSessionType(ctx.rotationIndex);
  const sessionInfo = PROGRAM[sessionType];
  const [reentry, setReentry] = useState(!!ctx.reentry);
  const phaseName = getPhaseName(nextSessionNum, scheme);
  const rir = getPhaseRIR(nextSessionNum, scheme, { reentry });
  const phaseTarget = getPhaseRIR(nextSessionNum, scheme);
  const warnings = getSessionWarnings(nextSessionNum, scheme, { reentry });
  const deload = !reentry && isDeload(nextSessionNum, scheme);
  const lightOrDeload = !reentry && (isLightWeek(nextSessionNum, scheme) || deload);
  const progressionMode = reentry ? 'reentry' : (scheme === 'b24' && deload ? 'deload' : 'normal');
  const activeExercises = useMemo(
    () => getActiveExercises(sessionType, nextSessionNum, scheme),
    [sessionType, nextSessionNum, scheme]
  );
  const setCountFor = useCallback(
    ex => (reentry ? Math.min(REENTRY.sets, ex.maxSets ?? REENTRY.sets) : ex.setCount),
    [reentry]
  );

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
        sets: prefillSets(sessions, id, gymId, setCountFor(slot))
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
      return slot ? { ...ex, sets: prefillSets(sessions, ex.exerciseId, gymId, setCountFor(slot)) } : ex;
    }));
  }, [reentry, hydrated, sessions, activeExercises, gymId, setCountFor]);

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
    addedOptional,
    exerciseStates: exerciseStates.map((ex, i) => ({
      ...ex,
      originalId: activeExercises[i]?.id ?? ex.exerciseId
    }))
  }), [blockNumber, ordinal, nextSessionNum, gymId, sessionType, note, reentry, addedOptional, exerciseStates, activeExercises]);

  const { status: draftStatus, savedAt } = useDraftAutosave(
    hydrated && !saving,
    buildDraft,
    [exerciseStates, note, gymId, addedOptional, reentry]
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
    if (newId !== activeExercises[exIdx].id) {
      // Custom exercises flagged as heavy spinal load count here too.
      if (axialViolation(currentIds, exIdx, newId, customExercises)) {
        setAxialWarning(
          `${findExerciseName(newId, customExercises)} is a heavy spinal load, and putting it here would ` +
          `place two of them in the first 3 exercises. Move it later in the session instead.`
        );
        return;
      }
    }
    setAxialWarning(null);
    setExerciseStates(prev =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const originalId = activeExercises[i].id;
        // A different exercise means different numbers — re-prefill from the
        // new exercise's own history, unless the user has already typed.
        const sets = isUntouched(ex.sets)
          ? prefillSets(sessions, newId, gymId, setCountFor(activeExercises[i]))
          : ex.sets;
        return {
          ...ex,
          exerciseId: newId,
          substitutedFor: newId !== originalId ? originalId : null,
          sets
        };
      })
    );
  }, [exerciseStates, activeExercises, sessions, gymId, customExercises, setCountFor]);

  // Creating an exercise from inside a session: save it, then select it in the
  // slot that asked for it — subject to the same axial guardrail as any swap.
  const handleCreateForSlot = useCallback(async (exIdx, values) => {
    const created = await onAddCustomExercise(values);
    if (!created) return;
    setAddingFor(null);
    const currentIds = exerciseStates.map((es, i) => (i === exIdx ? created.id : es.exerciseId));
    if (axialViolation(currentIds, exIdx, created.id, [...customExercises, created])) {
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
        ? prefillSets(sessions, created.id, gymId, setCountFor(activeExercises[i]))
        : ex.sets;
      return { ...ex, exerciseId: created.id, substitutedFor: originalId, sets };
    }));
  }, [onAddCustomExercise, exerciseStates, customExercises, activeExercises, sessions, gymId, setCountFor]);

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
      kind: reentry ? 'reentry' : (deload && scheme === 'b24' ? 'deload' : 'normal'),
      ...(reentry ? { reentry: true, reentryIndex: ctx.reentry?.index ?? 1 } : {}),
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
  }, [blockNumber, nextSessionNum, ordinal, gymId, sessionType, note, exerciseStates, onSave, reentry, deload, scheme, ctx]);

  const handleDiscardDraft = useCallback(async () => {
    if (!confirm('Discard the entries typed for this session? This cannot be undone.')) return;
    await deleteDraft(blockNumber, ordinal);
    setExerciseStates(makeStates(activeExercises, sessions, gymId, customExercises, setCountFor));
    setNote('');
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

  const renderExerciseCard = (ex, exIdx) => {
    const exState = exerciseStates[exIdx];
    if (!exState) return null;
    // Every exercise — slot, built-in alternate or custom — is progressed on
    // its own history, so the hint follows whatever is selected.
    const setCount = lightOrDeload ? 2 : setCountFor(ex);
    const prog = getProgressionInstruction(sessions, exState.exerciseId, {
      gymId, gyms, custom: customExercises, setCount,
      target: phaseTarget, mode: progressionMode
    });
    const stall = progressionMode === 'normal'
      ? getStall(sessions, exState.exerciseId, { gymId, custom: customExercises })
      : null;
    const source = findLastPerformance(sessions, exState.exerciseId, gymId, customExercises);
    const sourceLabel = prefillSourceLabel(source, gyms);
    const showSource = sourceLabel && exState.sets.some(s => s.prefilled);
    // Your own exercises appear only in the slots you've used them in (plus
    // whatever is selected), so the list isn't padded with every custom lift.
    const usedHere = new Set(
      sessions.flatMap(s => (s.exercises ?? [])
        .filter(e => e.substitutedFor === ex.id)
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
            <div className="ex-card-name">{selected.name}</div>
            <div className="ex-card-meta">
              {setCount} sets ·{' '}
              {selected.repLow ?? ex.repLow}–{selected.repHigh ?? ex.repHigh} reps ·{' '}
              {rir.label}
              {scheme === 'b24' && floor > 0 && !reentry && ` · no set below RIR ${floor}`}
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
              className={`set-input${scheme === 'b24' && setIdx < exState.sets.length - 1 ? ' rir-optional' : ''}`}
              type="number"
              inputMode="numeric"
              placeholder={scheme === 'b24' && setIdx < exState.sets.length - 1 ? '–' : 'RIR'}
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
          <button
            className={`btn-rest${restRunning ? ' running' : ''}`}
            onClick={() => rest.start(exState.exerciseId, selected.name, restPeriod.min)}
          >
            {restRunning ? 'Restart rest' : `Rest ${restRangeLabel(restPeriod)}`}
          </button>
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
            {reentry ? `Re-entry · before session ${nextSessionNum}` : `Session ${nextSessionNum} · ${phaseName}`} · {rir.label}
          </div>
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

        {scheme === 'b24' && (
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

        {axialWarning && (
          <div className="alert alert-danger">{axialWarning}</div>
        )}

        {coreExercises.map(({ ex, exIdx }) => renderExerciseCard(ex, exIdx))}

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
