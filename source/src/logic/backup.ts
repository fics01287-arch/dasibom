import { Data, SearchLog, Step, Tag, Video } from '../model';

const APP = 'dasibom';
export const exportJson = (data: Data, now = Date.now()) => JSON.stringify({ app: APP, schema: 1, developer: '산들바람', exportedAt: new Date(now).toISOString(), ...data }, null, 1);

const str = (x: unknown): x is string => typeof x === 'string';
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const strs = (x: unknown): x is string[] => Array.isArray(x) && x.every(str);
const optNum = (x: unknown) => x === undefined || num(x);
const isVideo = (v: any): v is Video => !!v && str(v.id) && /^[A-Za-z0-9_-]{11}$/.test(v.id) && str(v.title) && str(v.channel) && str(v.memo) && strs(v.tagIds) && num(v.addedAt) && num(v.updatedAt) && optNum(v.deletedAt);
const isTag = (t: any): t is Tag => !!t && str(t.id) && str(t.name) && (t.parentId === null || str(t.parentId)) && num(t.updatedAt) && optNum(t.deletedAt) && (t.mergedInto === undefined || str(t.mergedInto));
const isStep = (s: any): s is Step => !!s && str(s.text) && strs(s.tagIds) && (s.mode === 'all' || s.mode === 'any') && strs(s.excludeTagIds);
const isLog = (h: any): h is SearchLog => !!h && str(h.id) && Array.isArray(h.steps) && h.steps.every(isStep) && strs(h.resultIds) && num(h.at) && num(h.updatedAt) && optNum(h.deletedAt);

export function parseBackup(text: string): Data {
  let j: any;
  try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('백업 파일을 읽을 수 없습니다(JSON 형식이 아닙니다).'); }
  if (j?.app !== APP || j.schema !== 1) throw new Error('다시봄 백업 파일이 아닙니다.');
  if (![j.videos, j.tags, j.history].every(Array.isArray) || !j.videos.every(isVideo) || !j.tags.every(isTag) || !j.history.every(isLog))
    throw new Error('백업 파일 내용이 손상되었습니다. 아무것도 바꾸지 않았습니다.');
  return { videos: j.videos, tags: j.tags, history: j.history };
}

/** 같은 ID는 수정 시각이 늦은 쪽을 남긴다(삭제 표시 포함). 바뀔 항목만 돌려준다. */
export function newer<T extends { id: string; updatedAt: number }>(mine: T[], theirs: T[]): T[] {
  const map = new Map(mine.map((x) => [x.id, x]));
  return theirs.filter((x) => !map.has(x.id) || x.updatedAt > map.get(x.id)!.updatedAt);
}
