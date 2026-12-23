import { useState } from 'react';
import { GOOGLE_CLIENT_ID } from '../config';
import { AuthError, SyncResult } from '../logic/drive';
import { requestToken, revokeToken } from '../logic/gauth';

let token = ''; // 메모리에만 둔다. 화면을 옮겨도 유지되고, 앱을 닫으면 사라진다.
const LAST = 'dasibom.lastSync';
const readLast = () => { try { return Number(localStorage.getItem(LAST)) || 0; } catch { return 0; } };

export function SyncPanel({ onSync }: { onSync: (token: string) => Promise<SyncResult> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [last, setLast] = useState(readLast);
  const [connected, setConnected] = useState(!!token);

  const run = async () => {
    setBusy(true); setMessage('동기화하는 중…');
    try {
      if (!token) token = await requestToken(GOOGLE_CLIENT_ID);
      setConnected(true);
      const r = await onSync(token);
      const now = Date.now();
      setLast(now);
      try { localStorage.setItem(LAST, String(now)); } catch { /* 시각 표시만 생략 */ }
      setMessage(`동기화했습니다. 이 기기에 반영 ${r.received}개 · ${r.uploaded ? '드라이브에 올렸습니다' : '드라이브는 바뀐 것이 없습니다'}.`);
    } catch (e) {
      if (e instanceof AuthError) { token = ''; setConnected(false); }
      setMessage((e as Error).message);
    } finally { setBusy(false); }
  };
  const disconnect = () => {
    revokeToken(token);
    token = ''; setConnected(false); setLast(0); setMessage('연결을 해제했습니다. 이 기기와 드라이브의 자료는 그대로입니다.');
    try { localStorage.removeItem(LAST); } catch { /* 무시 */ }
  };

  return (
    <div className="panel"><b>구글 드라이브 동기화</b>
      <p className="sub">선택 사항입니다. 내 드라이브의 앱 전용 숨김 공간에 영상·태그·검색 기록을 저장해 다른 기기와 맞춥니다.</p>
      <p className="row">
        <button className="primary" disabled={busy} onClick={run}>{connected ? '지금 동기화' : '로그인하고 동기화'}</button>
        {connected && <button disabled={busy} onClick={disconnect}>연결 해제</button>}
      </p>
      {last > 0 && <p className="sub">마지막 동기화: {new Date(last).toLocaleString('ko-KR')}</p>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
