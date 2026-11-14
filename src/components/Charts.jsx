import { useState } from 'react';

/**
 * Small hand-drawn SVG charts — no chart library, so the app stays light and
 * works offline. Sized by viewBox, so they fill whatever width they're given.
 */

function dayIndex(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

/** Tiny trend line for list rows. `values` oldest first. */
export function Sparkline({ values, width = 72, height = 22 }) {
  if (!values || values.length < 2) return <span className="sparkline-empty" aria-hidden="true" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (width - 4) + 2;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const up = values[values.length - 1] > values[0];
  return (
    <svg className={`sparkline${up ? ' up' : ''}`} viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Line chart over real time: x is the date, so breaks in training show as gaps.
 * Tap a point to read it. `points` = [{ date, value, ... }] oldest first.
 * `renderReadout(point)` describes the selected point.
 */
export function TimeChart({ points, unit, renderReadout }) {
  const [sel, setSel] = useState(points.length - 1);
  if (!points.length) return null;
  const W = 320;
  const H = 150;
  const pad = { l: 34, r: 10, t: 10, b: 22 };
  const xs = points.map(p => dayIndex(p.date));
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const vs = points.map(p => p.value);
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  const margin = (hi - lo) * 0.15 || Math.max(1, hi * 0.05);
  lo = Math.max(0, lo - margin);
  hi = hi + margin;
  const sx = x => pad.l + (x1 === x0 ? (W - pad.l - pad.r) / 2 : ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r));
  const sy = v => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  if (unit === 'reps') {
    // Whole reps only, and never two gridlines with the same label.
    lo = Math.floor(lo);
    hi = Math.max(Math.ceil(hi), lo + 2);
  }
  const ticks = [...new Set([lo, (lo + hi) / 2, hi].map(v => Math.round(v)))];
  const fmt = v => Math.round(v);
  const monthLabel = d => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const current = points[Math.min(sel, points.length - 1)];

  return (
    <div className="time-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Trend over ${points.length} sessions`}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} className="chart-grid" />
            <text x={pad.l - 6} y={sy(t) + 3} className="chart-tick" textAnchor="end">{fmt(t)}</text>
          </g>
        ))}
        <text x={pad.l} y={H - 6} className="chart-tick">{monthLabel(points[0].date)}</text>
        <text x={W - pad.r} y={H - 6} className="chart-tick" textAnchor="end">{monthLabel(points[points.length - 1].date)}</text>
        <polyline
          className="chart-line"
          points={points.map(p => `${sx(dayIndex(p.date)).toFixed(1)},${sy(p.value).toFixed(1)}`).join(' ')}
          fill="none"
        />
        {points.map((p, i) => (
          <g key={i} onClick={() => setSel(i)} style={{ cursor: 'pointer' }}>
            <circle cx={sx(dayIndex(p.date))} cy={sy(p.value)} r="12" fill="transparent" />
            <circle
              cx={sx(dayIndex(p.date))}
              cy={sy(p.value)}
              r={i === sel ? 5 : 3.5}
              className={i === sel ? 'chart-dot selected' : 'chart-dot'}
            />
          </g>
        ))}
      </svg>
      {current && renderReadout && <div className="chart-readout">{renderReadout(current)}</div>}
    </div>
  );
}

/** Weekly bars with an optional target line. `bars` = [{ value, current }]. */
export function WeekBars({ bars, max, target, label }) {
  const W = 320;
  const H = 64;
  const top = Math.max(max ?? 0, target ?? 0, ...bars.map(b => b.value), 1);
  const bw = W / bars.length;
  const y = v => H - 2 - (v / top) * (H - 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label}>
      {bars.map((b, i) => (
        <rect
          key={i}
          x={i * bw + bw * 0.18}
          width={bw * 0.64}
          y={y(b.value)}
          height={Math.max(0, H - 2 - y(b.value))}
          rx="3"
          className={`week-bar${b.current ? ' current' : ''}${target != null && b.value >= target ? ' met' : ''}${b.value === 0 ? ' zero' : ''}`}
        />
      ))}
      {bars.map((b, i) => b.value === 0 && (
        <rect key={`z${i}`} x={i * bw + bw * 0.18} width={bw * 0.64} y={H - 4} height="2" rx="1" className="week-bar-empty" />
      ))}
      {target != null && (
        <line x1="0" x2={W} y1={y(target)} y2={y(target)} className="target-line" />
      )}
    </svg>
  );
}
