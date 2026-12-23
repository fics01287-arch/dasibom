import { Tag, Video, watchUrl } from '../model';
import { tagPath } from '../logic/tags';

export function Player({ video, tags, at, total, onGo, onClose, onEdit }: {
  video: Video; tags: Tag[]; at: number; total: number; onGo: (at: number) => void; onClose: () => void; onEdit: (v: Video) => void;
}) {
  return (
    <div className="player">
      <div className="top"><button onClick={onClose}>✕ 닫기</button><h1>{video.title || video.id}</h1></div>
      <iframe key={video.id} src={`https://www.youtube.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`} title={video.title}
        referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      <div className="body">
        <div className="row">
          <button aria-label="첫 영상" title="첫 영상" disabled={at === 0} onClick={() => onGo(0)}>⏮</button>
          <button aria-label="이전 영상" title="이전 영상" disabled={at === 0} onClick={() => onGo(at - 1)}>◀</button>
          <span className="sub">{at + 1} / {total}</span>
          <button aria-label="다음 영상" title="다음 영상" disabled={at >= total - 1} onClick={() => onGo(at + 1)}>▶</button>
          <button aria-label="마지막 영상" title="마지막 영상" disabled={at >= total - 1} onClick={() => onGo(total - 1)}>⏭</button>
        </div>
        <div className="sub">{video.channel}</div>
        <div className="chips">{video.tagIds.map((id) => tagPath(tags, id) && <span className="chip" key={id}>{tagPath(tags, id)}</span>)}</div>
        {video.memo && <p>{video.memo}</p>}
        <div className="row">
          <button onClick={() => onEdit(video)}>태그·정보 고치기</button>
          <a href={watchUrl(video.id)} target="_blank" rel="noreferrer">유튜브에서 열기 ↗</a>
        </div>
        <p className="sub">재생이 되지 않는 영상은 게시자가 다른 곳에서의 재생을 막은 것일 수 있습니다. ‘유튜브에서 열기’를 누르십시오.</p>
      </div>
    </div>
  );
}
