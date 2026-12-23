import { ReactNode, useEffect, useRef, useState } from 'react';
import { Tag, Video, thumbUrl } from '../model';
import { childrenOf, tagPath } from '../logic/tags';

/** 휴대폰 '뒤로'와 Esc가 화면이 아니라 입력 상자를 닫게 한다(CloseWatcher 미지원 브라우저는 Esc만). */
function useCloseRequest(onClose: () => void) {
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    const Watcher = (window as unknown as { CloseWatcher?: new () => { onclose: () => void; destroy: () => void } }).CloseWatcher;
    if (Watcher) {
      const watcher = new Watcher();
      watcher.onclose = () => latest.current();
      return () => watcher.destroy();
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function Dialog({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions: ReactNode }) {
  useCloseRequest(onClose);
  return (
    <div className="backdrop">
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
        <div className="actions">{actions}</div>
      </div>
    </div>
  );
}

export function Tree({ tags, selected, onSelect, parentId = null, depth = 0, closed, toggle }: {
  tags: Tag[]; selected?: string | null; onSelect: (id: string) => void; parentId?: string | null; depth?: number; closed: Set<string>; toggle: (id: string) => void;
}) {
  const items = childrenOf(tags, parentId);
  if (!items.length) return depth ? null : <p className="sub">아직 태그가 없습니다.</p>;
  return (
    <ul className="tree">
      {items.map((t) => {
        const has = childrenOf(tags, t.id).length > 0;
        return (
          <div key={t.id}>
            <li style={{ paddingLeft: depth * 18 }}>
              <button className="toggle" disabled={!has} aria-label={closed.has(t.id) ? '펼치기' : '접기'} onClick={() => toggle(t.id)}>{has ? (closed.has(t.id) ? '▸' : '▾') : '·'}</button>
              <button className="name" aria-current={selected === t.id} onClick={() => onSelect(t.id)}>🏷 {t.name}</button>
            </li>
            {!closed.has(t.id) && <Tree {...{ tags, selected, onSelect, closed, toggle }} parentId={t.id} depth={depth + 1} />}
          </div>
        );
      })}
    </ul>
  );
}

export function useToggleSet() {
  const [set, setSet] = useState(new Set<string>());
  return [set, (id: string) => setSet((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; })] as const;
}

export function Grid({ videos, tags, onPlay, onEdit, empty }: { videos: Video[]; tags: Tag[]; onPlay: (ids: string[], at: number) => void; onEdit: (v: Video) => void; empty: string }) {
  const [limit, setLimit] = useState(100);
  if (!videos.length) return <p className="empty">{empty}</p>;
  return (
    <>
      <div className="grid">
        {videos.slice(0, limit).map((v, i) => (
          <article className="card" key={v.id}>
            <button className="thumb" aria-label={`${v.title} 재생`} onClick={() => onPlay(videos.map((x) => x.id), i)}>
              <img src={thumbUrl(v.id)} alt="" loading="lazy" />
            </button>
            <div className="info">
              <div className="title">{v.title || v.id}</div>
              <div className="sub">{v.channel}</div>
              <div className="chips">{v.tagIds.map((id) => tagPath(tags, id) && <span className="chip" key={id}>{tagPath(tags, id)}</span>)}</div>
              <div className="row"><button onClick={() => onEdit(v)}>태그·정보 고치기</button></div>
            </div>
          </article>
        ))}
      </div>
      {videos.length > limit && <p className="row"><button className="grow" onClick={() => setLimit(limit + 100)}>더 보기 ({videos.length - limit}개 남음)</button></p>}
    </>
  );
}
