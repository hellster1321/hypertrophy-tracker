import { useState, useRef } from 'react';
import { getSessionType, getPhaseName, getPhaseNumber, getPhaseRIR, getActiveExercises, getSessionWarnings, isLightWeek, isDeload } from '../lib/session.js';
import { getProgressionInstruction } from '../lib/progression.js';
import { blockLabel, sortNewestFirst } from '../lib/blocks.js';
import { PROGRAM } from '../data/program.js';

// A draft only counts as "in progress" once something has actually been typed.
function draftHasContent(draft) {
  if (!draft) return false;
  if (draft.note?.trim()) return true;
  return (draft.exerciseStates ?? []).some(ex =>
    ex.substitutedFor ||
    (ex.sets ?? []).some(s =>
      String(s.weight ?? '').trim() || String(s.reps ?? '').trim() || String(s.rir ?? '').trim()
    )
  );
}

export default function Dashboard({
  sessions, blockSessions, blocks, currentBlock, gyms, currentGym, customExercises, activeDraft,
  onChangeGym, onManageGyms, onManageExercises, onStartSession, onViewHistory, onExport, onImport, onStartNewBlock
}) {
  const [expandedSession, setExpandedSession] = useState(null);
  const importRef = useRef(null);

  const completedCount = blockSessions.length;
  const nextSessionNum = completedCount + 1;
  const blockComplete = completedCount >= 36;

  const sessionType = getSessionType(nextSessionNum);
  const sessionInfo = PROGRAM[sessionType];
  const phaseName = getPhaseName(nextSessionNum);
  const phaseNum = getPhaseNumber(nextSessionNum);
  const rir = getPhaseRIR(nextSessionNum);
  const warnings = getSessionWarnings(nextSessionNum);
  const activeExercises = getActiveExercises(sessionType, nextSessionNum);
  const lightOrDeload = isLightWeek(nextSessionNum) || isDeload(nextSessionNum);

  const phaseProgress = Math.min(100, ((completedCount) / 36) * 100);
  const hasDraft = draftHasContent(activeDraft);
  const thisBlock = blocks.find(b => b.number === currentBlock);
  const archivedCount = sessions.length - blockSessions.length;

  // Recent list stays within the current block; History is where past blocks live.
  const recent = sortNewestFirst(blockSessions).slice(0, 3);

  function handleImportFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => onImport(ev.target.result);
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="page">
      <header className="app-header">
        <h1 className="app-title">HyperTrack</h1>
        <button className="btn-ghost" onClick={onViewHistory}>History</button>
      </header>

      <main className="dashboard-main">
        {/* Phase banner */}
        <section className="phase-banner">
          <div className="block-tag">{blockLabel(thisBlock ?? { number: currentBlock })}</div>
          <div className="phase-label">
            {blockComplete
              ? 'Block Complete 🎉'
              : `Session ${nextSessionNum} of 36 · ${phaseName}`}
          </div>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${phaseProgress}%` }} />
          </div>
          <div className="phase-sub">{!blockComplete && `Phase ${phaseNum} · Target ${rir.label}`}</div>
        </section>

        {blockComplete ? (
          <section className="card">
            <p className="text-center">You've completed all 36 sessions of this block. Time to reassess and plan the next one.</p>
            <button className="btn-primary btn-large mt-1" onClick={onStartNewBlock}>
              Start Block {currentBlock + 1}
            </button>
            <p className="save-hint">Your logged sessions are kept and stay browsable in History.</p>
          </section>
        ) : (
          <>
            {/* Warnings */}
            {warnings.map(w => (
              <div key={w.type} className={`alert alert-${w.type === 'unlock' ? 'info' : 'warn'}`}>
                {w.message}
              </div>
            ))}

            {hasDraft && (
              <div className="alert alert-info">
                Session {nextSessionNum} is part-logged and saved on this phone. Tap
                Resume to pick up where you left off.
              </div>
            )}

            {/* Gym picker — drives which numbers the previews below are based on */}
            <section className="card gym-picker-card">
              <label className="note-label" htmlFor="dash-gym">Training at</label>
              <div className="gym-picker-row">
                <select
                  id="dash-gym"
                  className="gym-select"
                  value={currentGym ?? ''}
                  onChange={e => onChangeGym(e.target.value === '' ? null : e.target.value)}
                >
                  <option value="">Not recorded</option>
                  {gyms.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
                <button className="btn-ghost-sm" onClick={onManageGyms}>Manage</button>
              </div>
            </section>

            {/* Next session card */}
            <section className="card next-session-card">
              <div className="card-header">
                <div>
                  <div className="session-type-label">{hasDraft ? 'In Progress' : 'Next Session'}</div>
                  <div className="session-name">{sessionInfo.name} <span className="session-sub">— {sessionInfo.subtitle}</span></div>
                </div>
                <button className="btn-primary" onClick={onStartSession}>
                  {hasDraft ? 'Resume' : 'Start'}
                </button>
              </div>

              <ul className="exercise-preview-list">
                {activeExercises.map(ex => {
                  const prog = getProgressionInstruction(sessions, ex.id, {
                    gymId: currentGym, gyms, custom: customExercises,
                    setCount: lightOrDeload ? 2 : ex.setCount
                  });
                  return (
                    <li key={ex.id} className={`exercise-preview-item${ex.optional ? ' is-optional' : ''}`}>
                      <div className="ex-preview-row">
                        <span className="ex-name">
                          {ex.name}
                          {ex.optional && <span className="optional-tag">optional</span>}
                        </span>
                        <span className="ex-sets-reps">
                          {lightOrDeload ? '2' : ex.setCount}×{ex.repLow}–{ex.repHigh}
                        </span>
                      </div>
                      {prog && (
                        <div className={`progression-hint hint-${prog.action}`}>
                          {prog.headline}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}

        {/* Recent sessions */}
        {recent.length > 0 && (
          <section className="card">
            <h2 className="card-title">Recent Sessions</h2>
            <ul className="history-list">
              {recent.map(s => {
                const sInfo = PROGRAM[s.type];
                const isExpanded = expandedSession === s.id;
                return (
                  <li key={s.id} className="history-item">
                    <button
                      className="history-item-header"
                      onClick={() => setExpandedSession(isExpanded ? null : s.id)}
                    >
                      <span className="history-session-num">Session {s.sessionNumber}</span>
                      <span className="history-session-name">{sInfo?.name}</span>
                      <span className="history-date">{s.date}</span>
                      <span className="expand-icon">{isExpanded ? '▲' : '▼'}</span>
                    </button>
                    {isExpanded && (
                      <div className="history-detail">
                        {s.note && <p className="session-note">📝 {s.note}</p>}
                        {s.exercises?.map(ex => (
                          <div key={ex.exerciseId} className="history-exercise">
                            <div className="history-ex-name">
                              {ex.substitutedFor
                                ? `${ex.exerciseId} (sub for ${ex.substitutedFor})`
                                : ex.exerciseId}
                            </div>
                            <div className="history-sets">
                              {ex.sets?.map((set, i) => (
                                <span key={i} className="set-chip">
                                  {set.weight}kg × {set.reps}{set.rir == null ? '' : ` @ RIR ${set.rir}`}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {archivedCount > 0 && (
          <p className="archive-note">
            {archivedCount} session{archivedCount === 1 ? '' : 's'} archived in earlier blocks —
            <button className="link-btn" onClick={onViewHistory}>view in History</button>
          </p>
        )}
      </main>

      <footer className="app-footer">
        <button className="btn-ghost-sm" onClick={onManageGyms}>Gyms</button>
        <button className="btn-ghost-sm" onClick={onManageExercises}>Exercises</button>
        <button className="btn-ghost-sm" onClick={onExport}>Export</button>
        <button className="btn-ghost-sm" onClick={() => importRef.current.click()}>Import</button>
        <button className="btn-ghost-sm" onClick={onStartNewBlock}>New Block</button>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />
      </footer>
    </div>
  );
}
