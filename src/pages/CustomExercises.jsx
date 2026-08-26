import { useState } from 'react';
import ExerciseForm from './ExerciseForm.jsx';

export default function CustomExercises({ exercises: allExercises, sessions, onAdd, onUpdate, onDelete, onBack }) {
  const exercises = allExercises.filter(e => !e.archived);
  const archivedCount = allExercises.length - exercises.length;
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const usageCount = id =>
    sessions.filter(s => s.exercises?.some(e => e.exerciseId === id)).length;

  async function handleAdd(values) {
    if (exercises.some(e => e.name.toLowerCase() === values.name.toLowerCase())) {
      alert('You already have an exercise with that name.');
      return;
    }
    await onAdd(values);
    setAdding(false);
  }

  async function handleUpdate(values) {
    await onUpdate(values);
    setEditingId(null);
  }

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h1 className="header-title">My Exercises</h1>
        <span style={{ width: 64 }} />
      </header>

      <main className="history-main">
        <p className="page-intro">
          Exercises you add here can be picked in any session in place of a built-in
          one. They progress exactly like a built-in exercise, using the rep range
          you set.
        </p>

        {adding ? (
          <section className="card">
            <h2 className="card-title">New exercise</h2>
            <ExerciseForm
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add exercise"
            />
          </section>
        ) : (
          <button className="btn-primary btn-large" onClick={() => setAdding(true)}>
            + Add an exercise
          </button>
        )}

        {exercises.map(ex => {
          const used = usageCount(ex.id);
          if (editingId === ex.id) {
            return (
              <section key={ex.id} className="card">
                <h2 className="card-title">Edit {ex.name}</h2>
                <ExerciseForm
                  initial={ex}
                  onSubmit={handleUpdate}
                  onCancel={() => setEditingId(null)}
                />
              </section>
            );
          }
          return (
            <section key={ex.id} className="card gym-card">
              <div className="gym-card-head">
                <div>
                  <div className="gym-name">{ex.name}</div>
                  <div className="gym-meta">
                    {ex.repLow}–{ex.repHigh} reps · {ex.isUpper ? 'Upper' : 'Lower'} body
                    {ex.isAxial ? ' · heavy spinal load' : ''}
                  </div>
                  <div className="gym-meta">
                    {used === 0 ? 'Not used yet' : `Used in ${used} session${used === 1 ? '' : 's'}`}
                  </div>
                </div>
              </div>
              <div className="gym-card-actions">
                <button className="btn-ghost-sm" onClick={() => setEditingId(ex.id)}>Edit</button>
                <button
                  className="btn-ghost-sm danger"
                  onClick={() => {
                    const msg = used > 0
                      ? `Remove ${ex.name} from your list?

It will stop being offered in sessions, but the ${used} session${used === 1 ? '' : 's'} that used it ${used === 1 ? 'keeps its' : 'keep their'} logged sets and ${used === 1 ? 'still shows' : 'still show'} its name in History.`
                      : `Remove ${ex.name}? It has never been used, so it will be deleted outright.`;
                    if (confirm(msg)) onDelete(ex.id);
                  }}
                >
                  Remove
                </button>
              </div>
            </section>
          );
        })}

        {exercises.length === 0 && !adding && (
          <p className="empty-state">No custom exercises yet.</p>
        )}

        {archivedCount > 0 && (
          <p className="archive-note">
            {archivedCount} removed exercise{archivedCount === 1 ? '' : 's'} still named in your
            History, so past sessions stay readable.
          </p>
        )}
      </main>
    </div>
  );
}
