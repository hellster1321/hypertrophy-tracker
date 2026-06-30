import { useState, useEffect, useCallback } from 'react';
import { getSessions, saveSession, deleteSession, clearAllSessions } from './db/index.js';
import Dashboard from './pages/Dashboard.jsx';
import LogSession from './pages/LogSession.jsx';
import History from './pages/History.jsx';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [sessions, setSessions] = useState(null); // null = loading

  const loadSessions = useCallback(async () => {
    const data = await getSessions();
    setSessions(data);
  }, []);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  const handleSaveSession = useCallback(async (session) => {
    await saveSession(session);
    await loadSessions();
    setPage('dashboard');
  }, [loadSessions]);

  const handleDeleteSession = useCallback(async (id) => {
    await deleteSession(id);
    await loadSessions();
  }, [loadSessions]);

  const handleExport = useCallback(() => {
    const blob = new Blob(
      [JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), sessions }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hypertrophy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [sessions]);

  const handleImport = useCallback(async (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed.sessions || !Array.isArray(parsed.sessions)) {
        alert('Invalid backup file — no sessions array found.');
        return;
      }
      if (!confirm(`Import ${parsed.sessions.length} sessions? This will replace all current data.`)) return;
      await clearAllSessions();
      for (const s of parsed.sessions) await saveSession(s);
      await loadSessions();
      alert('Import complete.');
    } catch {
      alert('Failed to parse backup file. Make sure it is valid JSON.');
    }
  }, [loadSessions]);

  const handleResetBlock = useCallback(async () => {
    if (!confirm('Reset the entire training block? This permanently deletes all logged sessions.')) return;
    await clearAllSessions();
    await loadSessions();
    setPage('dashboard');
  }, [loadSessions]);

  if (sessions === null) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <>
      {page === 'dashboard' && (
        <Dashboard
          sessions={sessions}
          onStartSession={() => setPage('log')}
          onViewHistory={() => setPage('history')}
          onExport={handleExport}
          onImport={handleImport}
          onResetBlock={handleResetBlock}
        />
      )}
      {page === 'log' && (
        <LogSession
          sessions={sessions}
          onSave={handleSaveSession}
          onCancel={() => setPage('dashboard')}
        />
      )}
      {page === 'history' && (
        <History
          sessions={sessions}
          onDelete={handleDeleteSession}
          onBack={() => setPage('dashboard')}
        />
      )}
    </>
  );
}
