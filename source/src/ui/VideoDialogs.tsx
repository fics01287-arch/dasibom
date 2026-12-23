import { ComponentProps, useState } from 'react';
import { Video, thumbUrl } from '../model';
import { extractVideoIds } from '../logic/youtube';
import { Dialog } from './common';
import { TagPicker } from './TagPicker';

type PickerProps = Pick<ComponentProps<typeof TagPicker>, 'tags' | 'videos' | 'createTag'>;

export function AddDialog({ initial, onClose, onAdd, ...picker }: PickerProps & {
  initial: string; onClose: () => void; onAdd: (ids: string[], tagIds: string[], memo: string) => Promise<void>;
}) {
  const [text, setText] = useState(initial);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const ids = extractVideoIds(text);
  const dup = picker.videos.filter((v) => !v.deletedAt && ids.includes(v.id));
  const fresh = ids.length - dup.length;

  return (
    <Dialog title="영상 담기" onClose={onClose} actions={<>
      <button onClick={onClose}>닫기</button>
      <button className="primary" disabled={!ids.length || busy} onClick={async () => { setBusy(true); try { await onAdd(ids, tagIds, memo); } finally { setBusy(false); } }}>
        {busy ? '담는 중…' : fresh ? `${fresh}개 담기` : dup.length ? '태그 더하기' : '담기'}
      </button>
    </>}>
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="유튜브 주소를 붙여넣기 (여러 줄 가능)" aria-label="유튜브 주소" autoFocus={!initial} />
      {text.trim() && !ids.length && <p className="sub">유튜브 영상 주소를 찾지 못했습니다.</p>}
      {ids.length > 0 && <div className="row">{ids.slice(0, 4).map((id) => <img key={id} src={thumbUrl(id)} alt="" width={96} height={54} style={{ objectFit: 'cover', borderRadius: 6 }} />)}<span className="sub">{ids.length}개 인식</span></div>}
      {dup.length > 0 && <p className="sub">이미 담은 영상 {dup.length}개는 다시 담지 않고, 고른 태그만 더합니다: {dup.map((v) => v.title || v.id).join(', ')}</p>}
      <TagPicker {...picker} info={{ title: text }} selected={tagIds} onChange={setTagIds} />
      <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (선택)" aria-label="메모" />
    </Dialog>
  );
}

export function EditDialog({ video, onClose, onSave, onDelete, ...picker }: PickerProps & {
  video: Video; onClose: () => void; onSave: (v: Video) => Promise<void>; onDelete: (v: Video) => void;
}) {
  const [draft, setDraft] = useState(video);
  const set = (patch: Partial<Video>) => setDraft((d) => ({ ...d, ...patch }));
  return (
    <Dialog title="태그·정보 고치기" onClose={onClose} actions={<>
      <button className="danger" onClick={() => onDelete(video)}>영상 삭제</button>
      <span className="grow" />
      <button onClick={onClose}>닫기</button>
      <button className="primary" onClick={() => void onSave(draft)}>저장</button>
    </>}>
      <label>제목<input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label>채널<input value={draft.channel} onChange={(e) => set({ channel: e.target.value })} /></label>
      <TagPicker {...picker} info={draft} selected={draft.tagIds} onChange={(tagIds) => set({ tagIds })} />
      <label>메모<input value={draft.memo} onChange={(e) => set({ memo: e.target.value })} /></label>
    </Dialog>
  );
}
