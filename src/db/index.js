import { openDB } from 'idb';

const DB_NAME = 'hypertrophy-tracker';
const DB_VERSION = 1;
const STORE = 'sessions';

function getDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    }
  });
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
