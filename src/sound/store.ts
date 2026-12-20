import type { Profile } from './profile';

export interface Stored {
  schema: 1;
  model: string;
  name: string;
  kind: 'bell' | 'kettle';
  profile: Profile;
}

const DATABASE = 'signsense-sounds-v1';
const STORE = 'profiles';
const KEY = 'current';
const DIMENSIONS = 1024;
export {CURRENT_MODEL} from './model-id';

function validVector(value: unknown): value is Float32Array {
  if (!(value instanceof Float32Array) || value.length !== DIMENSIONS) return false;
  let squared = 0;
  for (const item of value) {
    if (!Number.isFinite(item)) return false;
    squared += item * item;
  }
  return Number.isFinite(squared) && Math.abs(Math.sqrt(squared) - 1) <= 0.001;
}

function validStored(value: unknown): value is Stored {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<Stored>;
  const p = record.profile;
  return record.schema === 1 && typeof record.model === 'string' && record.model.length > 0 &&
    typeof record.name === 'string' && record.name.trim().length > 0 &&
    (record.kind === 'bell' || record.kind === 'kettle') && !!p &&
    validVector(p.center) && validVector(p.background) && Number.isFinite(p.threshold) &&
    p.threshold >= 0 && p.threshold <= 1;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DATABASE, 1);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open sound profile store'));
    request.onblocked = () => reject(new Error('Sound profile store upgrade is blocked'));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Sound profile operation failed'));
  });
}

export async function save(value: Stored): Promise<void> {
  if (!validStored(value)) throw new Error('Invalid sound profile');
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({
      schema: 1,
      model: value.model,
      name: value.name,
      kind: value.kind,
      profile: {
        center: value.profile.center.slice(),
        background: value.profile.background.slice(),
        threshold: value.profile.threshold,
      },
    }, KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Could not save sound profile'));
      tx.onabort = () => reject(tx.error ?? new Error('Sound profile save was aborted'));
    });
  } finally {
    db.close();
  }
}

export async function load(model: string): Promise<Stored | null> {
  if (typeof model !== 'string' || model.length === 0) return null;
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, 'readonly');
    const value = await requestResult(tx.objectStore(STORE).get(KEY)) as unknown;
    if (!validStored(value) || value.model !== model) return null;
    return {
      schema: 1,
      model: value.model,
      name: value.name,
      kind: value.kind,
      profile: {
        center: value.profile.center.slice(),
        background: value.profile.background.slice(),
        threshold: value.profile.threshold,
      },
    };
  } finally {
    db.close();
  }
}

export async function forget(): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Could not delete sound profile'));
      tx.onabort = () => reject(tx.error ?? new Error('Sound profile deletion was aborted'));
    });
  } finally {
    db.close();
  }
}
