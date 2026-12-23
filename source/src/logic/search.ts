import { Step, Tag, Video, alive } from '../model';
import { tagPath, withDescendants } from './tags';

const norm = (s: string) => s.normalize('NFC').toLowerCase();

export function runSearch(videos: Video[], tags: Tag[], steps: Step[]): Video[] {
  let result = alive(videos);
  const live = new Set(alive(tags).map((t) => t.id));
  const hay = new Map(result.map((v) => [v.id, norm([v.title, v.channel, v.memo, ...v.tagIds.map((id) => tagPath(tags, id))].join('\n'))]));
  for (const step of steps) {
    const words = norm(step.text).split(/\s+/).filter(Boolean);
    const groups = step.tagIds.filter((id) => live.has(id)).map((id) => withDescendants(tags, id));
    const excluded = new Set(step.excludeTagIds.flatMap((id) => [...withDescendants(tags, id)]));
    // 검색 뒤에 태그가 지워졌으면 그 태그 조건은 '맞는 영상 없음'으로 둔다(전체가 나오지 않게).
    const lost = step.tagIds.length - groups.length;
    result = result.filter((v) => {
      if (!words.every((w) => hay.get(v.id)!.includes(w))) return false;
      if (v.tagIds.some((id) => excluded.has(id))) return false;
      if (!step.tagIds.length) return true;
      const hit = (g: Set<string>) => v.tagIds.some((id) => g.has(id));
      return step.mode === 'all' ? lost === 0 && groups.every(hit) : groups.some(hit);
    });
  }
  return result.sort((a, b) => b.addedAt - a.addedAt);
}

export function describeStep(tags: Tag[], s: Step): string {
  const name = (id: string) => tagPath(tags, id) || '(삭제된 태그)';
  const parts: string[] = [];
  if (s.text.trim()) parts.push(`"${s.text.trim()}"`);
  if (s.tagIds.length) parts.push(s.tagIds.map(name).join(s.mode === 'all' ? ' + ' : ' 또는 '));
  if (s.excludeTagIds.length) parts.push('제외: ' + s.excludeTagIds.map(name).join(', '));
  return parts.join(' · ');
}
