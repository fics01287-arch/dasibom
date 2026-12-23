import { useState } from 'react';
import { Tag, Video } from '../model';
import { flatten, tagPath } from '../logic/tags';
import { recommendTags } from '../logic/recommend';

export function TagPicker({ tags, videos, info, selected, onChange, createTag }: {
  tags: Tag[]; videos: Video[]; info: { title?: string; channel?: string }; selected: string[];
  onChange: (ids: string[]) => void; createTag: (name: string, parentId: string | null) => Promise<string>;
}) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [showAll, setShowAll] = useState(false);
  const flat = flatten(tags);
  const q = name.trim().toLowerCase();
  const matches = q ? flat.map((f) => f.tag).filter((t) => t.name.toLowerCase().includes(q) && !selected.includes(t.id)).slice(0, 8) : [];
  const suggestions = q ? matches : recommendTags(tags, videos, info, selected);
  const exists = flat.some((f) => f.tag.name.toLowerCase() === q && f.tag.parentId === (parent || null));
  const add = (id: string) => { if (!selected.includes(id)) onChange([...selected, id]); setName(''); };
  const create = async () => { if (q) add(await createTag(name.trim(), parent || null)); };

  return (
    <div className="panel">
      <div className="chips">
        {selected.map((id) => <button type="button" className="chip" data-on="in" key={id} onClick={() => onChange(selected.filter((x) => x !== id))}>{tagPath(tags, id) || '(삭제된 태그)'} ✕</button>)}
        {!selected.length && <span className="sub">고른 태그가 없습니다.</span>}
      </div>
      <p><input value={name} onChange={(e) => setName(e.target.value)} placeholder="태그 찾기 또는 새 태그 이름" aria-label="태그 찾기 또는 새 태그 이름"
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (matches.length === 1) add(matches[0].id); else void create(); } }} /></p>
      {suggestions.length > 0 && (
        <div className="chips">
          <span className="sub">{q ? '찾은 태그' : '권장 태그'}</span>
          {suggestions.map((t) => <button type="button" className="chip" key={t.id} onClick={() => add(t.id)}>+ {tagPath(tags, t.id)}</button>)}
        </div>
      )}
      {flat.length > 0 && !q && <p><button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>전체 태그에서 고르기 {showAll ? '▴' : '▾'}</button></p>}
      {showAll && !q && (
        <ul className="tree">
          {flat.map(({ tag, depth }) => (
            <li key={tag.id} style={{ paddingLeft: depth * 18 }}>
              <button type="button" className="name" aria-current={selected.includes(tag.id)} onClick={() => (selected.includes(tag.id) ? onChange(selected.filter((x) => x !== tag.id)) : add(tag.id))}>{selected.includes(tag.id) ? '✓' : '🏷'} {tag.name}</button>
            </li>
          ))}
        </ul>
      )}
      {q && !exists && (
        <div className="row">
          <select className="grow" value={parent} onChange={(e) => setParent(e.target.value)} aria-label="상위 태그">
            <option value="">맨 위에 만들기</option>
            {flat.map(({ tag }) => <option key={tag.id} value={tag.id}>{tagPath(tags, tag.id)} 아래에</option>)}
          </select>
          <button type="button" className="primary" onClick={() => void create()}>새 태그 만들기</button>
        </div>
      )}
    </div>
  );
}
