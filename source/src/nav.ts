import { useCallback, useEffect, useState } from 'react';
import { Step } from './model';

export type Route =
  | { view: 'library'; filter: 'all' | 'recent' | 'inbox' }
  | { view: 'tags'; tagId: string | null }
  | { view: 'search'; steps: Step[]; snapshot?: string[] }
  | { view: 'history' }
  | { view: 'settings' };
export interface NavState { i: number; route: Route; play?: { ids: string[]; at: number } }

const HOME: Route = { view: 'library', filter: 'all' };

/** 화면 이동을 브라우저 방문 기록에 담아, 휴대폰의 '뒤로' 단추와 앱의 ⏮◀▶⏭가 같이 움직이게 한다. */
export function useNav() {
  const [state, setState] = useState<NavState>(() => (history.state?.route ? history.state : { i: 0, route: HOME }));
  const [max, setMax] = useState(state.i);
  useEffect(() => {
    history.replaceState(state, '', location.pathname);
    const onPop = (e: PopStateEvent) => { if (e.state?.route) { setState(e.state); setMax((m) => Math.max(m, e.state.i)); window.scrollTo(0, 0); } };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // 처음 한 번만 등록한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const push = useCallback((route: Route, play?: NavState['play']) => {
    const next = { i: (history.state?.i ?? 0) + 1, route, play };
    history.pushState(next, '');
    setState(next); setMax(next.i);
    if (!play) window.scrollTo(0, 0);
  }, []);
  const replace = useCallback((patch: Partial<NavState>) => {
    const next = { ...history.state, ...patch };
    history.replaceState(next, '');
    setState(next);
  }, []);
  return {
    ...state, push, replace,
    canBack: state.i > 0, canForward: state.i < max,
    first: () => state.i > 0 && history.go(-state.i), back: () => history.back(), forward: () => history.forward(), last: () => max > state.i && history.go(max - state.i),
  };
}
