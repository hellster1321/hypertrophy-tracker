import { useState, useRef } from 'react';
import { getSessionType, getPhaseName, getPhaseNumber, getPhaseRIR, getActiveExercises, getSessionWarnings, isLightWeek, isDeload } from '../lib/session.js';
import { getProgressionInstruction } from '../lib/progression.js';
import { PROGRAM } from '../data/program.js';

export default function Dashboard({ sessions, onStartSession, onViewHistory, onExport, onImport, onResetBlock }) {
  const [expandedSession, setExpandedSession] = useState(null);
  const importRef = useRef(null);

  const completedCount = sessions.length;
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

  const recent = [...sessions]
    .sort((a, b) => b.sessionNumber - a.sessionNumber)
    .slice(0, 3);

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
            <p className="text-center">You've completed all 36 sessions. Time to reassess and plan the next block.</p>
            <button className="btn-danger mt-1" onClick={onResetBlock}>Reset Block</button>
          </section>
        ) : (
          <>
            {/* Warnings */}
            {warnings.map(w => (
              <div key={w.type} className={`alert alert-${w.type === 'unlock' ? 'info' : 'warn'}`}>
                {w.message}
              </div>
            ))}

            {/* Next session card */}
            <section className="card next-session-card">
              <div className="card-header">
                <div>
                  <div className="session-type-label">Next Session</div>
                  <div className="session-name">{sessionInfo.name} <span className="session-sub">— {sessionInfo.subtitle}</span></div>
                </div>
                <button className="btn-primary" onClick={onStartSession}>
                  Start
                </button>
              </div>

              <ul className="exercise-preview-list">
                {activeExercises.map(ex => {
                  const prog = getProgressionInstruction(sessions, ex.id);
                  return (
                    <li key={ex.id} className="exercise-preview-item">
                      <div className="ex-preview-row">
                        <span className="ex-name">{ex.name}</span>
                        <span className="ex-sets-reps">
                          {lightOrDeload ? '2' : ex.setCount}×{ex.repLow}–{ex.repHigh}
                        </span>
                      </div>
                      {prog && (
                        <div className={`progression-hint hint-${prog.action}`}>
                          {prog.instruction}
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
                                  {set.weight}kg × {set.reps} @ RIR {set.rir}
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
      </main>

      <footer className="app-footer">
        <button className="btn-ghost-sm" onClick={onExport}>Export JSON</button>
        <button className="btn-ghost-sm" onClick={() => importRef.current.click()}>Import JSON</button>
        <button className="btn-ghost-sm danger" onClick={onResetBlock}>Reset Block</button>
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
