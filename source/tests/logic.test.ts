import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Step, Tag, Video, emptyStep } from '../src/model';
import { extractVideoIds, fetchMeta, parseVideoId } from '../src/logic/youtube';
import { canMove, deleteTag, mergeTag, tagPath, withDescendants } from '../src/logic/tags';
import { describeStep, runSearch } from '../src/logic/search';
import { recommendTags } from '../src/logic/recommend';
import { exportJson, newer, parseBackup } from '../src/logic/backup';
import { loadAll, save } from '../src/store';

const tag = (id: string, name: string, parentId: string | null = null): Tag => ({ id, name, parentId, updatedAt: 1 });
const video = (id: string, title: string, tagIds: string[], extra: Partial<Video> = {}): Video => ({ id: id.padEnd(11, '_'), title, channel: 'ch', memo: '', tagIds, addedAt: 1, updatedAt: 1, ...extra });
const tags = [tag('cook', '요리'), tag('kor', '한식', 'cook'), tag('noodle', '면', 'kor'), tag('travel', '여행')];
const videos = [video('a', '김치 칼국수 만들기', ['noodle'], { addedAt: 3 }), video('b', '제주 여행 맛집', ['travel', 'kor'], { addedAt: 2 }), video('c', 'Pasta Basics', ['cook'], { addedAt: 1, memo: '주말에' })];
const step = (p: Partial<Step>): Step => ({ ...emptyStep(), ...p });
const titles = (steps: Step[]) => runSearch(videos, tags, steps).map((v) => v.id[0]);

describe('유튜브 주소', () => {
  it('여러 주소 형식에서 ID를 읽는다', () => {
    const id = 'aqz-KE-bpKQ';
    for (const u of [`https://www.youtube.com/watch?v=${id}&t=3`, `youtu.be/${id}?si=x`, `https://youtube.com/shorts/${id}`, `https://m.youtube.com/live/${id}`, `https://www.youtube.com/embed/${id}`]) expect(parseVideoId(u)).toBe(id);
  });
  it('유튜브가 아니거나 잘못된 주소는 거절한다', () => {
    for (const u of ['https://evil.com/watch?v=aqz-KE-bpKQ', 'https://youtube.com.evil.com/watch?v=aqz-KE-bpKQ', 'https://youtu.be/short', 'javascript:alert(1)', '']) expect(parseVideoId(u)).toBeNull();
  });
  it('공유 문구와 여러 줄에서 중복 없이 뽑는다', () => {
    expect(extractVideoIds('이거 봐 https://youtu.be/aqz-KE-bpKQ?si=1\nhttps://www.youtube.com/watch?v=aqz-KE-bpKQ\nyoutu.be/dQw4w9WgXcQ')).toEqual(['aqz-KE-bpKQ', 'dQw4w9WgXcQ']);
  });
  it('정보를 못 받으면 null', async () => {
    expect(await fetchMeta('aqz-KE-bpKQ', async () => new Response('', { status: 404 }))).toBeNull();
    expect(await fetchMeta('aqz-KE-bpKQ', async () => { throw new Error('offline'); })).toBeNull();
    expect(await fetchMeta('aqz-KE-bpKQ', async () => Response.json({ title: 't', author_name: 'c' }))).toEqual({ title: 't', channel: 'c' });
  });
});

describe('태그', () => {
  it('하위 태그와 경로', () => {
    expect([...withDescendants(tags, 'cook')].sort()).toEqual(['cook', 'kor', 'noodle']);
    expect(tagPath(tags, 'noodle')).toBe('요리 › 한식 › 면');
  });
  it('자기 하위로는 옮길 수 없다', () => {
    expect(canMove(tags, 'cook', 'noodle')).toBe(false);
    expect(canMove(tags, 'noodle', 'travel')).toBe(true);
    expect(mergeTag(tags, videos, 'cook', 'noodle', 9).tags).toEqual([]);
  });
  it('삭제하면 영상은 남고 하위 태그는 위로 올라간다', () => {
    const c = deleteTag(tags, videos, 'kor', 9);
    expect(c.tags.find((t) => t.id === 'noodle')!.parentId).toBe('cook');
    expect(c.videos.map((v) => v.tagIds)).toEqual([['travel']]);
    expect(c.videos[0].deletedAt).toBeUndefined();
  });
  it('합치면 영상의 태그가 바뀌고 중복되지 않는다', () => {
    expect(mergeTag(tags, videos, 'travel', 'kor', 9).videos[0].tagIds).toEqual(['kor']);
  });
});

describe('검색', () => {
  it('여러 단어는 모두 포함, 메모·태그 이름도 찾는다', () => {
    expect(titles([step({ text: '칼국수 김치' })])).toEqual(['a']);
    expect(titles([step({ text: '주말' })])).toEqual(['c']);
    expect(titles([step({ text: '한식' })])).toEqual(['a', 'b']);
  });
  it('태그 모두/하나라도/제외, 하위 태그 포함', () => {
    expect(titles([step({ tagIds: ['cook'] })])).toEqual(['a', 'b', 'c']);
    expect(titles([step({ tagIds: ['cook', 'travel'] })])).toEqual(['b']);
    expect(titles([step({ tagIds: ['noodle', 'travel'], mode: 'any' })])).toEqual(['a', 'b']);
    expect(titles([step({ tagIds: ['cook'], excludeTagIds: ['travel'] })])).toEqual(['a', 'c']);
  });
  it('결과 내 검색은 단계가 쌓인다', () => {
    expect(titles([step({ tagIds: ['cook'] }), step({ text: '제주' })])).toEqual(['b']);
  });
  it('지워진 태그 조건은 전체를 돌려주지 않는다', () => {
    expect(titles([step({ tagIds: ['gone'] })])).toEqual([]);
    expect(describeStep(tags, step({ tagIds: ['gone'] }))).toBe('(삭제된 태그)');
  });
});

describe('권장 태그', () => {
  it('제목에 든 태그를 가장 먼저, 고른 태그는 빼고 권한다', () => {
    expect(recommendTags(tags, videos, { title: '여행 영상' }, [])[0].id).toBe('travel');
    expect(recommendTags(tags, videos, {}, ['travel']).map((t) => t.id)[0]).toBe('kor');
  });
});

describe('백업·저장', () => {
  it('내보낸 것을 다시 읽고, 늦게 고친 쪽을 남긴다', () => {
    const data = { videos, tags, history: [] };
    expect(parseBackup(exportJson(data))).toEqual(data);
    expect(() => parseBackup('{"app":"other"}')).toThrow();
    expect(() => parseBackup(exportJson({ ...data, videos: [{ id: 'x' } as Video] }))).toThrow();
    expect(newer([{ id: '1', updatedAt: 5 }], [{ id: '1', updatedAt: 3 }, { id: '2', updatedAt: 1 }])).toEqual([{ id: '2', updatedAt: 1 }]);
  });
  it('IndexedDB에 저장하고 다시 읽는다', async () => {
    await save({ videos, tags });
    await save({ videos: [{ ...videos[0], title: '고침' }] });
    const d = await loadAll();
    expect(d.videos).toHaveLength(3);
    expect(d.videos.find((v) => v.id === videos[0].id)!.title).toBe('고침');
    expect(d.tags).toHaveLength(4);
  });
});
