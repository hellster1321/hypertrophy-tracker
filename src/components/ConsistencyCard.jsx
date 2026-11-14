import { currentWeek, weeklyCounts, daysSinceLast, localDate } from '../lib/stats.js';
import { REENTRY } from '../lib/session.js';
import { WeekBars } from './Charts.jsx';

const TARGET_PER_WEEK = 4;

/**
 * The thing the data says matters most: turning up. Breaks of five weeks
 * started as a few missed days, so the gap is shown before it gets long.
 */
export default function ConsistencyCard({ sessions, onOpenProgress }) {
  const today = localDate();
  const week = currentWeek(sessions, today);
  const thisWeek = week.reduce((n, d) => n + d.sessions.length, 0);
  const since = daysSinceLast(sessions, today);
  const weeks = weeklyCounts(sessions, 12, today);

  let tone = 'ok';
  let line;
  if (since == null) line = 'No sessions logged yet';
  else if (since === 0) line = 'Trained today';
  else {
    line = `Last trained ${since} day${since === 1 ? '' : 's'} ago`;
    if (since >= REENTRY.breakDays) { tone = 'break'; line += ' — re-entry sessions next'; }
    else if (since >= 10) { tone = 'danger'; line += ` — ${REENTRY.breakDays - since} days until this counts as a break`; }
    else if (since >= 5) { tone = 'warn'; line += ' — get one in soon'; }
  }

  return (
    <section className="card consistency-card" id="consistency">
      <div className="consistency-head">
        <h2 className="card-title">This week</h2>
        <span className={`consistency-count${thisWeek >= TARGET_PER_WEEK ? ' met' : ''}`}>
          {thisWeek} of {TARGET_PER_WEEK}
        </span>
      </div>

      <div className="week-strip">
        {week.map(d => (
          <div key={d.date} className={`week-day${d.isToday ? ' today' : ''}${d.isFuture ? ' future' : ''}`}>
            <span className="week-day-label">{d.label}</span>
            <span className={`week-day-cell${d.sessions.length ? ' done' : ''}`}>
              {d.sessions.map(s => (s.reentry ? 'RE' : s.short)).join('·')}
            </span>
          </div>
        ))}
      </div>

      <p className={`consistency-line tone-${tone}`}>{line}</p>

      <div className="consistency-weeks">
        <div className="consistency-weeks-label">
          <span>Last 12 weeks</span>
          <span>{weeks.filter(w => !w.current).reduce((n, w) => n + w.count, 0)} sessions</span>
        </div>
        <WeekBars
          bars={weeks.map(w => ({ value: w.count, current: w.current }))}
          max={TARGET_PER_WEEK}
          target={TARGET_PER_WEEK}
          label="Sessions per week for the last 12 weeks"
        />
      </div>

      <button className="btn-ghost-sm consistency-link" onClick={onOpenProgress}>
        Progress by exercise →
      </button>
    </section>
  );
}
