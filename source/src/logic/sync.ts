/**
 * 두 기기의 자료를 합친다. 어느 쪽에서 합쳐도 같은 결과가 나와야 한다.
 * 정리하며 바꾼 항목은 수정 시각을 1 올려, 예전 사본이 되돌리지 못하게 한다.
 */
import { Data, HISTORY_LIMIT, SearchLog, Tag, Video } from '../model';

type Item = { id: string; updatedAt: number };
const byId = (a: Item, b: Item) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** 항목 순서와 무관한 비교용 문자열 */
const canon = (x: object) => JSON.stringify(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));

function union<T extends Item>(a: T[], b: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const x of [...a, ...b]) {
    const old = map.get(x.id);
    if (!old || x.updatedAt > old.updatedAt || (x.updatedAt === old.updatedAt && canon(x) > canon(old))) map.set(x.id, x);
  }
  return map;
}

/** 합쳐진 태그를 따라가 살아 있는 대상을 찾는다. 없으면 undefined. */
function mergeTarget(map: Map<string, Tag>, id: string): Tag | undefined {
  const seen = new Set<string>();
  let t = map.get(id);
  while (t?.deletedAt && t.mergedInto && !seen.has(t.id)) { seen.add(t.id); t = map.get(t.mergedInto); }
  return t && !t.deletedAt ? t : undefined;
}

const change = (map: Map<string, Tag>, t: Tag, patch: Partial<Tag>) => map.set(t.id, { ...t, ...patch, updatedAt: t.updatedAt + 1 });

/** 서로 합쳐 둘 다 사라진 태그는 ID가 앞서는 하나를 되살린다. */
function reviveMergeLoops(map: Map<string, Tag>) {
  for (const start of [...map.values()].sort(byId)) {
    const path: string[] = [];
    let t = map.get(start.id);
    while (t?.deletedAt && t.mergedInto && !path.includes(t.id)) { path.push(t.id); t = map.get(t.mergedInto); }
    if (!t?.deletedAt || !path.includes(t.id)) continue;
    const loop = path.slice(path.indexOf(t.id)).map((id) => map.get(id)!);
    const keep = [...loop].sort(byId)[0];
    change(map, keep, { deletedAt: undefined, mergedInto: undefined, updatedAt: keep.updatedAt });
  }
}

/** 상위 태그가 지워졌으면 합쳐진 대상, 아니면 살아 있는 윗단계(없으면 맨 위)로 옮긴다. */
function fixParents(map: Map<string, Tag>): boolean {
  let changed = false;
  for (const t of [...map.values()].sort(byId)) {
    if (t.deletedAt || t.parentId === null) continue;
    let parent: string | null = t.parentId;
    const seen = new Set<string>();
    while (parent !== null && !seen.has(parent)) {
      seen.add(parent);
      const p: Tag | undefined = map.get(parent);
      if (p && !p.deletedAt) break;
      parent = mergeTarget(map, parent)?.id ?? p?.parentId ?? null;
    }
    if (parent !== null && (!map.get(parent) || map.get(parent)!.deletedAt)) parent = null;
    if (parent !== t.parentId) { change(map, t, { parentId: parent }); changed = true; }
  }
  return changed;
}

/** 순환(X→Y→X)은 가장 늦게 옮긴 태그를 맨 위로 올려 푼다. */
function breakCycles(map: Map<string, Tag>): boolean {
  let changed = false;
  for (const start of [...map.values()].sort(byId)) {
    const path: string[] = [];
    let t = map.get(start.id);
    while (t && !t.deletedAt && !path.includes(t.id)) { path.push(t.id); t = t.parentId === null ? undefined : map.get(t.parentId); }
    if (!t || t.deletedAt) continue;
    const loop = path.slice(path.indexOf(t.id)).map((id) => map.get(id)!);
    const last = loop.sort((a, b) => b.updatedAt - a.updatedAt || byId(b, a))[0];
    change(map, last, { parentId: null });
    changed = true;
  }
  return changed;
}

/** 같은 위치의 같은 이름 태그는 ID가 앞서는 쪽으로 합친다. 하나 합칠 때마다 다시 검사한다. */
function mergeSameNames(map: Map<string, Tag>): boolean {
  const first = new Map<string, Tag>();
  for (const t of [...map.values()].sort(byId)) {
    if (t.deletedAt) continue;
    const key = JSON.stringify([t.parentId, t.name.trim().toLowerCase()]);
    const keep = first.get(key);
    if (!keep) { first.set(key, t); continue; }
    change(map, t, { deletedAt: t.updatedAt + 1, mergedInto: keep.id });
    return true;
  }
  return false;
}

function fixVideo(map: Map<string, Tag>, v: Video): Video {
  if (v.deletedAt) return v;
  const tagIds = [...new Set(v.tagIds.flatMap((id) => {
    const t = map.get(id);
    if (!t || !t.deletedAt) return [id];
    const target = mergeTarget(map, id);
    return target ? [target.id] : [];
  }))];
  return canon(tagIds) === canon(v.tagIds) ? v : { ...v, tagIds, updatedAt: v.updatedAt + 1 };
}

function trimHistory(logs: SearchLog[]): SearchLog[] {
  const over = new Set(logs.filter((h) => !h.deletedAt).sort((a, b) => b.at - a.at || byId(a, b)).slice(HISTORY_LIMIT).map((h) => h.id));
  return logs.map((h) => (over.has(h.id) ? { ...h, deletedAt: h.updatedAt + 1, updatedAt: h.updatedAt + 1 } : h));
}

export function mergeData(a: Data, b: Data): Data {
  const tags = union(a.tags, b.tags);
  reviveMergeLoops(tags);
  while (fixParents(tags) || breakCycles(tags) || mergeSameNames(tags));
  return {
    videos: [...union(a.videos, b.videos).values()].sort(byId).map((v) => fixVideo(tags, v)),
    tags: [...tags.values()].sort(byId),
    history: trimHistory([...union(a.history, b.history).values()].sort(byId)),
  };
}

/** 키 순서와 항목 순서가 달라도 같은 내용이면 같은 문자열 */
export const canonDeep = (x: unknown): string =>
  Array.isArray(x) ? `[${x.map(canonDeep).join(',')}]`
  : x && typeof x === 'object' ? `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${canonDeep(v)}`).join(',')}}`
  : JSON.stringify(x);
/** merged 중에서 local에 없거나 달라진 항목 */
export function changed(local: Data, merged: Data): Data {
  const pick = <T extends { id: string }>(mine: T[], next: T[]) => {
    const map = new Map(mine.map((x) => [x.id, canonDeep(x)]));
    return next.filter((x) => map.get(x.id) !== canonDeep(x));
  };
  return { videos: pick(local.videos, merged.videos), tags: pick(local.tags, merged.tags), history: pick(local.history, merged.history) };
}

