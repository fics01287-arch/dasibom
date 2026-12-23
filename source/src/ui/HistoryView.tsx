import { useState } from 'react';
import { SearchLog, Tag, alive } from '../model';
import { describeStep } from '../logic/search';
import { Dialog, useToggleSet } from './common';

export function HistoryView({ history, tags, onOpen, onDelete }: {
  history: SearchLog[]; tags: Tag[]; onOpen: (log: SearchLog, then: boolean) => void; onDelete: (ids: string[]) => Promise<void>;
}) {
  const [picked, pick] = useToggleSet();
  const [ask, setAsk] = useState<string[] | null>(null);
  const list = alive(history).sort((a, b) => b.at - a.at);
  const chosen = list.filter((h) => picked.has(h.id)).map((h) => h.id);
  if (!list.length) return <p className="empty">검색 기록이 없습니다.</p>;
  return (
    <>
      <div className="row">
        <button className="danger" disabled={!chosen.length} onClick={() => setAsk(chosen)}>선택 삭제 {chosen.length || ''}</button>
        <button className="danger" onClick={() => setAsk(list.map((h) => h.id))}>전체 삭제</button>
      </div>
      {list.map((h) => (
        <div className="log" key={h.id}>
          <label className="pick"><input type="checkbox" aria-label="선택" checked={picked.has(h.id)} onChange={() => pick(h.id)} /></label>
          <button className="open" onClick={() => onOpen(h, true)}>
            <div>{h.steps.map((s) => describeStep(tags, s)).join(' → ')}</div>
            <div className="sub">{new Date(h.at).toLocaleString('ko-KR')} · 결과 {h.resultIds.length}개 (눌러서 그때 결과 보기)</div>
          </button>
          <button onClick={() => onOpen(h, false)}>다시 검색</button>
          <button className="danger" aria-label="이 기록 삭제" onClick={() => void onDelete([h.id])}>✕</button>
        </div>
      ))}
      {ask && (
        <Dialog title="검색 기록 삭제" onClose={() => setAsk(null)} actions={<>
          <button onClick={() => setAsk(null)}>취소</button>
          <button className="danger" onClick={async () => { await onDelete(ask); setAsk(null); }}>삭제</button>
        </>}>
          <p>{ask.length}건의 기록을 삭제할까요? 영상과 태그는 지워지지 않습니다.</p>
        </Dialog>
      )}
    </>
  );
}
