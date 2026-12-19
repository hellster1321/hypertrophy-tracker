import { openDB } from 'idb';

const DB_NAME = 'hypertrophy-tracker';
// v1: sessions store
// v2: + drafts store (in-progress sessions autosaved while logging)
// v3: + blocks and meta stores; every session now belongs to a numbered block
// v4: + gyms store; sessions can be tagged with the gym they were trained at
// v5: + exercises store; user-created exercises usable anywhere a built-in is
const DB_VERSION = 5;
const STORE = 'sessions';
const DRAFTS = 'drafts';
const BLOCKS = 'blocks';
const META = 'meta';
const GYMS = 'gyms';
const EXERCISES = 'exercises';

// One shared connection for the whole app. Reopening per operation left a pile
// of connections behind, any one of which could block a future version upgrade.
let dbPromise = null;

function getDB() {
  if (dbPromise) return dbPromise;
  dbPromise = openDB(DB_NAME, DB_VERSION, {
    // oldVersion tells us what the browser already has, so each step is additive.
    // Existing session records are migrated in place, never dropped or recreated.
    async upgrade(db, oldVersion, newVersion, tx) {
      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        }
      }

      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains(DRAFTS)) {
          db.createObjectStore(DRAFTS, { keyPath: 'id' });
        }
      }

      if (oldVersion < 3) {
        if (!db.objectStoreNames.contains(BLOCKS)) {
          db.createObjectStore(BLOCKS, { keyPath: 'number' });
        }
        if (!db.objectStoreNames.contains(META)) {
          db.createObjectStore(META, { keyPath: 'key' });
        }

        // Everything logged before blocks existed becomes Block 1.
        const sessionStore = tx.objectStore(STORE);
        const existing = await sessionStore.getAll();
        for (const s of existing) {
          if (s.blockNumber == null) {
            await sessionStore.put({ ...s, blockNumber: 1 });
          }
        }

        // Draft keys gain a block prefix, since session numbers restart each block.
        const draftStore = tx.objectStore(DRAFTS);
        const oldDrafts = await draftStore.getAll();
        for (const d of oldDrafts) {
          const migrated = { ...d, blockNumber: 1, id: `b1s${d.sessionNumber}` };
          if (migrated.id !== d.id) await draftStore.delete(d.id);
          await draftStore.put(migrated);
        }

        const dates = existing.map(s => s.date).filter(Boolean).sort();
        await tx.objectStore(BLOCKS).put({
          number: 1,
          startedAt: dates[0] ?? new Date().toISOString().slice(0, 10),
          endedAt: null
        });
        await tx.objectStore(META).put({ key: 'currentBlock', value: 1 });
      }

      if (oldVersion < 4) {
        if (!db.objectStoreNames.contains(GYMS)) {
          db.createObjectStore(GYMS, { keyPath: 'id' });
        }
        // Start with one gym so there is something to select straight away.
        // Sessions logged before gyms existed keep gymId undefined — we don't
        // invent a location for training we have no record of.
        const gymStore = tx.objectStore(GYMS);
        const existingGyms = await gymStore.getAll();
        if (existingGyms.length === 0) {
          const id = 'gym-default';
          await gymStore.put({ id, name: 'My Gym', createdAt: new Date().toISOString() });
          await tx.objectStore(META).put({ key: 'currentGym', value: id });
        }
      }

      if (oldVersion < 5) {
        if (!db.objectStoreNames.contains(EXERCISES)) {
          db.createObjectStore(EXERCISES, { keyPath: 'id' });
        }
      }
    },

    // Another tab (or an app update) wants to upgrade the schema — let go of
    // our connection so it can, and reopen lazily on the next operation.
    blocking() {
      const stale = dbPromise;
      dbPromise = null;
      stale?.then(db => db.close()).catch(() => {});
    },

    terminated() {
      dbPromise = null;
    }
  });
  return dbPromise;
}

export async function getSessions() {
  const db = await getDB();
  return db.getAll(STORE);
}

export async function saveSession(session) {
  const db = await getDB();
  return db.put(STORE, session);
}

export async function deleteSession(id) {
  const db = await getDB();
  return db.delete(STORE, id);
}

export async function clearAllSessions() {
  const db = await getDB();
  return db.clear(STORE);
}

/* ---------- Blocks ---------- */

export async function getBlocks() {
  const db = await getDB();
  const blocks = await db.getAll(BLOCKS);
  return blocks.sort((a, b) => a.number - b.number);
}

export async function getCurrentBlockNumber() {
  const db = await getDB();
  const row = await db.get(META, 'currentBlock');
  return row?.value ?? 1;
}

/**
 * Archives the current block and opens the next one. Nothing is deleted —
 * previous sessions keep their blockNumber and stay browsable in History.
 */
export async function startNewBlock(name, { scheme = 'r3', calibrate = true } = {}) {
  const db = await getDB();
  const current = await getCurrentBlockNumber();
  // Local date, not UTC (UTC dates Brisbane mornings as the previous day).
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentRecord = await db.get(BLOCKS, current);

  const tx = db.transaction([BLOCKS, META], 'readwrite');
  await tx.objectStore(BLOCKS).put({
    number: current,
    startedAt: currentRecord?.startedAt ?? today,
    endedAt: today,
    name: currentRecord?.name ?? null
  });
  const next = current + 1;
  // New blocks run Revision 3 ('r3'). A block opened on a new program
  // calibrates: the first session of each type sets the baseline at RIR 3.
  // Older blocks keep their own scheme ('b24', or none = original 36-session).
  await tx.objectStore(BLOCKS).put({
    number: next,
    startedAt: today,
    endedAt: null,
    name: name?.trim() || null,
    scheme,
    ...(calibrate ? { calibrate: true } : {})
  });
  await tx.objectStore(META).put({ key: 'currentBlock', value: next });
  await tx.done;
  return next;
}

export async function renameBlock(number, name) {
  const db = await getDB();
  const record = await db.get(BLOCKS, number);
  if (!record) return;
  return db.put(BLOCKS, { ...record, name: name?.trim() || null });
}

export async function replaceBlocks(blocks, currentBlock) {
  const db = await getDB();
  const tx = db.transaction([BLOCKS, META], 'readwrite');
  await tx.objectStore(BLOCKS).clear();
  for (const b of blocks) await tx.objectStore(BLOCKS).put(b);
  await tx.objectStore(META).put({ key: 'currentBlock', value: currentBlock });
  await tx.done;
}

/* ---------- Gyms ---------- */

export async function getGyms() {
  const db = await getDB();
  const gyms = await db.getAll(GYMS);
  return gyms.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCurrentGymId() {
  const db = await getDB();
  const row = await db.get(META, 'currentGym');
  return row?.value ?? null;
}

export async function setCurrentGymId(gymId) {
  const db = await getDB();
  return db.put(META, { key: 'currentGym', value: gymId ?? null });
}

export async function addGym(name) {
  const db = await getDB();
  const gym = {
    id: `gym-${crypto.randomUUID()}`,
    name: name.trim(),
    createdAt: new Date().toISOString()
  };
  await db.put(GYMS, gym);
  return gym;
}

export async function renameGym(id, name) {
  const db = await getDB();
  const gym = await db.get(GYMS, id);
  if (!gym) return;
  return db.put(GYMS, { ...gym, name: name.trim() });
}

/**
 * Removes a gym. Sessions logged there keep their history — their gymId is
 * cleared so they read as "gym not recorded" rather than vanishing.
 */
export async function deleteGym(id) {
  const db = await getDB();
  const affected = (await db.getAll(STORE)).filter(s => s.gymId === id);
  const tx = db.transaction([GYMS, STORE], 'readwrite');
  await tx.objectStore(GYMS).delete(id);
  for (const s of affected) {
    await tx.objectStore(STORE).put({ ...s, gymId: null });
  }
  await tx.done;
  return affected.length;
}

export async function replaceGyms(gyms, currentGym) {
  const db = await getDB();
  const tx = db.transaction([GYMS, META], 'readwrite');
  await tx.objectStore(GYMS).clear();
  for (const g of gyms) await tx.objectStore(GYMS).put(g);
  await tx.objectStore(META).put({ key: 'currentGym', value: currentGym ?? null });
  await tx.done;
}

/* ---------- Custom exercises ---------- */

export async function getCustomExercises() {
  const db = await getDB();
  const list = await db.getAll(EXERCISES);
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export async function addCustomExercise(exercise) {
  const db = await getDB();
  const record = {
    id: `custom-${crypto.randomUUID()}`,
    name: exercise.name.trim(),
    repLow: Number(exercise.repLow),
    repHigh: Number(exercise.repHigh),
    isUpper: !!exercise.isUpper,
    isAxial: !!exercise.isAxial,
    isCustom: true,
    createdAt: new Date().toISOString()
  };
  await db.put(EXERCISES, record);
  return record;
}

export async function updateCustomExercise(exercise) {
  const db = await getDB();
  const existing = await db.get(EXERCISES, exercise.id);
  if (!existing) return;
  return db.put(EXERCISES, {
    ...existing,
    name: exercise.name.trim(),
    repLow: Number(exercise.repLow),
    repHigh: Number(exercise.repHigh),
    isUpper: !!exercise.isUpper,
    isAxial: !!exercise.isAxial
  });
}

/**
 * Removes a custom exercise from the pickable list.
 *
 * If it was never used, it is deleted outright. If sessions already logged it,
 * the record is kept but archived: pickers stop offering it, while History can
 * still show its name instead of a meaningless id.
 *
 * Returns 'deleted' or 'archived' so the UI can say which happened.
 */
export async function deleteCustomExercise(id) {
  const db = await getDB();
  const used = (await db.getAll(STORE)).some(
    s => s.exercises?.some(e => e.exerciseId === id)
  );
  if (!used) {
    await db.delete(EXERCISES, id);
    return 'deleted';
  }
  const existing = await db.get(EXERCISES, id);
  if (existing) await db.put(EXERCISES, { ...existing, archived: true });
  return 'archived';
}

export async function replaceCustomExercises(list) {
  const db = await getDB();
  const tx = db.transaction(EXERCISES, 'readwrite');
  await tx.store.clear();
  for (const e of list) await tx.store.put(e);
  await tx.done;
}

/* ---------- Drafts: in-progress sessions, autosaved on every keystroke ---------- */

// One draft per block + session number, so re-opening a session always finds
// its own draft and a new block never inherits the last block's leftovers.
export function draftId(blockNumber, sessionNumber) {
  return `b${blockNumber}s${sessionNumber}`;
}

export async function getDraft(blockNumber, sessionNumber) {
  const db = await getDB();
  return db.get(DRAFTS, draftId(blockNumber, sessionNumber));
}

export async function getAllDrafts() {
  const db = await getDB();
  return db.getAll(DRAFTS);
}

export async function saveDraft(draft) {
  const db = await getDB();
  return db.put(DRAFTS, draft);
}

export async function deleteDraft(blockNumber, sessionNumber) {
  const db = await getDB();
  return db.delete(DRAFTS, draftId(blockNumber, sessionNumber));
}

// Called after a real save: drop that session's draft and any older leftovers
// in the same block, so a stale draft can never resurface later.
export async function clearDraftsUpTo(blockNumber, sessionNumber) {
  const db = await getDB();
  const all = await db.getAll(DRAFTS);
  const tx = db.transaction(DRAFTS, 'readwrite');
  const doomed = all.filter(d =>
    (d.blockNumber ?? 1) < blockNumber ||
    ((d.blockNumber ?? 1) === blockNumber && (d.sessionNumber ?? 0) <= sessionNumber)
  );
  await Promise.all([...doomed.map(d => tx.store.delete(d.id)), tx.done]);
}

export async function clearAllDrafts() {
  const db = await getDB();
  return db.clear(DRAFTS);
}
