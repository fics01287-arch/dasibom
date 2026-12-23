/** 브라우저용 구글 토큰 받기. 토큰은 저장하지 않는다. 동기화를 누를 때만 구글 스크립트를 불러온다. */
const SRC = 'https://accounts.google.com/gsi/client';
export const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

function load(): Promise<void> {
  if ((window as any).google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.onload = () => ok();
    s.onerror = () => { s.remove(); no(new Error('구글 로그인 화면을 불러오지 못했습니다.')); };
    document.head.append(s);
  });
}

export async function requestToken(clientId: string): Promise<string> {
  await load();
  return new Promise((ok, no) => {
    const client = (window as any).google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (r: any) => (r.access_token && (r.scope ?? '').split(' ').includes(SCOPE) ? ok(r.access_token) : no(new Error('드라이브 권한이 허용되지 않았습니다.'))),
      error_callback: () => no(new Error('로그인 창이 닫혔거나 열리지 않았습니다.')),
    });
    client.requestAccessToken();
  });
}

/** 구글에 허용 취소를 요청한다. 토큰이 없거나 스크립트가 없으면 아무것도 하지 않는다. */
export function revokeToken(token: string): void {
  if (token) (window as any).google?.accounts?.oauth2?.revoke(token);
}
