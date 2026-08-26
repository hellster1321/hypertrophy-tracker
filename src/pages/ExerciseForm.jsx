import { useState } from 'react';

const BLANK = { name: '', repLow: '', repHigh: '', isUpper: true, isAxial: false };

/**
 * Shared form for creating or editing a custom exercise. The rep range and the
 * upper/lower flag are required because the progression logic reads them —
 * without both, a custom exercise could not be treated like a built-in one.
 */
export default function ExerciseForm({ initial, onSubmit, onCancel, submitLabel = 'Save exercise' }) {
  const [form, setForm] = useState(initial ? { ...initial } : BLANK);
  const [error, setError] = useState(null);

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  function handleSubmit(e) {
    e.preventDefault();
    const name = form.name.trim();
    const low = parseInt(form.repLow);
    const high = parseInt(form.repHigh);

    if (!name) return setError('Give the exercise a name.');
    if (!Number.isFinite(low) || !Number.isFinite(high)) return setError('Enter both ends of the rep range.');
    if (low < 1 || high < 1) return setError('Reps must be at least 1.');
    if (low > high) return setError('The bottom of the rep range must be lower than the top.');

    setError(null);
    onSubmit({ ...form, name, repLow: low, repHigh: high });
  }

  return (
    <form className="exercise-form" onSubmit={handleSubmit}>
      <label className="note-label" htmlFor="ex-name">Exercise name</label>
      <input
        id="ex-name"
        className="text-input"
        type="text"
        placeholder="e.g. Pendlay Row"
        value={form.name}
        onChange={e => set('name', e.target.value)}
        autoComplete="off"
      />

      <label className="note-label mt-1">Rep range</label>
      <div className="rep-range-row">
        <input
          className="text-input"
          type="number"
          inputMode="numeric"
          placeholder="Low"
          aria-label="Lowest reps"
          value={form.repLow}
          onChange={e => set('repLow', e.target.value)}
        />
        <span className="rep-range-dash">to</span>
        <input
          className="text-input"
          type="number"
          inputMode="numeric"
          placeholder="High"
          aria-label="Highest reps"
          value={form.repHigh}
          onChange={e => set('repHigh', e.target.value)}
        />
      </div>
      <p className="field-help">
        When every set reaches the top of this range, the app tells you to add weight.
      </p>

      <label className="note-label mt-1">Upper or lower body</label>
      <div className="toggle-row">
        <button
          type="button"
          className={`toggle-btn${form.isUpper ? ' active' : ''}`}
          onClick={() => set('isUpper', true)}
        >
          Upper
        </button>
        <button
          type="button"
          className={`toggle-btn${!form.isUpper ? ' active' : ''}`}
          onClick={() => set('isUpper', false)}
        >
          Lower
        </button>
      </div>
      <p className="field-help">
        Sets the load jump when you progress: {form.isUpper ? '2.5' : '5'} kg for {form.isUpper ? 'upper' : 'lower'} body.
        It also decides which sessions offer this exercise.
      </p>

      <label className="checkbox-row mt-1">
        <input
          type="checkbox"
          checked={!!form.isAxial}
          onChange={e => set('isAxial', e.target.checked)}
        />
        <span>
          <strong>Heavy spinal load</strong>
          <span className="field-help">
            Tick for squats, deadlifts, RDLs and loaded standing lunges. The app then
            stops two of these landing in the first three exercises of a session.
          </span>
        </span>
      </label>

      {error && <div className="alert alert-danger mt-1">{error}</div>}

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn-ghost-sm" onClick={onCancel}>Cancel</button>
        )}
        <button type="submit" className="btn-primary">{submitLabel}</button>
      </div>
    </form>
  );
}
