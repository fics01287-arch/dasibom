import { Data } from './model';

const DB = 'dasibom-db'; // 같은 github.io 주소의 다른 앱과 겹치지 않는 이름
const STORES = ['videos', 'tags', 'history'] as const;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { for (const s of STORES) req.result.createObjectStore(s, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAll(): Promise<Data> {
  const db = await open();
  const tx = db.transaction(STORES, 'readonly');
  const all = (s: string) => new Promise<any[]>((ok, no) => { const r = tx.objectStore(s).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const [videos, tags, history] = await Promise.all(STORES.map(all));
  db.close();
  return { videos, tags, history };
}

/** 여러 저장소의 변경을 한 번에(전부 성공하거나 전부 취소) 저장한다. */
export async function save(changes: Partial<Data>): Promise<void> {
  const db = await open();
  await new Promise<void>((ok, no) => {
    const tx = db.transaction(STORES, 'readwrite');
    for (const s of STORES) for (const item of changes[s] ?? []) tx.objectStore(s).put(item);
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error);
  });
  db.close();
}
