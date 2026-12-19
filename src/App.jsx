import { useState, useEffect, useCallback } from 'react';
import {
  getSessions, saveSession, deleteSession, clearAllSessions,
  getAllDrafts, clearAllDrafts,
  getBlocks, getCurrentBlockNumber, startNewBlock, replaceBlocks,
  getGyms, getCurrentGymId, setCurrentGymId, addGym, renameGym, deleteGym, replaceGyms,
  getCustomExercises, addCustomExercise, updateCustomExercise, deleteCustomExercise, replaceCustomExercises
} from './db/index.js';
import { sessionsInBlock, blockOf } from './lib/blocks.js';
import { schemeOf, blockLength } from './lib/session.js';
import Dashboard from './pages/Dashboard.jsx';
import LogSession from './pages/LogSession.jsx';
import History from './pages/History.jsx';
import Gyms from './pages/Gyms.jsx';
import CustomExercises from './pages/CustomExercises.jsx';
import Progress from './pages/Progress.jsx';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [sessions, setSessions] = useState(null); // null = loading
  const [drafts, setDrafts] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [currentBlock, setCurrentBlock] = useState(1);
  const [gyms, setGyms] = useState([]);
  const [currentGym, setCurrentGym] = useState(null);
  const [customExercises, setCustomExercises] = useState([]);

  const loadAll = useCallback(async () => {
    const [data, draftData, blockData, block, gymData, gym, exerciseData] = await Promise.all([
      getSessions(), getAllDrafts(), getBlocks(), getCurrentBlockNumber(),
      getGyms(), getCurrentGymId(), getCustomExercises()
    ]);
    setSessions(data);
    setDrafts(draftData);
    setBlocks(blockData);
    setCurrentBlock(block);
    setGyms(gymData);
    setCurrentGym(gym);
    setCustomExercises(exerciseData);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Re-read drafts whenever we come back to the dashboard, so the
  // "session in progress" banner reflects what was just typed.
  useEffect(() => {
    if (page !== 'dashboard') return;
    let cancelled = false;
    getAllDrafts().then(d => { if (!cancelled) setDrafts(d); });
    return () => { cancelled = true; };
  }, [page]);

  const handleSaveSession = useCallback(async (session) => {
    await saveSession(session);
    await loadAll();
    setPage('dashboard');
  }, [loadAll]);

  const handleUpdateSession = useCallback(async (session) => {
    await saveSession(session);
    await loadAll();
  }, [loadAll]);

  const handleDeleteSession = useCallback(async (id) => {
    await deleteSession(id);
    await loadAll();
  }, [loadAll]);

  const handleChangeGym = useCallback(async (gymId) => {
    setCurrentGym(gymId);
    await setCurrentGymId(gymId);
  }, []);

  const handleAddGym = useCallback(async (name) => {
    const gym = await addGym(name);
    // First gym added becomes the one you're training at.
    if (!currentGym) await setCurrentGymId(gym.id);
    await loadAll();
  }, [currentGym, loadAll]);

  const handleRenameGym = useCallback(async (id, name) => {
    await renameGym(id, name);
    await loadAll();
  }, [loadAll]);

  const handleDeleteGym = useCallback(async (id) => {
    await deleteGym(id);
    if (currentGym === id) await setCurrentGymId(null);
    await loadAll();
  }, [currentGym, loadAll]);

  const handleAddCustomExercise = useCallback(async (values) => {
    const created = await addCustomExercise(values);
    await loadAll();
    return created;
  }, [loadAll]);

  const handleUpdateCustomExercise = useCallback(async (values) => {
    await updateCustomExercise(values);
    await loadAll();
  }, [loadAll]);

  const handleDeleteCustomExercise = useCallback(async (id) => {
    await deleteCustomExercise(id);
    await loadAll();
  }, [loadAll]);

  const handleExport = useCallback(() => {
    const blob = new Blob(
      [JSON.stringify({
        version: 4,
        exportedAt: new Date().toISOString(),
        currentBlock,
        currentGym,
        blocks,
        gyms,
        customExercises,
        sessions
      }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hypertrophy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [sessions, blocks, currentBlock, gyms, currentGym, customExercises]);

  const handleImport = useCallback(async (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed.sessions || !Array.isArray(parsed.sessions)) {
        alert('Invalid backup file — no sessions array found.');
        return;
      }
      if (!confirm(`Import ${parsed.sessions.length} sessions? This will replace all current data.`)) return;

      // Older backups predate blocks and gyms — everything in them becomes
      // Block 1 with no gym recorded, rather than being given invented values.
      const imported = parsed.sessions.map(s => ({
        ...s,
        blockNumber: s.blockNumber ?? 1,
        gymId: s.gymId ?? null
      }));
      const highest = imported.reduce((max, s) => Math.max(max, blockOf(s)), 1);
      const importedBlocks = Array.isArray(parsed.blocks) && parsed.blocks.length
        ? parsed.blocks
        : Array.from({ length: highest }, (_, i) => {
            const dates = imported.filter(s => blockOf(s) === i + 1).map(s => s.date).filter(Boolean).sort();
            return {
              number: i + 1,
              startedAt: dates[0] ?? new Date().toISOString().slice(0, 10),
              endedAt: i + 1 < highest ? (dates[dates.length - 1] ?? null) : null,
              name: null
            };
          });

      // Keep at least one gym so the picker is never empty.
      const importedGyms = Array.isArray(parsed.gyms) && parsed.gyms.length
        ? parsed.gyms
        : [{ id: 'gym-default', name: 'My Gym', createdAt: new Date().toISOString() }];
      const importedCurrentGym = parsed.currentGym ?? importedGyms[0]?.id ?? null;

      await clearAllSessions();
      await clearAllDrafts();
      for (const s of imported) await saveSession(s);
      await replaceBlocks(importedBlocks, parsed.currentBlock ?? highest);
      await replaceGyms(importedGyms, importedCurrentGym);
      await replaceCustomExercises(Array.isArray(parsed.customExercises) ? parsed.customExercises : []);
      await loadAll();
      alert('Import complete.');
    } catch {
      alert('Failed to parse backup file. Make sure it is valid JSON.');
    }
  }, [loadAll]);

  const handleStartNewBlock = useCallback(async () => {
    const done = sessionsInBlock(sessions ?? [], currentBlock).length;
    const ok = confirm(
      `Start Block ${currentBlock + 1}?\n\n` +
      `Block ${currentBlock} (${done} session${done === 1 ? '' : 's'}) will be archived and stays ` +
      `fully browsable in History. Nothing is deleted.\n\n` +
      `The new block runs Revision 3 and starts at Session 1 of ${blockLength('r3')}. ` +
      `The first session of each type is a calibration session.`
    );
    if (!ok) return;
    const name = prompt('Name this block? (optional — e.g. "Autumn 2026")', '') ?? '';
    await startNewBlock(name);
    await loadAll();
    setPage('dashboard');
  }, [sessions, currentBlock, loadAll]);

  if (sessions === null) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Loading…</p>
      </div>
    );
  }

  const blockSessions = sessionsInBlock(sessions, currentBlock);
  const thisBlock = blocks.find(b => b.number === currentBlock);
  const scheme = schemeOf(thisBlock);
  const calibrate = !!thisBlock?.calibrate;
  // Drafts are keyed on the session's position in the block (re-entry sessions
  // included), stored in the draft's sessionNumber field.
  const activeDraft = drafts.find(
    d => (d.blockNumber ?? 1) === currentBlock && d.sessionNumber === blockSessions.length + 1
  ) ?? null;

  return (
    <>
      {page === 'dashboard' && (
        <Dashboard
          sessions={sessions}
          blockSessions={blockSessions}
          blocks={blocks}
          currentBlock={currentBlock}
          gyms={gyms}
          currentGym={currentGym}
          customExercises={customExercises}
          activeDraft={activeDraft}
          scheme={scheme}
          calibrate={calibrate}
          onChangeGym={handleChangeGym}
          onManageGyms={() => setPage('gyms')}
          onManageExercises={() => setPage('exercises')}
          onStartSession={() => setPage('log')}
          onViewHistory={() => setPage('history')}
          onViewProgress={() => setPage('progress')}
          onExport={handleExport}
          onImport={handleImport}
          onStartNewBlock={handleStartNewBlock}
        />
      )}
      {page === 'log' && (
        <LogSession
          sessions={sessions}
          blockSessions={blockSessions}
          blockNumber={currentBlock}
          scheme={scheme}
          calibrate={calibrate}
          gyms={gyms}
          currentGymId={currentGym}
          customExercises={customExercises}
          onChangeGym={handleChangeGym}
          onManageGyms={() => setPage('gyms')}
          onAddCustomExercise={handleAddCustomExercise}
          onSave={handleSaveSession}
          onCancel={() => setPage('dashboard')}
        />
      )}
      {page === 'history' && (
        <History
          sessions={sessions}
          blocks={blocks}
          currentBlock={currentBlock}
          gyms={gyms}
          customExercises={customExercises}
          onDelete={handleDeleteSession}
          onUpdate={handleUpdateSession}
          onBack={() => setPage('dashboard')}
        />
      )}
      {page === 'progress' && (
        <Progress
          sessions={sessions}
          gyms={gyms}
          currentGym={currentGym}
          customExercises={customExercises}
          onBack={() => setPage('dashboard')}
        />
      )}
      {page === 'exercises' && (
        <CustomExercises
          exercises={customExercises}
          sessions={sessions}
          onAdd={handleAddCustomExercise}
          onUpdate={handleUpdateCustomExercise}
          onDelete={handleDeleteCustomExercise}
          onBack={() => setPage('dashboard')}
        />
      )}
      {page === 'gyms' && (
        <Gyms
          gyms={gyms}
          sessions={sessions}
          currentGym={currentGym}
          onAdd={handleAddGym}
          onRename={handleRenameGym}
          onDelete={handleDeleteGym}
          onSetCurrent={handleChangeGym}
          onBack={() => setPage('dashboard')}
        />
      )}
    </>
  );
}
