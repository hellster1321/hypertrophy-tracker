import { useState } from 'react';

export default function Gyms({ gyms, sessions, currentGym, onAdd, onRename, onDelete, onSetCurrent, onBack }) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const countFor = id => sessions.filter(s => s.gymId === id).length;
  const untagged = sessions.filter(s => s.gymId == null).length;

  async function handleAdd(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (gyms.some(g => g.name.toLowerCase() === name.toLowerCase())) {
      alert('You already have a gym with that name.');
      return;
    }
    await onAdd(name);
    setNewName('');
  }

  async function handleSaveEdit(id) {
    const name = editName.trim();
    if (!name) return;
    await onRename(id, name);
    setEditingId(null);
  }

  return (
    <div className="page">
      <header className="app-header">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h1 className="header-title">My Gyms</h1>
        <span style={{ width: 64 }} />
      </header>

      <main className="history-main">
        <p className="page-intro">
          Sessions are tagged with the gym you trained at. Loads and progression
          advice are compared gym-by-gym, so a heavier machine at one place is
          never read as you getting stronger or weaker.
        </p>

        <form className="card gym-add-form" onSubmit={handleAdd}>
          <label className="note-label" htmlFor="new-gym">Add a gym</label>
          <div className="gym-add-row">
            <input
              id="new-gym"
              className="text-input"
              type="text"
              placeholder="e.g. PureGym Holborn"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              autoComplete="off"
            />
            <button className="btn-primary" type="submit" disabled={!newName.trim()}>Add</button>
          </div>
        </form>

        {gyms.map(gym => {
          const count = countFor(gym.id);
          const isCurrent = gym.id === currentGym;
          const isEditing = editingId === gym.id;
          return (
            <section key={gym.id} className="card gym-card">
              {isEditing ? (
                <div className="gym-add-row">
                  <input
                    className="text-input"
                    type="text"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    autoFocus
                  />
                  <button className="btn-primary" onClick={() => handleSaveEdit(gym.id)}>Save</button>
                </div>
              ) : (
                <>
                  <div className="gym-card-head">
                    <div>
                      <div className="gym-name">
                        {gym.name}
                        {isCurrent && <span className="gym-current-tag">current</span>}
                      </div>
                      <div className="gym-meta">
                        {count} session{count === 1 ? '' : 's'} logged here
                      </div>
                    </div>
                    {!isCurrent && (
                      <button className="btn-ghost-sm" onClick={() => onSetCurrent(gym.id)}>
                        Set current
                      </button>
                    )}
                  </div>
                  <div className="gym-card-actions">
                    <button
                      className="btn-ghost-sm"
                      onClick={() => { setEditingId(gym.id); setEditName(gym.name); }}
                    >
                      Rename
                    </button>
                    <button
                      className="btn-ghost-sm danger"
                      onClick={() => {
                        const msg = count > 0
                          ? `Remove ${gym.name}? Its ${count} logged session${count === 1 ? '' : 's'} are kept — they will just show as "gym not recorded".`
                          : `Remove ${gym.name}?`;
                        if (confirm(msg)) onDelete(gym.id);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </>
              )}
            </section>
          );
        })}

        {gyms.length === 0 && (
          <p className="empty-state">No gyms yet — add one above.</p>
        )}

        {untagged > 0 && (
          <p className="archive-note">
            {untagged} session{untagged === 1 ? '' : 's'} logged before gyms existed have no
            gym recorded. You can tag them individually in History.
          </p>
        )}
      </main>
    </div>
  );
}
