export interface Video {
  id: string; // 유튜브 영상 ID
  title: string;
  channel: string;
  memo: string;
  tagIds: string[];
  addedAt: number;
  updatedAt: number;
  deletedAt?: number;
}
export interface Tag { id: string; name: string; parentId: string | null; updatedAt: number; deletedAt?: number; mergedInto?: string }
/** 검색 한 단계. 단계를 쌓으면 '결과 내 검색'이 된다. */
export interface Step { text: string; tagIds: string[]; mode: 'all' | 'any'; excludeTagIds: string[] }
export interface SearchLog { id: string; steps: Step[]; resultIds: string[]; at: number; updatedAt: number; deletedAt?: number }
export interface Data { videos: Video[]; tags: Tag[]; history: SearchLog[] }

export const HISTORY_LIMIT = 200;
export const emptyStep = (): Step => ({ text: '', tagIds: [], mode: 'all', excludeTagIds: [] });
export const isEmptyStep = (s: Step) => !s.text.trim() && !s.tagIds.length && !s.excludeTagIds.length;
export const alive = <T extends { deletedAt?: number }>(list: T[]) => list.filter((x) => !x.deletedAt);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
