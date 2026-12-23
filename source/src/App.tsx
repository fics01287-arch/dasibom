import { useCallback, useEffect, useRef, useState } from 'react';
import { Data, HISTORY_LIMIT, SearchLog, Step, Tag, Video, alive, emptyStep, newId } from './model';
import { fetchMeta } from './logic/youtube';
import { deleteTag, findSibling, mergeTag } from './logic/tags';
import { runSearch } from './logic/search';
import { newer, parseBackup } from './logic/backup';
import { syncOnce } from './logic/drive';
import { loadAll, save } from './store';
import { Route, useNav } from './nav';
import { Dialog, Grid, Tree, useToggleSet } from './ui/common';
import { AddDialog, EditDialog } from './ui/VideoDialogs';
import { Player } from './ui/Player';
import { TagOps, TagsView } from './ui/TagsView';
import { SearchView } from './ui/SearchView';
import { HistoryView } from './ui/HistoryView';
import { SettingsView } from './ui/SettingsView';

const upsert = <T extends { id: string }>(list: T[], items: T[] = []) => {
  const map = new Map(list.map((x) => [x.id, x]));
  for (const x of items) map.set(x.id, x);
  return [...map.values()];
};
const TABS = [['library', '📚', '보관함'], ['tags', '🏷', '태그'], ['search', '🔍', '검색'], ['history', '🕘', '기록']] as const;

/** 안드로이드 '공유'로 열렸으면 넘어온 주소를 꺼낸다. */
function sharedText(): string | null {
  const q = new URLSearchParams(location.search);
  const text = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join('\n');
  return text || null;
}
const shared = sharedText();

export function App() {
  const nav = useNav();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState('');
  const [adding, setAdding] = useState<string | null>(shared);
  const [editing, setEditing] = useState<Video | null>(null);
  const [removing, setRemoving] = useState<Video | null>(null);
  const [toast, setToast] = useState('');
  const [closed, toggle] = useToggleSet();
  const ref = useRef<Data>({ videos: [], tags: [], history: [] });

  useEffect(() => {
    loadAll().then((d) => { ref.current = d; setData(d); }).catch(() => setFailed('저장 공간을 열지 못했습니다. 시크릿 창이거나 브라우저 저장이 막혀 있을 수 있습니다.'));
    navigator.storage?.persist?.().catch(() => {});
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); } }, [toast]);

  /** 저장에 성공한 뒤에만 화면에 반영한다. */
  const commit = useCallback(async (changes: Partial<Data>) => {
    try { await save(changes); } catch (e) { setToast('저장하지 못했습니다. 저장 공간을 확인하십시오.'); throw e; }
    const c = ref.current;
    ref.current = { videos: upsert(c.videos, changes.videos), tags: upsert(c.tags, changes.tags), history: upsert(c.history, changes.history) };
    setData(ref.current);
  }, []);

  if (failed) return <p className="empty">{failed}</p>;
  if (!data) return <p className="empty">불러오는 중…</p>;
  const { videos, tags, history: logs } = data;
  const { route, play } = nav;

  const createTag = async (name: string, parentId: string | null) => {
    const same = findSibling(ref.current.tags, name, parentId);
    if (same) return same.id;
    const tag: Tag = { id: newId(), name: name.trim(), parentId, updatedAt: Date.now() };
    await commit({ tags: [tag] });
    return tag.id;
  };
  const ops: TagOps = {
    create: createTag,
    update: (tag, patch) => commit({ tags: [{ ...tag, ...patch, updatedAt: Date.now() }] }),
    merge: (from, into) => commit(mergeTag(ref.current.tags, ref.current.videos, from, into, Date.now())),
    remove: (id) => commit(deleteTag(ref.current.tags, ref.current.videos, id, Date.now())),
  };

  const addVideos = async (ids: string[], tagIds: string[], memo: string) => {
    const now = Date.now();
    const items = await Promise.all(ids.map(async (id, i): Promise<Video> => {
      const old = ref.current.videos.find((v) => v.id === id);
      if (old && !old.deletedAt) return { ...old, tagIds: [...new Set([...old.tagIds, ...tagIds])], memo: old.memo || memo, updatedAt: now };
      const meta = await fetchMeta(id);
      return { id, title: meta?.title ?? old?.title ?? '', channel: meta?.channel ?? old?.channel ?? '', memo, tagIds, addedAt: now - i, updatedAt: now };
    }));
    await commit({ videos: items });
    setAdding(null);
    setToast(items.some((v) => !v.title) ? '담았습니다. 제목을 못 가져온 영상은 직접 입력할 수 있습니다.' : `${items.length}개를 담았습니다.`);
  };

  const runAndLog = (steps: Step[]) => {
    const now = Date.now();
    const resultIds = runSearch(ref.current.videos, ref.current.tags, steps).map((v) => v.id);
    const log: SearchLog = { id: newId(), steps, resultIds, at: now, updatedAt: now };
    const extra = alive(ref.current.history).sort((a, b) => b.at - a.at).slice(HISTORY_LIMIT - 1).map((h) => ({ ...h, deletedAt: now, updatedAt: now }));
    void commit({ history: [log, ...extra] });
    nav.push({ view: 'search', steps });
  };

  const importFile = async (file: File) => {
    const theirs = parseBackup(await file.text());
    const changes = { videos: newer(ref.current.videos, theirs.videos), tags: newer(ref.current.tags, theirs.tags), history: newer(ref.current.history, theirs.history) };
    await commit(changes);
    return `가져왔습니다: 영상 ${changes.videos.length} · 태그 ${changes.tags.length} · 기록 ${changes.history.length}`;
  };

  const go = (view: (typeof TABS)[number][0] | 'settings') => {
    const next: Route = view === 'library' ? { view, filter: 'all' } : view === 'tags' ? { view, tagId: null } : view === 'search' ? { view, steps: [] } : { view };
    nav.push(next);
  };
  const onPlay = (ids: string[], at: number) => nav.push(route, { ids, at });
  const playing = play && videos.find((v) => v.id === play.ids[play.at] && !v.deletedAt);
  const title = route.view === 'settings' ? '설정' : TABS.find((t) => t[0] === route.view)![2];
  const tabs = <nav className="tabs">{TABS.map(([view, icon, label]) => <button key={view} aria-current={route.view === view ? 'page' : undefined} onClick={() => go(view)}><span aria-hidden="true">{icon}</span><span>{label}</span></button>)}</nav>;

  let body;
  if (route.view === 'library') {
    const all = runSearch(videos, tags, [emptyStep()]);
    const liveTags = new Set(alive(tags).map((t) => t.id));
    const list = route.filter === 'inbox' ? all.filter((v) => !v.tagIds.some((id) => liveTags.has(id))) : route.filter === 'recent' ? all.slice(0, 20) : all;
    body = <>
      <div className="chips">
        {([['all', '전체'], ['recent', '최근 담음'], ['inbox', '태그 없음']] as const).map(([filter, label]) =>
          <button className="chip" key={filter} data-on={route.filter === filter ? 'in' : undefined} onClick={() => nav.push({ view: 'library', filter })}>{label}</button>)}
        <span className="sub">{list.length}개</span>
      </div>
      <Grid key={route.filter} videos={list} tags={tags} onPlay={onPlay} onEdit={setEditing} empty={all.length ? '해당하는 영상이 없습니다.' : '‘＋ 담기’를 눌러 유튜브 주소를 붙여넣으십시오.'} />
    </>;
  } else if (route.view === 'tags') {
    body = <TagsView tags={tags} videos={videos} tagId={route.tagId} onSelect={(tagId) => nav.push({ view: 'tags', tagId })} ops={ops} onPlay={onPlay} onEdit={setEditing} />;
  } else if (route.view === 'search') {
    body = <SearchView tags={tags} videos={videos} steps={route.steps} snapshot={route.snapshot} onSearch={runAndLog}
      onSteps={(steps) => nav.push({ view: 'search', steps })} onPlay={onPlay} onEdit={setEditing} />;
  } else if (route.view === 'history') {
    body = <HistoryView history={logs} tags={tags}
      onOpen={(log, then) => (then ? nav.push({ view: 'search', steps: log.steps, snapshot: log.resultIds }) : runAndLog(log.steps))}
      onDelete={(ids) => commit({ history: ref.current.history.filter((h) => ids.includes(h.id)).map((h) => ({ ...h, deletedAt: Date.now(), updatedAt: Date.now() })) })} />;
  } else body = <SettingsView data={data} onImport={importFile}
    onSync={(token) => syncOnce({ token, getLocal: () => ref.current, saveLocal: commit })} />;

  return (
    <>
      <header className="top">
        <button aria-label="맨 처음" title="맨 처음" disabled={!nav.canBack} onClick={nav.first}>⏮</button>
        <button aria-label="뒤로" title="뒤로" disabled={!nav.canBack} onClick={nav.back}>◀</button>
        <button aria-label="앞으로" title="앞으로" disabled={!nav.canForward} onClick={nav.forward}>▶</button>
        <button aria-label="맨 뒤" title="맨 뒤" disabled={!nav.canForward} onClick={nav.last}>⏭</button>
        <h1>{title}</h1>
        <button aria-label="설정" onClick={() => go('settings')}>⚙</button>
      </header>
      <div className="layout">
        <aside className="side">
          {tabs}
          <Tree tags={tags} selected={route.view === 'tags' ? route.tagId : null} onSelect={(tagId) => nav.push({ view: 'tags', tagId })} closed={closed} toggle={toggle} />
        </aside>
        <main>{body}</main>
      </div>
      <div className="phone-only">{tabs}</div>
      <button className="primary fab" onClick={() => setAdding('')}>＋ 담기</button>
      {play && playing && <Player video={playing} tags={tags} at={play.at} total={play.ids.length}
        onGo={(at) => nav.replace({ play: { ids: play.ids, at } })} onClose={nav.back} onEdit={setEditing} />}
      {adding !== null && <AddDialog initial={adding} tags={tags} videos={videos} createTag={createTag} onClose={() => setAdding(null)} onAdd={addVideos} />}
      {editing && <EditDialog key={editing.id} video={editing} tags={tags} videos={videos} createTag={createTag} onClose={() => setEditing(null)}
        onSave={async (v) => { await commit({ videos: [{ ...v, updatedAt: Date.now() }] }); setEditing(null); }} onDelete={setRemoving} />}
      {removing && (
        <Dialog title="영상 삭제" onClose={() => setRemoving(null)} actions={<>
          <button onClick={() => setRemoving(null)}>취소</button>
          <button className="danger" onClick={async () => {
            const now = Date.now();
            await commit({ videos: [{ ...removing, deletedAt: now, updatedAt: now }] });
            setRemoving(null); setEditing(null);
            if (play) nav.back();
          }}>삭제</button>
        </>}>
          <p>‘{removing.title || removing.id}’ 영상을 목록에서 삭제할까요? 유튜브의 영상은 그대로입니다.</p>
        </Dialog>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
