import { describe, expect, it } from 'vitest';
import { Data, Tag, Video } from '../src/model';
import { changed, mergeData } from '../src/logic/sync';

const tag = (id: string, name: string, parentId: string | null = null, updatedAt = 1): Tag => ({ id, name, parentId, updatedAt });
const video: Video = { id: 'v__________', title: 't', channel: 'c', memo: '', tagIds: ['b'], addedAt: 1, updatedAt: 1 };
const data = (tags: Tag[], videos: Video[] = []): Data => ({ videos, tags, history: [] });
const apply = (local: Data, file: Data) => {
  const c = changed(local, mergeData(local, file));
  const up = <T extends { id: string }>(a: T[], b: T[]) => [...new Map([...a, ...b].map((x) => [x.id, x])).values()];
  return { videos: up(local.videos, c.videos), tags: up(local.tags, c.tags), history: up(local.history, c.history) };
};

describe('백업 가져오기', () => {
  it('같은 이름 태그를 하나로 합치고 영상의 태그를 옮긴다', () => {
    const r = apply(data([tag('a', '음악')]), data([tag('b', '음악')], [video]));
    expect(r.tags.filter((t) => !t.deletedAt).map((t) => t.id)).toEqual(['a']);
    expect(r.videos[0].tagIds).toEqual(['a']);
  });
  it('서로의 아래로 옮긴 태그가 목록에서 사라지지 않는다', () => {
    const r = apply(data([tag('x', 'X', 'y', 3), tag('y', 'Y')]), data([tag('x', 'X'), tag('y', 'Y', 'x', 2)]));
    expect(r.tags.filter((t) => !t.deletedAt && t.parentId === null)).toHaveLength(1);
  });
  it('같은 자료를 다시 가져오면 바뀌는 것이 없다', () => {
    const d = data([tag('a', '음악')], [{ ...video, tagIds: ['a'] }]);
    expect(changed(d, mergeData(d, d))).toEqual(data([]));
  });
});
