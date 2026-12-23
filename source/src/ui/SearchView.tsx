import { useState } from 'react';
import { Step, Tag, Video, emptyStep, isEmptyStep } from '../model';
import { flatten, tagPath } from '../logic/tags';
import { describeStep, runSearch } from '../logic/search';
import { Grid } from './common';

export function SearchView({ tags, videos, steps, snapshot, onSearch, onSteps, onPlay, onEdit }: {
  tags: Tag[]; videos: Video[]; steps: Step[]; snapshot?: string[];
  onSearch: (steps: Step[]) => void; onSteps: (steps: Step[]) => void; onPlay: (ids: string[], at: number) => void; onEdit: (v: Video) => void;
}) {
  const [draft, setDraft] = useState<Step>(emptyStep);
  const [within, setWithin] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const cycle = (id: string) => setDraft((d) => {
    const inc = d.tagIds.includes(id), exc = d.excludeTagIds.includes(id);
    return { ...d, tagIds: inc ? d.tagIds.filter((x) => x !== id) : exc ? d.tagIds : [...d.tagIds, id], excludeTagIds: inc ? [...d.excludeTagIds, id] : d.excludeTagIds.filter((x) => x !== id) };
  });
  const result = snapshot
    ? snapshot.map((id) => videos.find((v) => v.id === id && !v.deletedAt)).filter((v): v is Video => !!v)
    : runSearch(videos, tags, steps);
  const flat = flatten(tags);
  const narrowing = within && steps.length > 0;

  return (
    <>
      <form className="panel" onSubmit={(e) => { e.preventDefault(); if (isEmptyStep(draft)) return; onSearch(narrowing ? [...steps, draft] : [draft]); setDraft(emptyStep()); setShowTags(false); }}>
        <div className="row">
          <input className="grow" type="search" style={{ width: 'auto' }} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} placeholder={narrowing ? '결과 안에서 찾기' : '제목·채널·태그·메모'} aria-label="검색어" />
          <button className="primary">검색</button>
        </div>
        <div className="row">
          <button type="button" aria-expanded={showTags} onClick={() => setShowTags(!showTags)}>태그 고르기 {draft.tagIds.length + draft.excludeTagIds.length || ''} {showTags ? '▴' : '▾'}</button>
          <select style={{ width: 'auto' }} value={draft.mode} onChange={(e) => setDraft({ ...draft, mode: e.target.value as Step['mode'] })} aria-label="태그 조건">
            <option value="all">모두 포함</option><option value="any">하나라도</option>
          </select>
          {steps.length > 0 && <label className="row"><input type="checkbox" checked={within} onChange={(e) => setWithin(e.target.checked)} />결과 내 검색</label>}
        </div>
        {showTags && <>
          <p className="sub">한 번 누르면 포함, 두 번 누르면 제외, 세 번 누르면 해제</p>
          <div className="chips" style={{ maxHeight: '35vh', overflow: 'auto' }}>
            {flat.map(({ tag }) => <button type="button" className="chip" key={tag.id} data-on={draft.tagIds.includes(tag.id) ? 'in' : draft.excludeTagIds.includes(tag.id) ? 'ex' : undefined} onClick={() => cycle(tag.id)}>{tagPath(tags, tag.id)}</button>)}
          </div>
        </>}
        {!showTags && (draft.tagIds.length > 0 || draft.excludeTagIds.length > 0) && <p className="sub">{describeStep(tags, { ...draft, text: '' })}</p>}
      </form>
      {steps.length > 0 ? <>
        <div className="chips">
          {steps.map((s, i) => <button className="chip" key={i} title="이 조건 빼기" onClick={() => onSteps(steps.filter((_, j) => j !== i))}>{i + 1}. {describeStep(tags, s)} ✕</button>)}
        </div>
        <p><b>{result.length}개</b> {snapshot && <><span className="sub">그때 저장된 결과</span> <button onClick={() => onSteps(steps)}>지금 다시 검색</button></>}</p>
        <Grid key={JSON.stringify(steps)} videos={result} tags={tags} onPlay={onPlay} onEdit={onEdit} empty="맞는 영상이 없습니다." />
      </> : <p className="empty">검색어를 입력하거나 태그를 골라 검색하십시오.</p>}
    </>
  );
}
