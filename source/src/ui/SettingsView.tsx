import { useState } from 'react';
import { Data, alive } from '../model';
import { exportJson } from '../logic/backup';
import { SyncResult } from '../logic/drive';
import { SyncPanel } from './SyncPanel';

const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
type Theme = 'system' | 'light' | 'dark';
const readTheme = (): Theme => { try { return (localStorage.getItem('dasibom.theme') as Theme) || 'system'; } catch { return 'system'; } };

export function SettingsView({ data, onImport, onSync }: { data: Data; onImport: (file: File) => Promise<string>; onSync: (token: string) => Promise<SyncResult> }) {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [message, setMessage] = useState('');
  const apply = (t: Theme) => {
    setTheme(t);
    if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    try { localStorage.setItem('dasibom.theme', t); } catch { /* 저장이 막혀도 화면에는 적용 */ }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportJson(data)], { type: 'application/json' }));
    a.download = `dasibom-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <>
      <div className="panel"><b>화면</b>
        <select value={theme} onChange={(e) => apply(e.target.value as Theme)} aria-label="화면 테마">
          <option value="system">시스템 설정 따름</option><option value="light">밝게</option><option value="dark">어둡게</option>
        </select>
      </div>
      <div className="panel"><b>자료</b>
        <p className="sub">영상 {alive(data.videos).length}개 · 태그 {alive(data.tags).length}개. 동기화하지 않으면 이 기기에만 저장됩니다.</p>
        {isPhone ? <p className="sub">휴대폰에서는 앱이 파일을 만들지 않습니다. 컴퓨터에서 만든 백업을 가져올 수 있습니다.</p>
          : <p><button onClick={download}>백업 파일 내보내기</button></p>}
        <label>백업 가져오기<input type="file" accept=".json,application/json" onChange={async (e) => {
          const input = e.target, file = input.files?.[0];
          if (!file) return;
          try { setMessage(await onImport(file)); } catch (err) { setMessage((err as Error).message); }
          input.value = '';
        }} /></label>
        <p className="sub">같은 항목은 더 최근에 고친 내용이 남고, 같은 위치의 같은 이름 태그는 하나로 합칩니다.</p>
        {message && <p role="status">{message}</p>}
      </div>
      <SyncPanel onSync={onSync} />
      <div className="panel"><b>정보</b>
        <p className="sub">다시봄 {__APP_VERSION__} · 개발 산들바람 · 최초 2026-12-23 · 빌드 {__BUILD_DATE__}</p>
        <p><a href="./help.html">사용설명서</a> · <a href="./THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer">오픈소스 라이선스 보기</a></p>
      </div>
    </>
  );
}
