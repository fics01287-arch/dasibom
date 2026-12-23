import { Tag, Video, alive } from '../model';

/** AI 없이 규칙으로 태그를 권한다: 제목·채널에 든 이름 > 같은 채널 > 함께 쓴 태그 > 자주·최근 사용 */
export function recommendTags(tags: Tag[], videos: Video[], info: { title?: string; channel?: string }, selected: string[], limit = 8): Tag[] {
  const list = alive(videos);
  const text = `${info.title ?? ''} ${info.channel ?? ''}`.toLowerCase();
  const score = new Map<string, number>();
  const add = (id: string, n: number) => score.set(id, (score.get(id) ?? 0) + n);
  for (const t of alive(tags)) if (t.name.length >= 2 && text.includes(t.name.toLowerCase())) add(t.id, 1000);
  const recent = [...list].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 10);
  for (const v of list) {
    for (const id of v.tagIds) {
      add(id, 1);
      if (info.channel && v.channel === info.channel) add(id, 100);
      if (selected.some((s) => s !== id && v.tagIds.includes(s))) add(id, 20);
    }
  }
  for (const v of recent) for (const id of v.tagIds) add(id, 2);
  return alive(tags)
    .filter((t) => !selected.includes(t.id) && score.has(t.id))
    .sort((a, b) => score.get(b.id)! - score.get(a.id)! || a.name.localeCompare(b.name, 'ko'))
    .slice(0, limit);
}
