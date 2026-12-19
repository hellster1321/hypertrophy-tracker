import { useState } from 'react';
import { sessionInfoFor } from '../lib/programs.js';
import { getPhaseName, schemeOf, blockLength } from '../lib/session.js';
import { sessionsInBlock, sortNewestFirst, blockLabel, blockDateRange } from '../lib/blocks.js';
import { findExerciseName } from '../lib/catalog.js';

export default function History({ sessions, blocks, currentBlock, gyms, customExercises = [], onDelete, onUpdate, onBack }) {
  const [viewBlock, setViewBlock] = useState(currentBlock);
  const [expanded, setExpanded] = useState(null);

  // Show every block that exists, plus any block number found on a session,
  // so nothing can become unreachable if the two ever drift apart.
  const numbers = [...new Set([
    ...blocks.map(b => b.number),
    ...sessions.map(s => s.blockNumber ?? 1),
    currentBlock
  ])].sort((a, b) => b - a);

  const blockOfNumber = n => blocks.find(b => b.number === n) ?? { number: n };
  const visible = sortNewestFirst(sessionsInBlock(sessions, viewBlock));
  const range = blockDateRange(blockOfNumber(viewBlock), sessionsInBlock(sessions, viewBlock));
  const scheme = schemeOf(blockOfNumber(viewBlock));
  const counted = visible.filter(s => !s.reentry).length;

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h1 className="header-title">History</h1>
        <span style={{ width: 64 }} />
      </header>

      <main className="history-main">
        {numbers.length > 1 && (
          <div className="block-tabs">
            {numbers.map(n => (
              <button
                key={n}
                className={`block-tab${n === viewBlock ? ' active' : ''}`}
                onClick={() => { setViewBlock(n); setExpanded(null); }}
              >
                Block {n}
                {n === currentBlock && <span className="block-tab-current">current</span>}
              </button>
            ))}
          </div>
        )}

        <div className="block-summary">
          <span className="block-summary-name">{blockLabel(blockOfNumber(viewBlock))}</span>
          <span className="block-summary-meta">
            {counted} of {blockLength(scheme)} sessions{range ? ` · ${range}` : ''}
            {viewBlock !== currentBlock ? ' · archived' : ''}
          </span>
        </div>

        {visible.length === 0 && (
          <p className="empty-state">No sessions logged in this block yet.</p>
        )}

        {visible.map(s => {
          const sInfo = sessionInfoFor(s.type, scheme);
          const isOpen = expanded === s.id;
          return (
            <div key={s.id} className="card history-card">
              <button
                className="history-item-header"
                onClick={() => setExpanded(isOpen ? null : s.id)}
              >
                <div className="history-left">
                  <span className="history-session-num">
                    {s.reentry ? `Re-entry ${s.reentryIndex ?? 1}` : `Session ${s.sessionNumber}`}
                  </span>
                  <span className="history-phase-tag">
                    {s.reentry ? 'After a break' : getPhaseName(s.sessionNumber, scheme)}
                  </span>
                </div>
                <div className="history-right">
                  <span className="history-session-name">{sInfo?.name} — {sInfo?.subtitle}</span>
                  <span className="history-date">
                    {s.date}
                    {s.gymId != null && gyms.some(g => g.id === s.gymId) && (
                      <span className="history-gym"> · {gyms.find(g => g.id === s.gymId).name}</span>
                    )}
                  </span>
                </div>
                <span className="expand-icon">{isOpen ? '▲' : '▼'}</span>
              </button>

              {isOpen && (
                <div className="history-detail">
                  <div className="history-gym-row">
                    <label className="note-label" htmlFor={`gym-${s.id}`}>Trained at</label>
                    <select
                      id={`gym-${s.id}`}
                      className="gym-select"
                      value={s.gymId ?? ''}
                      onChange={e => onUpdate({ ...s, gymId: e.target.value === '' ? null : e.target.value })}
                    >
                      <option value="">Not recorded</option>
                      {gyms.map(g => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                  </div>

                  {s.note && (
                    <p className="session-note">📝 {s.note}</p>
                  )}

                  {(s.backScore != null || s.durationMin != null || s.prep?.mcgill) && (
                    <p className="session-checkin-line">
                      {[
                        s.backScore != null && `Back ${s.backScore}/10`,
                        s.prep?.mcgill && 'McGill Big 3 done',
                        s.durationMin != null && `${s.durationMin} min`
                      ].filter(Boolean).join(' · ')}
                    </p>
                  )}

                  {s.exercises?.map(ex => {
                    const displayName = findExerciseName(ex.exerciseId, customExercises);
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
                              {set.weight}kg × {set.reps}
                              {set.rir == null ? '' : ` @ RIR ${set.rir}`}
                            </span>
                          ))}
                        </div>
                        {ex.note && <p className="history-ex-note">📝 {ex.note}</p>}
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
