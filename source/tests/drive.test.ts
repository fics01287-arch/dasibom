import { describe, expect, it } from 'vitest';
import { Data, Tag, Video } from '../src/model';
import { AuthError, syncOnce } from '../src/logic/drive';
import { exportJson, parseBackup } from '../src/logic/backup';

const tag = (id: string, name: string): Tag => ({ id, name, parentId: null, updatedAt: 1 });
const video = (id: string, updatedAt = 1, extra: Partial<Video> = {}): Video => ({ id: id.padEnd(11, '_'), title: 't', channel: 'c', memo: '', tagIds: [], addedAt: 1, updatedAt, ...extra });
const empty = (): Data => ({ videos: [], tags: [], history: [] });

function fakeDrive(initial: Record<string, string> = {}) {
  const files = new Map(Object.entries(initial));
  const log: string[] = [];
  const fetcher = (async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const method = init.method ?? 'GET';
    log.push(method);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    if (method === 'GET' && url.pathname === '/drive/v3/files') {
      expect(url.searchParams.get('spaces')).toBe('appDataFolder');
      const ids = [...files.keys()];
      const at = Number(url.searchParams.get('pageToken') ?? 0);
      return Response.json({ files: ids.slice(at, at + 1).map((id) => ({ id })), ...(at + 1 < ids.length ? { nextPageToken: String(at + 1) } : {}) });
    }
    const id = url.pathname.split('/').pop()!;
    if (method === 'GET') return new Response(files.get(id));
    if (method === 'PATCH') files.set(id, init.body as string);
    else {
      const parts = (init.body as string).split('\r\n\r\n');
      expect(parts[1]).toContain('"parents":["appDataFolder"]');
      files.set('f' + files.size, parts[2].split('\r\n--')[0]);
    }
    return Response.json({});
  }) as typeof fetch;
  return { files, log, fetcher };
}

function device(start: Data) {
  let data = start;
  let saves = 0;
  const upsert = <T extends { id: string }>(list: T[], next: T[]) => [...new Map([...list, ...next].map((x) => [x.id, x])).values()];
  return {
    get data() { return data; },
    get saves() { return saves; },
    sync: (drive: { fetcher: typeof fetch }) => syncOnce({
      token: 'tok', fetcher: drive.fetcher, getLocal: () => data,
      saveLocal: async (c) => { saves++; data = { videos: upsert(data.videos, c.videos), tags: upsert(data.tags, c.tags), history: upsert(data.history, c.history) }; },
    }),
  };
}

describe('드라이브 동기화', () => {
  it('처음에는 파일을 만들고, 바뀐 것이 없으면 다시 올리지 않는다', async () => {
    const drive = fakeDrive();
    const pc = device({ ...empty(), videos: [video('a')] });
    expect(await pc.sync(drive)).toEqual({ received: 0, uploaded: true, extraFiles: 0 });
    expect(await pc.sync(drive)).toEqual({ received: 0, uploaded: false, extraFiles: 0 });
    expect(drive.files.size).toBe(1);
  });
  it('두 기기가 같은 내용에 이른다(삭제 전파 포함)', async () => {
    const drive = fakeDrive();
    const pc = device({ ...empty(), videos: [video('a')], tags: [tag('t1', '요리')] });
    const phone = device({ ...empty(), videos: [video('a', 9, { deletedAt: 9 }), video('b', 1, { tagIds: ['t2'] })], tags: [tag('t2', '요리')] });
    await pc.sync(drive);
    await phone.sync(drive);
    await pc.sync(drive);
    const sorted = (d: Data) => [d.videos, d.tags].map((l: { id: string }[]) => [...l].sort((x, y) => (x.id < y.id ? -1 : 1)));
    expect(sorted(pc.data)).toEqual(sorted(phone.data));
    expect(pc.data.videos.find((v) => v.id[0] === 'a')!.deletedAt).toBe(9);
    expect(pc.data.videos.find((v) => v.id[0] === 'b')!.tagIds).toEqual(['t1']);
    expect((await phone.sync(drive)).uploaded).toBe(false);
  });
  it('파일이 손상됐으면 저장도 덮어쓰기도 하지 않는다', async () => {
    const drive = fakeDrive({ f0: '{"app":"dasibom","schema":1' });
    const pc = device({ ...empty(), videos: [video('a')] });
    await expect(pc.sync(drive)).rejects.toThrow('백업 파일');
    expect(pc.saves).toBe(0);
    expect(drive.log).toEqual(['GET', 'GET']);
  });
  it('로그인 만료는 따로 알린다', async () => {
    const pc = device(empty());
    await expect(pc.sync({ fetcher: (async () => new Response('', { status: 401 })) as typeof fetch })).rejects.toBeInstanceOf(AuthError);
    expect(pc.saves).toBe(0);
  });
  it('기기 저장이 실패하면 올리지 않는다', async () => {
    const drive = fakeDrive({ f0: exportJson({ ...empty(), videos: [video('b')] }) });
    await expect(syncOnce({ token: 'tok', fetcher: drive.fetcher, getLocal: empty, saveLocal: async () => { throw new Error('full'); } })).rejects.toThrow('full');
    expect(drive.log).toEqual(['GET', 'GET']);
  });
  it('파일이 2개면 모두 합쳐 첫 파일만 갱신하고 남긴다', async () => {
    const second = exportJson({ ...empty(), videos: [video('b')] });
    const drive = fakeDrive({ f0: exportJson({ ...empty(), videos: [video('a')] }), f1: second });
    const pc = device(empty());
    expect(await pc.sync(drive)).toEqual({ received: 2, uploaded: true, extraFiles: 1 });
    expect(parseBackup(drive.files.get('f0')!).videos.length).toBe(2);
    expect(drive.files.get('f1')).toBe(second);
  });
});
