export interface Entry {
  name: string;
  thumbnail: string;
  width: number;
  height: number;
  bytes: number;
  video: boolean;
  comparison?: boolean;
  audio?: boolean;
}

export interface Capture extends Entry {
  blob: Blob;
}

// Keep thumbnails separately so opening the library never reads all video blobs.
async function transaction<T>(mode: IDBTransactionMode, run: (meta: IDBObjectStore, files: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("fogsight-library", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("meta");
      req.result.createObjectStore("files");
    };
    req.onsuccess = () => {req.result.onversionchange=()=>req.result.close();resolve(req.result)};
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(["meta", "files"], mode);
      tx.onabort = () => reject(tx.error);
      try {
        const request = run(tx.objectStore("meta"), tx.objectStore("files"));
        tx.oncomplete = () => resolve(request.result);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

export const entries = () => transaction<Entry[]>("readonly", meta => meta.getAll()).then(list => list.reverse());
export const readFile = (name: string) => transaction<Blob>("readonly", (_, files) => files.get(name));
export async function save({blob, ...entry}: Capture) {
  // Recheck quota immediately before writing. The transaction also detects
  // concurrent writes, private browsing restrictions and quota exhaustion.
  const estimate=await navigator.storage?.estimate?.().catch(()=>undefined);
  if (estimate?.quota && estimate.usage!==undefined && estimate.quota-estimate.usage<blob.size) {
    throw new DOMException("Not enough local space","QuotaExceededError");
  }
  return transaction("readwrite", (meta, files) => {
    files.add(blob, entry.name);
    return meta.add(entry, entry.name);
  });
}
export function remove(names: string[]) {
  return transaction("readwrite", (meta, files) => {
    for (const name of names) {
      meta.delete(name);
      files.delete(name);
    }
    return meta.count();
  });
}
