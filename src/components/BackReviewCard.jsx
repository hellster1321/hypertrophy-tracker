import { sortNewestFirst } from '../lib/blocks.js';
import { backBand } from '../data/program-r3.js';

const avg = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const round1 = n => Math.round(n * 10) / 10;

/**
 * Back stiffness and session length for the current Revision 3 block, with the
 * program's two review points:
 *   - session 12: is the stiffness trend improving? If not, book a physio.
 *   - session 24: consistently green (last 6 all ≤ 3)? Then a light hinge trial
 *     is allowed in the next block; otherwise see a physio first.
 */
export default function BackReviewCard({ blockSessions, completedCount }) {
  const chrono = sortNewestFirst(blockSessions).reverse();
  const scores = chrono.filter(s => s.backScore != null).map(s => Number(s.backScore));
  const durations = sortNewestFirst(blockSessions).filter(s => s.durationMin != null).slice(0, 4).map(s => s.durationMin);

  if (!scores.length && !durations.length) {
    return (
      <section className="card review-card">
        <h2 className="card-title">Back and session length</h2>
        <p className="field-help">
          Log your back stiffness (0–10) at the start of each session. It drives the amber rule
          on lower days and the reviews at sessions 12 and 24.
        </p>
      </section>
    );
  }

  let review12 = null;
  if (completedCount >= 12 && scores.length >= 6) {
    const first = round1(avg(scores.slice(0, 3)));
    const last = round1(avg(scores.slice(-3)));
    review12 = last < first
      ? { tone: 'good', text: `Session 12 review: improving (first 3 average ${first}, last 3 average ${last}). Keep going.` }
      : { tone: 'bad', text: `Session 12 review: not improving (first 3 average ${first}, last 3 average ${last}). The program says book a physio.` };
  }

  let review24 = null;
  if (completedCount >= 24 && scores.length >= 6) {
    const lastSix = scores.slice(-6);
    review24 = lastSix.every(n => n <= 3)
      ? { tone: 'good', text: 'Session 24 review: consistently green. A light hinge trial is allowed in the next block (cable pull-through or DB RDL, 2 × 10–12 at RIR 4).' }
      : { tone: 'bad', text: 'Session 24 review: not consistently green. See a physio before any hinge comes back.' };
  }

  const avgDuration = durations.length ? Math.round(avg(durations)) : null;

  return (
    <section className="card review-card">
      <h2 className="card-title">Back and session length</h2>
      {scores.length > 0 && (
        <>
          <div className="note-label">Back stiffness, this block (oldest → newest)</div>
          <div className="back-score-strip" aria-label="Back stiffness scores this block">
            {scores.slice(-12).map((n, i) => (
              <span key={i} className={`back-chip back-${backBand(n)}`}>{n}</span>
            ))}
          </div>
        </>
      )}
      {review12 && <div className={`review-line review-${review12.tone}`}>{review12.text}</div>}
      {review24 && <div className={`review-line review-${review24.tone}`}>{review24.text}</div>}
      {avgDuration != null && (
        <div className={`review-line ${avgDuration > 50 ? 'review-bad' : 'review-good'}`}>
          Average session: {avgDuration} min over the last {durations.length} (cap 50).
        </div>
      )}
    </section>
  );
}
