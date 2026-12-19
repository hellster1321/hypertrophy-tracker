import { useState, useRef } from 'react';
import { getSessionType, getPhaseName, getPhaseNumber, getPhaseRIR, getPhaseRIRSummary, getActiveExercises, getSessionWarnings, isLightWeek, isDeload, getNextSessionContext, REENTRY, isModern, slotLabels, estimateMinutes, warmupMinutesFor } from '../lib/session.js';
import { getProgressionInstruction, getStall } from '../lib/progression.js';
import { blockLabel, sortNewestFirst } from '../lib/blocks.js';
import { findExerciseName, findExerciseDef } from '../lib/catalog.js';
import { defaultExerciseForSlot } from '../lib/prefill.js';
import { programFor, sessionInfoFor } from '../lib/programs.js';
import { restFor } from '../lib/rest.js';
import ConsistencyCard from '../components/ConsistencyCard.jsx';
import BackReviewCard from '../components/BackReviewCard.jsx';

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
  sessions, blockSessions, blocks, currentBlock, gyms, currentGym, customExercises, activeDraft, scheme = 'legacy36', calibrate = false,
  onChangeGym, onManageGyms, onManageExercises, onStartSession, onViewHistory, onViewProgress, onExport, onImport, onStartNewBlock
}) {
  const [expandedSession, setExpandedSession] = useState(null);
  const importRef = useRef(null);

  const ctx = getNextSessionContext(sessions, blockSessions, scheme, undefined, { calibrate });
  const completedCount = ctx.sessionNumber - 1;
  const nextSessionNum = ctx.sessionNumber;
  const blockComplete = ctx.complete;
  const reentry = !!ctx.reentry && !ctx.lateBreak;

  const sessionType = getSessionType(ctx.rotationIndex);
  const sessionInfo = programFor(scheme)[sessionType];
  const phaseName = getPhaseName(nextSessionNum, scheme);
  const phaseNum = getPhaseNumber(nextSessionNum, scheme);
  const rirSummary = getPhaseRIRSummary(nextSessionNum, scheme, { reentry });
  const targetFor = tier => getPhaseRIR(nextSessionNum, scheme, { tier });
  const warnings = getSessionWarnings(nextSessionNum, scheme, { reentry });
  const activeExercises = getActiveExercises(sessionType, nextSessionNum, scheme, { reentry });
  const deload = !reentry && isDeload(nextSessionNum, scheme);
  const lightOrDeload = !reentry && (isLightWeek(nextSessionNum, scheme) || deload);
  const mode = reentry ? 'reentry'
    : (isModern(scheme) && deload ? 'deload'
    : (ctx.calibration ? 'calibration' : 'normal'));
  const labels = slotLabels(activeExercises);
  const estimate = scheme === 'r3'
    ? estimateMinutes(activeExercises, {
        setCountFor: ex => (lightOrDeload ? 2 : ex.setCount),
        restOf: restFor,
        warmupMinutes: warmupMinutesFor(sessionInfo)
      })
    : null;

  const phaseProgress = Math.min(100, (completedCount / ctx.length) * 100);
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
              : `Session ${nextSessionNum} of ${ctx.length} · ${phaseName}`}
          </div>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${phaseProgress}%` }} />
          </div>
          <div className="phase-sub">{!blockComplete && `Phase ${phaseNum} · ${rirSummary}`}</div>
        </section>

        {scheme !== 'r3' && !blockComplete && (
          <div className="alert alert-info">
            <div>
              Revision 3 is ready. Start Block {currentBlock + 1} to switch: shorter sessions,
              no heavy spinal loading, supersets for arms, and back rehab built in.
            </div>
            <button className="btn-primary mt-1" onClick={onStartNewBlock}>
              Start Block {currentBlock + 1} on Revision 3
            </button>
          </div>
        )}

        <ConsistencyCard sessions={sessions} onOpenProgress={onViewProgress} />

        {scheme === 'r3' && (
          <BackReviewCard blockSessions={blockSessions} completedCount={completedCount} />
        )}

        {blockComplete ? (
          <section className="card">
            <p className="text-center">You've completed all {ctx.length} sessions of this block. Time to reassess and plan the next one.</p>
            <button className="btn-primary btn-large mt-1" onClick={onStartNewBlock}>
              Start Block {currentBlock + 1}
            </button>
            <p className="save-hint">Your logged sessions are kept and stay browsable in History.</p>
          </section>
        ) : (
          <>
            {ctx.lateBreak && (
              <div className="alert alert-info">
                <div>
                  {ctx.gapDays} days off after session {completedCount}. A break this late in
                  the block counts as your deload — start the next block, beginning with
                  {' '}{REENTRY.count} re-entry sessions.
                </div>
                <button className="btn-primary mt-1" onClick={onStartNewBlock}>
                  Start Block {currentBlock + 1}
                </button>
              </div>
            )}

            {reentry && (
              <div className="alert alert-info">
                {ctx.reentry.index === 1
                  ? `${ctx.gapDays} days since your last session.`
                  : 'Second re-entry session.'}
                {' '}Next up is re-entry {ctx.reentry.index} of {REENTRY.count}: 3 sets, previous loads,
                RIR 3. It doesn’t count towards the block. You can switch it off when logging.
              </div>
            )}

            {ctx.calibration && !reentry && (
              <div className="alert alert-info">
                Calibration: first {sessionInfo.name} of the block. Carried-over lifts at your last
                load, new ones at a load you can do for 3 sets with about 3 reps in reserve.
              </div>
            )}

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
                  {estimate != null && <div className="session-estimate">About {estimate} min</div>}
                </div>
                <button className="btn-primary" onClick={onStartSession}>
                  {hasDraft ? 'Resume' : 'Start'}
                </button>
              </div>

              <ul className="exercise-preview-list">
                {activeExercises.map((ex, i) => {
                  // Preview what you will actually do here: the slot's usual pick at this gym.
                  const pickId = defaultExerciseForSlot(sessions, ex, currentGym, customExercises);
                  const prog = getProgressionInstruction(sessions, pickId, {
                    gymId: currentGym, gyms, custom: customExercises,
                    setCount: lightOrDeload ? 2 : ex.setCount,
                    target: targetFor((findExerciseDef(pickId, customExercises) ?? ex).tier ?? ex.tier), mode
                  });
                  const stall = mode === 'normal'
                    ? getStall(sessions, pickId, { gymId: currentGym, custom: customExercises })
                    : null;
                  return (
                    <li key={ex.id} className={`exercise-preview-item${ex.optional ? ' is-optional' : ''}`}>
                      <div className="ex-preview-row">
                        <span className="ex-name">
                          {labels[i] && <span className="slot-label">{labels[i]}</span>}
                          {findExerciseName(pickId, customExercises)}
                          {ex.optional && <span className="optional-tag">optional</span>}
                        </span>
                        <span className="ex-sets-reps">
                          {lightOrDeload ? '2' : ex.setCount}×{(findExerciseDef(pickId, customExercises) ?? ex).repLow}–{(findExerciseDef(pickId, customExercises) ?? ex).repHigh}
                        </span>
                      </div>
                      {prog && (
                        <div className={`progression-hint hint-${prog.action}`}>
                          {prog.headline}
                        </div>
                      )}
                      {stall && (
                        <div className="progression-hint hint-stall">⚑ Stalled {stall.sessions} sessions</div>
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
                const sInfo = sessionInfoFor(s.type, scheme);
                const isExpanded = expandedSession === s.id;
                return (
                  <li key={s.id} className="history-item">
                    <button
                      className="history-item-header"
                      onClick={() => setExpandedSession(isExpanded ? null : s.id)}
                    >
                      <span className="history-session-num">{s.reentry ? 'Re-entry' : `Session ${s.sessionNumber}`}</span>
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
                              {findExerciseName(ex.exerciseId, customExercises)}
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
        <button className="btn-ghost-sm" onClick={onViewProgress}>Progress</button>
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
