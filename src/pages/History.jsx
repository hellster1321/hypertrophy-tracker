import { useState } from 'react';
import { PROGRAM } from '../data/program.js';
import { getPhaseName } from '../lib/session.js';

function findExerciseName(sessionType, exerciseId) {
  const exercises = PROGRAM[sessionType]?.exercises ?? [];
  // Search all sessions for the exercise id (could be a substituted alt)
  for (const s of Object.values(PROGRAM)) {
    const found = s.exercises.find(e => e.id === exerciseId);
    if (found) return found.name;
    for (const e of s.exercises) {
      const alt = e.alternates?.find(a => a.id === exerciseId);
      if (alt) return alt.name;
    }
  }
  return exerciseId;
}

export default function History({ sessions, onDelete, onBack }) {
  const [expanded, setExpanded] = useState(null);

  const sorted = [...sessions].sort((a, b) => b.sessionNumber - a.sessionNumber);

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h1 className="header-title">History</h1>
        <span style={{ width: 64 }} />
      </header>

      <main className="history-main">
        {sorted.length === 0 && (
          <p className="empty-state">No sessions logged yet.</p>
        )}

        {sorted.map(s => {
          const sInfo = PROGRAM[s.type];
          const isOpen = expanded === s.id;
          return (
            <div key={s.id} className="card history-card">
              <button
                className="history-item-header"
                onClick={() => setExpanded(isOpen ? null : s.id)}
              >
                <div className="history-left">
                  <span className="history-session-num">Session {s.sessionNumber}</span>
                  <span className="history-phase-tag">{getPhaseName(s.sessionNumber)}</span>
                </div>
                <div className="history-right">
                  <span className="history-session-name">{sInfo?.name} — {sInfo?.subtitle}</span>
                  <span className="history-date">{s.date}</span>
                </div>
                <span className="expand-icon">{isOpen ? '▲' : '▼'}</span>
              </button>

              {isOpen && (
                <div className="history-detail">
                  {s.note && (
                    <p className="session-note">📝 {s.note}</p>
                  )}

                  {s.exercises?.map(ex => {
                    const displayName = findExerciseName(s.type, ex.exerciseId);
                    return (
                      <div key={ex.exerciseId} className="history-exercise">
                        <div className="history-ex-name">
                          {displayName}
                          {ex.substitutedFor && (
                            <span className="sub-tag"> (sub)</span>
                          )}
                        </div>
                        <div className="history-sets">
                          {ex.sets?.map((set, i) => (
                            <span key={i} className="set-chip">
                              {set.weight}kg × {set.reps} @ RIR {set.rir}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    className="btn-danger-sm"
                    onClick={() => {
                      if (confirm(`Delete Session ${s.sessionNumber}? This cannot be undone.`)) {
                        onDelete(s.id);
                        setExpanded(null);
                      }
                    }}
                  >
                    Delete session
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </main>
    </div>
  );
}
