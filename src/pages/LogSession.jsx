import { useState, useCallback } from 'react';
import { getSessionType, getActiveExercises, getPhaseName, getPhaseRIR, getSessionWarnings, isLightWeek, isDeload, checkAxialViolation } from '../lib/session.js';
import { getProgressionInstruction } from '../lib/progression.js';
import { PROGRAM } from '../data/program.js';

function makeEmptySet() {
  return { weight: '', reps: '', rir: '' };
}

function makeExerciseState(ex) {
  return {
    exerciseId: ex.id,
    substitutedFor: null,
    sets: Array.from({ length: ex.setCount }, makeEmptySet)
  };
}

export default function LogSession({ sessions, onSave, onCancel }) {
  const nextSessionNum = sessions.length + 1;
  const sessionType = getSessionType(nextSessionNum);
  const sessionInfo = PROGRAM[sessionType];
  const phaseName = getPhaseName(nextSessionNum);
  const rir = getPhaseRIR(nextSessionNum);
  const warnings = getSessionWarnings(nextSessionNum);
  const lightOrDeload = isLightWeek(nextSessionNum) || isDeload(nextSessionNum);
  const activeExercises = getActiveExercises(sessionType, nextSessionNum);

  const [exerciseStates, setExerciseStates] = useState(() =>
    activeExercises.map(makeExerciseState)
  );
  const [note, setNote] = useState('');
  const [axialWarning, setAxialWarning] = useState(null);
  const [saving, setSaving] = useState(false);

  const updateSet = useCallback((exIdx, setIdx, field, value) => {
    setExerciseStates(prev => {
      const next = prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const sets = ex.sets.map((s, j) =>
          j === setIdx ? { ...s, [field]: value } : s
        );
        return { ...ex, sets };
      });
      return next;
    });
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
    const currentExerciseIds = exerciseStates.map((es, i) =>
      i === exIdx ? { id: newId } : { id: es.exerciseId }
    );
    if (newId !== activeExercises[exIdx].id) {
      const wouldViolate = checkAxialViolation(currentExerciseIds, exIdx, newId);
      if (wouldViolate) {
        setAxialWarning(`Substituting ${newId} here would place two heavy axial movements in the first 3 exercises — this breaks the lower-back sequencing rule.`);
        return;
      }
    }
    setAxialWarning(null);
    setExerciseStates(prev =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const originalId = activeExercises[i].id;
        return {
          ...ex,
          exerciseId: newId,
          substitutedFor: newId !== originalId ? originalId : null
        };
      })
    );
  }, [exerciseStates, activeExercises]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    const session = {
      id: crypto.randomUUID(),
      sessionNumber: nextSessionNum,
      type: sessionType,
      date: new Date().toISOString().slice(0, 10),
      note,
      exercises: exerciseStates.map(ex => ({
        ...ex,
        sets: ex.sets.map(s => ({
          weight: parseFloat(s.weight) || 0,
          reps: parseInt(s.reps) || 0,
          rir: parseInt(s.rir) || 0
        }))
      }))
    };
    await onSave(session);
    setSaving(false);
  }, [nextSessionNum, sessionType, note, exerciseStates, onSave]);

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onCancel}>← Back</button>
        <div className="header-center">
          <div className="session-header-name">{sessionInfo.name}</div>
          <div className="session-header-sub">Session {nextSessionNum} · {phaseName} · {rir.label}</div>
        </div>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </header>

      <main className="log-main">
        {warnings.map(w => (
          <div key={w.type} className={`alert alert-${w.type === 'unlock' ? 'info' : 'warn'}`}>
            {w.message}
          </div>
        ))}

        {axialWarning && (
          <div className="alert alert-danger">{axialWarning}</div>
        )}

        {activeExercises.map((ex, exIdx) => {
          const exState = exerciseStates[exIdx];
          const prog = getProgressionInstruction(sessions, ex.id);
          const availableAlts = ex.alternates.filter(a =>
            !a.unlocksAtSession || nextSessionNum >= a.unlocksAtSession
          );

          return (
            <section key={ex.id} className="card exercise-card">
              <div className="exercise-card-header">
                <div>
                  <div className="ex-card-name">{ex.name}</div>
                  <div className="ex-card-meta">
                    {lightOrDeload ? 2 : ex.setCount} sets · {ex.repLow}–{ex.repHigh} reps · {rir.label}
                  </div>
                </div>
                {availableAlts.length > 0 && (
                  <select
                    className="sub-select"
                    value={exState.exerciseId}
                    onChange={e => handleSubstitution(exIdx, e.target.value)}
                  >
                    <option value={ex.id}>{ex.name}</option>
                    {availableAlts.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {prog && (
                <div className={`progression-hint hint-${prog.action}`}>
                  {prog.instruction}
                </div>
              )}

              <div className="sets-header">
                <span>Set</span><span>Weight (kg)</span><span>Reps</span><span>RIR</span>
              </div>

              {exState.sets.map((set, setIdx) => (
                <div key={setIdx} className="set-row">
                  <span className="set-num">{setIdx + 1}</span>
                  <input
                    className="set-input"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    value={set.weight}
                    onChange={e => updateSet(exIdx, setIdx, 'weight', e.target.value)}
                  />
                  <input
                    className="set-input"
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={set.reps}
                    onChange={e => updateSet(exIdx, setIdx, 'reps', e.target.value)}
                  />
                  <input
                    className="set-input"
                    type="number"
                    inputMode="numeric"
                    placeholder="3"
                    value={set.rir}
                    onChange={e => updateSet(exIdx, setIdx, 'rir', e.target.value)}
                  />
                </div>
              ))}

              <div className="set-controls">
                <button className="btn-ghost-sm" onClick={() => removeSet(exIdx)}>− Set</button>
                <button className="btn-ghost-sm" onClick={() => addSet(exIdx)}>+ Set</button>
              </div>
            </section>
          );
        })}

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

        <div className="save-row">
          <button className="btn-primary btn-large" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Session'}
          </button>
        </div>
      </main>
    </div>
  );
}
