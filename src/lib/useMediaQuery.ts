import { useCallback, useSyncExternalStore } from "react";

/** 데스크톱 레이아웃 기준 (Tailwind xl, 사이드바가 나오는 폭) */
export const DESKTOP_QUERY = "(min-width: 1280px)";

/**
 * 미디어 쿼리가 맞는지 돌려주고, 창 크기가 바뀌면 다시 그린다.
 * 모바일과 데스크톱의 마크업 자체가 다를 때 쓴다. 둘 다 그려 두고 CSS로 숨기면 같은 링크가 두 번 생긴다
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
