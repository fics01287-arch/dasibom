import { describe, expect, it } from 'vitest';
import { Data, HISTORY_LIMIT, Tag, Video } from '../src/model';
import { mergeData } from '../src/logic/sync';
import { exportJson, parseBackup } from '../src/logic/backup';
import { deleteTag, flatten, mergeTag } from '../src/logic/tags';

const tag = (id: string, name: string, parentId: string | null = null, updatedAt = 1, extra: Partial<Tag> = {}): Tag => ({ id, name, parentId, updatedAt, ...extra });
const video = (tagIds: string[], updatedAt = 1, extra: Partial<Video> = {}): Video => ({ id: 'aaaaaaaaaaa', title: 't', channel: 'c', memo: '', tagIds, addedAt: 1, updatedAt, ...extra });
const data = (tags: Tag[], videos: Video[] = []): Data => ({ videos, tags, history: [] });
const live = (d: Data) => d.tags.filter((t) => !t.deletedAt);
const get = (d: Data, id: string) => d.tags.find((t) => t.id === id)!;

/** 순서를 바꿔도, 다시 합쳐도 같고, 살아 있는 태그가 모두 목록에 보이는지 */
function check(a: Data, b: Data): Data {
  const m = mergeData(a, b);
  expect(mergeData(b, a)).toEqual(m);
  expect(mergeData(m, m)).toEqual(m);
  expect(mergeData(m, a)).toEqual(m);
  expect(mergeData(m, b)).toEqual(m);
  expect(flatten(m.tags).length).toBe(live(m).length);
  for (const v of m.videos) if (!v.deletedAt) for (const id of v.tagIds) expect(get(m, id)?.deletedAt).toBeUndefined();
  return m;
}

describe('동기화 합치기', () => {
  it('늦게 고친 쪽과 삭제 표시가 남는다', () => {
    const m = check(data([], [video([], 1)]), data([], [video([], 5, { deletedAt: 5 })]));
    expect(m.videos[0].deletedAt).toBe(5);
  });
  it('같은 이름 태그는 하나로 합치고 영상도 옮긴다', () => {
    const m = check(data([tag('a', '요리'), tag('x', '면', 'a')]), data([tag('b', '요리'), tag('y', '면', 'b')], [video(['b', 'y'])]));
    expect(live(m).map((t) => t.id)).toEqual(['a', 'x']);
    expect(m.videos[0].tagIds).toEqual(['a', 'x']);
  });
  it('서로 반대로 옮긴 태그가 사라지지 않는다', () => {
    const m = check(data([tag('x', 'X', 'y', 2), tag('y', 'Y')]), data([tag('x', 'X'), tag('y', 'Y', 'x', 3)]));
    expect(get(m, 'y').parentId).toBeNull();
    expect(get(m, 'x').parentId).toBe('y');
  });
  it('지운 태그 아래의 새 태그는 위로 올린다', () => {
    const base = [tag('top', '요리'), tag('mid', '한식', 'top')];
    const del = deleteTag(base, [], 'mid', 10).tags;
    const m = check(data([base[0], ...del]), data([...base, tag('new', '면', 'mid', 5)]));
    expect(get(m, 'new').parentId).toBe('top');
  });
  it('합친 태그를 다른 기기가 붙이면 대상 태그로, 지운 태그면 뗀다', () => {
    const tags = [tag('a', 'A'), tag('b', 'B'), tag('c', 'C')];
    const merged = mergeTag(tags, [], 'b', 'a', 10).tags;
    const gone = deleteTag(tags, [], 'c', 10).tags;
    const m = check(data([tags[0], ...merged, ...gone]), data(tags, [video(['b', 'c'], 20)]));
    expect(m.videos[0].tagIds).toEqual(['a']);
  });
  it('두 기기가 서로 반대로 합치면 하나가 남는다', () => {
    const tags = [tag('a', 'A'), tag('b', 'B')];
    const one = mergeTag(tags, [video(['a'])], 'a', 'b', 10);
    const two = mergeTag(tags, [video(['b'])], 'b', 'a', 11);
    const m = check(data([...one.tags, tags[1]], one.videos), data([tags[0], ...two.tags], two.videos));
    expect(live(m).map((t) => t.id)).toEqual(['a']);
    expect(m.videos[0].tagIds).toEqual(['a']);
  });
  it('검색 기록은 최근 것만 남긴다', () => {
    const log = (i: number) => ({ id: 'h' + String(i).padStart(4, '0'), steps: [], resultIds: [], at: i, updatedAt: i });
    const side = (from: number) => ({ videos: [], tags: [], history: Array.from({ length: 150 }, (_, i) => log(from + i)) });
    const m = check(side(1), side(151));
    const kept = m.history.filter((h) => !h.deletedAt);
    expect(kept.length).toBe(HISTORY_LIMIT);
    expect(Math.min(...kept.map((h) => h.at))).toBe(101);
  });
  it('mergedInto가 있는 백업을 읽는다', () => {
    const d = data([tag('a', 'A', null, 2, { deletedAt: 2, mergedInto: 'b' }), tag('b', 'B')]);
    expect(parseBackup(exportJson(d)).tags).toEqual(d.tags);
  });
  it('무작위 편집 2000쌍에서도 규칙이 지켜진다', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const side = () => data(ids.filter(() => rnd(4)).map((id) => {
      const parentId = rnd(2) ? null : ids[rnd(5)];
      const at = 1 + rnd(5);
      const gone = !rnd(4);
      return tag(id, 'n' + rnd(3), parentId === id ? null : parentId, at, gone ? { deletedAt: at, mergedInto: rnd(2) ? ids[rnd(5)] : undefined } : {});
    }), [video([ids[rnd(5)], ids[rnd(5)]], 1 + rnd(5))]);
    for (let i = 0; i < 2000; i++) check(side(), side());
  });
});
