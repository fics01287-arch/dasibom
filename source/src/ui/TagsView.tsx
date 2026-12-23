import { useState } from 'react';
import { Tag, Video, emptyStep } from '../model';
import { canMove, findSibling, flatten, tagPath } from '../logic/tags';
import { runSearch } from '../logic/search';
import { Dialog, Grid, Tree, useToggleSet } from './common';

type Action = 'new' | 'rename' | 'move' | 'merge' | 'delete';
const TITLE: Record<Action, string> = { new: '새 태그', rename: '이름 바꾸기', move: '옮기기', merge: '합치기', delete: '태그 삭제' };

export interface TagOps {
  create: (name: string, parentId: string | null) => Promise<string>;
  update: (tag: Tag, patch: Partial<Tag>) => Promise<void>;
  merge: (from: string, into: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export function TagsView({ tags, videos, tagId, onSelect, ops, onPlay, onEdit }: {
  tags: Tag[]; videos: Video[]; tagId: string | null; onSelect: (id: string | null) => void; ops: TagOps;
  onPlay: (ids: string[], at: number) => void; onEdit: (v: Video) => void;
}) {
  const [closed, toggle] = useToggleSet();
  const [action, setAction] = useState<Action | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const tag = tags.find((t) => t.id === tagId && !t.deletedAt);
  const list = tag ? runSearch(videos, tags, [{ ...emptyStep(), tagIds: [tag.id] }]) : [];
  const start = (a: Action) => { setAction(a); setError(''); setValue(a === 'rename' ? tag!.name : a === 'move' ? tag!.parentId ?? '' : ''); };
  const targets = tag ? flatten(tags).filter((f) => f.tag.id !== tag.id && canMove(tags, tag.id, f.tag.id)) : [];

  async function confirm() {
    if (action === 'new' || action === 'rename') {
      const name = value.trim();
      const parent = action === 'new' ? tag?.id ?? null : tag!.parentId;
      if (!name) return setError('이름을 입력하십시오.');
      const same = findSibling(tags, name, parent);
      if (same && same.id !== (action === 'rename' ? tag!.id : '')) return setError('같은 위치에 같은 이름의 태그가 있습니다.');
      if (action === 'new') onSelect(await ops.create(name, parent)); else await ops.update(tag!, { name });
    } else if (action === 'move') {
      if (findSibling(tags, tag!.name, value || null) && (value || null) !== tag!.parentId) return setError('옮길 위치에 같은 이름의 태그가 있습니다. 합치기를 쓰십시오.');
      await ops.update(tag!, { parentId: value || null });
    } else if (action === 'merge') {
      if (!value) return setError('합칠 태그를 고르십시오.');
      await ops.merge(tag!.id, value); onSelect(value);
    } else { await ops.remove(tag!.id); onSelect(null); }
    setAction(null);
  }

  return (
    <>
      <div className="panel">
        <Tree tags={tags} selected={tagId} onSelect={onSelect} closed={closed} toggle={toggle} />
        <div className="row">
          <button onClick={() => start('new')}>＋ {tag ? '하위 태그' : '새 태그'}</button>
          {tag && <>
            <button onClick={() => onSelect(null)}>선택 해제</button>
            <button onClick={() => start('rename')}>이름 바꾸기</button>
            <button onClick={() => start('move')}>옮기기</button>
            <button onClick={() => start('merge')}>합치기</button>
            <button className="danger" onClick={() => start('delete')}>삭제</button>
          </>}
        </div>
      </div>
      {tag ? <><b>{tagPath(tags, tag.id)}</b> <span className="sub">{list.length}개</span>
        <Grid key={tag.id} videos={list} tags={tags} onPlay={onPlay} onEdit={onEdit} empty="이 태그의 영상이 없습니다." /></>
        : <p className="empty">태그를 누르면 영상 목록이 나옵니다.</p>}
      {action && (
        <Dialog title={TITLE[action]} onClose={() => setAction(null)} actions={<>
          <button onClick={() => setAction(null)}>취소</button>
          <button className={action === 'delete' ? 'danger' : 'primary'} onClick={() => void confirm()}>{action === 'delete' ? '삭제' : '확인'}</button>
        </>}>
          {(action === 'new' || action === 'rename') && <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} aria-label="태그 이름"
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && void confirm()} />}
          {(action === 'move' || action === 'merge') && (
            <select value={value} onChange={(e) => setValue(e.target.value)} aria-label="대상 태그">
              <option value="">{action === 'move' ? '맨 위로' : '합칠 태그 고르기'}</option>
              {targets.map((f) => <option key={f.tag.id} value={f.tag.id}>{tagPath(tags, f.tag.id)}</option>)}
            </select>
          )}
          {action === 'merge' && <p className="sub">‘{tag!.name}’의 영상과 하위 태그가 고른 태그로 옮겨지고 ‘{tag!.name}’은 없어집니다. 되돌릴 수 없습니다.</p>}
          {action === 'delete' && <p>‘{tag!.name}’ 태그를 삭제할까요? 영상은 남고, 하위 태그는 한 단계 위로 올라갑니다.</p>}
          {error && <p className="sub" role="alert">{error}</p>}
        </Dialog>
      )}
    </>
  );
}
