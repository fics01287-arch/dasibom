const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

export function parseVideoId(raw: string): string | null {
  let text = raw.trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
  let u: URL;
  try { u = new URL(text); } catch { return null; }
  const host = u.hostname.toLowerCase();
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (HOSTS.has(host)) {
    const [, first, second] = u.pathname.split('/');
    if (first === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(first ?? '')) id = second ?? null;
  }
  return id && ID.test(id) ? id : null;
}

/** 붙여넣은 글(공유 문구 포함)에서 영상 ID를 순서대로, 중복 없이 뽑는다. */
export function extractVideoIds(text: string): string[] {
  const found: string[] = [];
  for (const part of text.match(/(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s<>"']+/gi) ?? []) {
    const id = parseVideoId(part);
    if (id && !found.includes(id)) found.push(id);
  }
  return found;
}

export interface Meta { title: string; channel: string }
export async function fetchMeta(id: string, fetcher: typeof fetch = fetch): Promise<Meta | null> {
  try {
    const res = await fetcher(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const j = await res.json();
    return { title: String(j.title ?? ''), channel: String(j.author_name ?? '') };
  } catch { return null; }
}
