import type { DesignState } from "./types";

const DB_NAME = "booth-backdrop-designer";
const STORE = "designs";
const KEY = "current";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadDesign(): Promise<DesignState | null> {
  try {
    const db = await openDb();
    const value = await new Promise<DesignState | null>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve((req.result as DesignState | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!value || value.version !== 1 || !Array.isArray(value.objects)) return null;
    return value;
  } catch {
    return null;
  }
}

export async function saveDesign(state: DesignState): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(
      {
        version: 1,
        units: state.units,
        snap: state.snap,
        objects: state.objects,
        assets: state.assets,
        selectedId: null,
        selectedFace: null,
      },
      KEY,
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearDesign(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
