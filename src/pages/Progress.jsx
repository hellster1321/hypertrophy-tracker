import { useMemo, useState } from 'react';
import { SESSION_TYPES } from '../data/program.js';
import { ALL_PROGRAMS } from '../lib/programs.js';
import { exerciseSeries, loggedExercises, metricFor, prioritySetsByWeek, PRIORITY_TARGETS, PRIORITY_LABELS } from '../lib/stats.js';
import { getStall } from '../lib/progression.js';
import { summariseSets, gymName } from '../lib/prefill.js';
import { Sparkline, TimeChart, WeekBars } from '../components/Charts.jsx';
import { isGymSpecific } from '../lib/load.js';

/**
 * Progress by exercise. Each exercise is charted on its own history (a lying
 * leg curl is not a seated one), within one gym by default, because machine
 * loads aren't comparable between gyms.
 */
export default function Progress({ sessions, gyms, currentGym, customExercises = [], initialExercise = null, onBack }) {
  const [selected, setSelected] = useState(initialExercise);

  if (selected) {
    return (
      <ExerciseDetail
        exerciseId={selected}
        sessions={sessions}
        gyms={gyms}
        currentGym={currentGym}
        customExercises={customExercises}
        onBack={() => setSelected(null)}
      />
    );
  }

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h1 className="header-title">Progress</h1>
        <span style={{ width: 64 }} />
      </header>
      <main className="history-main">
        <PriorityCard sessions={sessions} customExercises={customExercises} />
        <ExerciseList
          sessions={sessions}
          gyms={gyms}
          currentGym={currentGym}
          customExercises={customExercises}
          onSelect={setSelected}
        />
      </main>
    </div>
  );
}

function PriorityCard({ sessions, customExercises }) {
  const weeks = useMemo(() => prioritySetsByWeek(sessions, 8, customExercises), [sessions, customExercises]);
  const thisWeek = weeks[weeks.length - 1];
  const rows = Object.keys(PRIORITY_TARGETS).map(key => ({ key, label: PRIORITY_LABELS[key] }));
  return (
    <section className="card" id="priority-muscles">
      <h2 className="card-title">Priority muscles · direct sets per week</h2>
      {rows.map(r => (
        <div key={r.key} className="priority-row">
          <div className="priority-row-head">
            <span>{r.label}</span>
            <span className={thisWeek[r.key] >= PRIORITY_TARGETS[r.key] ? 'priority-met' : 'priority-short'}>
              {thisWeek[r.key]} of {PRIORITY_TARGETS[r.key]} this week
            </span>
          </div>
          <WeekBars
            bars={weeks.map(w => ({ value: w[r.key], current: w.current }))}
            target={PRIORITY_TARGETS[r.key]}
            label={`${r.label} sets per week, last 8 weeks, target ${PRIORITY_TARGETS[r.key]}`}
          />
        </div>
      ))}
      <p className="field-help">Last 8 weeks. The line is the program’s weekly target; empty weeks are weeks off.</p>
    </section>
  );
}

function ExerciseList({ sessions, gyms, currentGym, customExercises, onSelect }) {
  const groups = useMemo(() => {
    const list = loggedExercises(sessions, customExercises).filter(x => x.def && !x.def.retired);
    const slotOrder = id => {
      for (const t of SESSION_TYPES) {
        for (const program of ALL_PROGRAMS) {
          const i = program[t].exercises.findIndex(e => e.id === id || e.alternates?.some(a => a.id === id));
          if (i >= 0) return i;
        }
      }
      return 99;
    };
    return SESSION_TYPES.map(t => ({
      type: t,
      name: ALL_PROGRAMS[0][t].name,
      items: list
        .filter(x => x.type === t)
        .sort((a, b) => slotOrder(a.id) - slotOrder(b.id) || b.count - a.count)
    })).filter(g => g.items.length);
  }, [sessions, customExercises]);

  return (
    <>
      <p className="field-help progress-intro">
        Trend and % change are for estimated 1-rep max (reps for bodyweight lifts), from the first
        time logged to the latest. Machines and cables are compared within this gym (their loads
        differ between gyms); free weights and bodyweight use every gym.
        Tap an exercise for the full chart.
      </p>
      {groups.map(g => (
    <section key={g.type} className="card" id={`progress-${g.type}`}>
      <h2 className="card-title">{g.name}</h2>
      <ul className="progress-list">
        {g.items.map(x => (
          <ProgressRow
            key={x.id}
            item={x}
            sessions={sessions}
            gyms={gyms}
            currentGym={currentGym}
            customExercises={customExercises}
            onSelect={onSelect}
          />
        ))}
      </ul>
    </section>
      ))}
    </>
  );
}

// Prefer this gym's history when there's enough of it to show a trend.
function pickSeries(sessions, id, currentGym, customExercises, def) {
  // Free weights compare across gyms; only machines are kept to one gym.
  if (def && !isGymSpecific(def)) return { series: exerciseSeries(sessions, id, { custom: customExercises }), scope: 'all' };
  const here = exerciseSeries(sessions, id, { gymId: currentGym, custom: customExercises });
  if (here.length >= 2) return { series: here, scope: 'here' };
  return { series: exerciseSeries(sessions, id, { custom: customExercises }), scope: 'all' };
}

function ProgressRow({ item, sessions, gyms, currentGym, customExercises, onSelect }) {
  const { series } = pickSeries(sessions, item.id, currentGym, customExercises, item.def);
  const last = series[series.length - 1];
  const first = series[0];
  const change = first && last && first.value ? ((last.value - first.value) / first.value) * 100 : null;
  const stall = getStall(sessions, item.id, { gymId: currentGym, custom: customExercises });
  return (
    <li>
      <button className="progress-row" onClick={() => onSelect(item.id)}>
        <span className="progress-row-main">
          <span className="progress-row-name">{item.def.name}</span>
          <span className="progress-row-sub">
            {last ? summariseSets(last.sets) : '—'}
            {stall && <span className="progress-stall"> · ⚑ stalled</span>}
          </span>
        </span>
        <Sparkline values={series.slice(-8).map(p => p.value)} />
        <span className={`progress-change${change > 0 ? ' up' : change < 0 ? ' down' : ''}`}>
          {change == null || series.length < 2 ? '' : `${change > 0 ? '+' : ''}${Math.round(change)}%`}
        </span>
      </button>
    </li>
  );
}

function ExerciseDetail({ exerciseId, sessions, gyms, currentGym, customExercises, onBack }) {
  const all = exerciseSeries(sessions, exerciseId, { custom: customExercises });
  const gymIds = [...new Set(all.map(p => p.gymId))];
  const def = loggedExercises(sessions, customExercises).find(x => x.id === exerciseId)?.def;
  const metric = metricFor(def);
  const defaultScope = def && isGymSpecific(def) && all.filter(p => p.gymId === (currentGym ?? null)).length >= 2
    ? (currentGym ?? null)
    : 'all';
  const [scope, setScope] = useState(defaultScope);
  const series = scope === 'all' ? all : all.filter(p => p.gymId === scope);
  const stall = getStall(sessions, exerciseId, { gymId: currentGym, custom: customExercises });
  const label = id => gymName(gyms, id) ?? 'No gym recorded';

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onBack}>← Progress</button>
        <h1 className="header-title">{def?.name ?? exerciseId}</h1>
        <span style={{ width: 64 }} />
      </header>
      <main className="history-main">
        {gymIds.length > 1 && def && isGymSpecific(def) && (
          <div className="block-tabs">
            <button className={`block-tab${scope === 'all' ? ' active' : ''}`} onClick={() => setScope('all')}>All gyms</button>
            {gymIds.map(id => (
              <button key={id ?? 'none'} className={`block-tab${scope === id ? ' active' : ''}`} onClick={() => setScope(id)}>
                {label(id)}
              </button>
            ))}
          </div>
        )}

        <section className="card" id="exercise-chart">
          <h2 className="card-title">{metric.label}</h2>
          {series.length >= 2 ? (
            <TimeChart
              key={String(scope)}
              points={series}
              unit={metric.unit}
              renderReadout={p => (
                <>
                  <span className="chart-readout-value">
                    {metric.unit === 'reps' ? `${p.value} reps` : `~${Math.round(p.value)} kg`}
                  </span>
                  <span className="chart-readout-sets">{summariseSets(p.sets)}</span>
                  <span className="chart-readout-meta">{p.date} · {label(p.gymId)}</span>
                </>
              )}
            />
          ) : (
            <p className="empty-state">Log this a couple more times{scope !== 'all' ? ' at this gym' : ''} to see a trend.</p>
          )}
          {metric.unit === 'kg' && (
            <p className="field-help">Estimated from your best set each session (weight × reps). It moves when either goes up.</p>
          )}
          {stall && <div className="alert alert-warn mt-1">⚑ {stall.headline}</div>}
        </section>

        <section className="card" id="exercise-sessions">
          <h2 className="card-title">Sessions</h2>
          <ul className="progress-sessions">
            {[...series].reverse().map((p, i) => (
              <li key={i}>
                <span className="ps-date">{p.date}</span>
                <span className="ps-sets">{summariseSets(p.sets)}</span>
                <span className="ps-gym">{label(p.gymId)}</span>
              </li>
            ))}
          </ul>
          <p className="field-help">Re-entry and deload sessions are left out — they’re easy on purpose.</p>
        </section>
      </main>
    </div>
  );
}
