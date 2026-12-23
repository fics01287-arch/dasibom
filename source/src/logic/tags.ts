import { Tag, Video, alive } from '../model';

export const byName = (a: Tag, b: Tag) => a.name.localeCompare(b.name, 'ko');
export const childrenOf = (tags: Tag[], parentId: string | null) => alive(tags).filter((t) => t.parentId === parentId).sort(byName);

/** 자신을 포함한 모든 하위 태그 ID */
export function withDescendants(tags: Tag[], id: string): Set<string> {
  const out = new Set([id]);
  const list = alive(tags);
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of list) if (t.parentId && out.has(t.parentId) && !out.has(t.id)) { out.add(t.id); grew = true; }
  }
  return out;
}

export function tagPath(tags: Tag[], id: string): string {
  const map = new Map(alive(tags).map((t) => [t.id, t]));
  const names: string[] = [];
  const seen = new Set<string>();
  for (let t = map.get(id); t && !seen.has(t.id); t = t.parentId ? map.get(t.parentId) : undefined) { seen.add(t.id); names.unshift(t.name); }
  return names.join(' › ');
}

/** 트리를 화면 순서대로 편 목록 */
export function flatten(tags: Tag[], parentId: string | null = null, depth = 0): { tag: Tag; depth: number }[] {
  return childrenOf(tags, parentId).flatMap((tag) => [{ tag, depth }, ...flatten(tags, tag.id, depth + 1)]);
}

export const findSibling = (tags: Tag[], name: string, parentId: string | null) =>
  alive(tags).find((t) => t.parentId === parentId && t.name.toLowerCase() === name.trim().toLowerCase());

export const canMove = (tags: Tag[], id: string, parentId: string | null) => parentId === null || !withDescendants(tags, id).has(parentId);

export interface TagChange { tags: Tag[]; videos: Video[] }

/** 태그 삭제: 영상은 남기고, 하위 태그는 한 단계 위로 올린다. 바뀐 항목만 돌려준다. */
export function deleteTag(tags: Tag[], videos: Video[], id: string, now: number): TagChange {
  const target = tags.find((t) => t.id === id);
  if (!target) return { tags: [], videos: [] };
  return {
    tags: [
      { ...target, deletedAt: now, updatedAt: now },
      ...alive(tags).filter((t) => t.parentId === id).map((t) => ({ ...t, parentId: target.parentId, updatedAt: now })),
    ],
    videos: videos.filter((v) => v.tagIds.includes(id)).map((v) => ({ ...v, tagIds: v.tagIds.filter((x) => x !== id), updatedAt: now })),
  };
}

/** from 태그를 into 태그에 합친다. into가 from의 하위이면 합치지 않는다. */
export function mergeTag(tags: Tag[], videos: Video[], from: string, into: string, now: number): TagChange {
  const source = tags.find((t) => t.id === from);
  if (!source || from === into || withDescendants(tags, from).has(into)) return { tags: [], videos: [] };
  return {
    tags: [
      { ...source, deletedAt: now, updatedAt: now, mergedInto: into },
      ...alive(tags).filter((t) => t.parentId === from).map((t) => ({ ...t, parentId: into, updatedAt: now })),
    ],
    videos: videos.filter((v) => v.tagIds.includes(from)).map((v) => ({ ...v, tagIds: [...new Set(v.tagIds.map((x) => (x === from ? into : x)))], updatedAt: now })),
  };
}
