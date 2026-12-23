/**
 * 구글 드라이브 앱 전용 폴더의 파일 1개로 동기화한다(docs/동기화_설계.md 3절).
 * 순서: 내려받기 → 검사 → 합치기·정리 → 기기 저장 → 올리기. 어느 단계가 실패해도 다음 단계로 가지 않는다.
 */
import { Data } from '../model';
import { exportJson, parseBackup } from './backup';
import { canonDeep as canon, changed, mergeData } from './sync';

export const FILE_NAME = 'dasibom-sync.json';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

export class AuthError extends Error {}

export interface SyncDeps {
  token: string;
  fetcher?: typeof fetch;
  /** 내려받기가 끝난 뒤에 부른다. 그 사이의 편집도 합쳐진다. */
  getLocal: () => Data;
  saveLocal: (changes: Data) => Promise<void>;
}
export interface SyncResult { received: number; uploaded: boolean; extraFiles: number }

const KINDS = ['videos', 'tags', 'history'] as const;
const sameData = (a: Data, b: Data) => KINDS.every((k) => canon([...a[k]].sort((x, y) => (x.id < y.id ? -1 : 1))) === canon([...b[k]].sort((x, y) => (x.id < y.id ? -1 : 1))));

export async function syncOnce({ token, fetcher = fetch, getLocal, saveLocal }: SyncDeps): Promise<SyncResult> {
  const call = async (url: string, init: RequestInit = {}) => {
    let res: Response;
    try {
      res = await fetcher(url, { ...init, cache: 'no-store', headers: { ...init.headers, Authorization: `Bearer ${token}` } });
    } catch { throw new Error('인터넷에 연결할 수 없습니다.'); }
    if (res.status === 401) throw new AuthError('구글 로그인이 만료되었습니다. 다시 눌러 주십시오.');
    if (!res.ok) throw new Error(`구글 드라이브 요청이 실패했습니다(${res.status}).`);
    return res;
  };

  const ids: string[] = [];
  let page = '';
  do {
    const q = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${FILE_NAME}' and trashed=false`, fields: 'nextPageToken,files(id)', pageSize: '100' });
    if (page) q.set('pageToken', page);
    const j: any = await (await call(`${API}?${q}`)).json();
    ids.push(...j.files.map((f: { id: string }) => f.id));
    page = j.nextPageToken ?? '';
  } while (page);
  ids.sort();

  const remote: Data[] = [];
  for (const id of ids) remote.push(parseBackup(await (await call(`${API}/${encodeURIComponent(id)}?alt=media`)).text()));

  const local = getLocal();
  const merged = remote.reduce(mergeData, mergeData(local, local));
  const changes = changed(local, merged);
  const received = KINDS.reduce((n, k) => n + changes[k].length, 0);
  if (received) await saveLocal(changes);

  if (remote.length && sameData(remote[0], merged)) return { received, uploaded: false, extraFiles: ids.length - 1 };
  const body = exportJson(merged);
  if (ids.length) {
    await call(`${UPLOAD}/${encodeURIComponent(ids[0])}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
  } else {
    const sep = 'dasibom-boundary';
    const part = (json: string) => `--${sep}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${json}\r\n`;
    await call(`${UPLOAD}?uploadType=multipart`, {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${sep}` },
      body: part(JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'] })) + part(body) + `--${sep}--`,
    });
  }
  return { received, uploaded: true, extraFiles: Math.max(0, ids.length - 1) };
}
