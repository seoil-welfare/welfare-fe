import { Fragment, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * 통계 그래프가 차오르는 애니메이션.
 * - 처음 들어오거나 새로고침하면 그래프가 0에서 값까지 차오른다
 * - ChartReplay의 replayKey(이용자·기간)가 바뀌면 다시 차오른다. 이미 불러온 이용자라 로딩 없이
 *   바로 그려질 때도 다시 보이게, 그래프를 새로 그린다
 * - 움직임 줄이기 설정이면 애니메이션 없이 바로 그린다
 *   (CSS 애니메이션은 globals.css 규칙이 막고, recharts는 JS로 움직여서 여기서 끈다)
 */
export const CHART_MOTION = {
  /** 한 그래프가 다 차오르는 시간 */
  duration: 700,
  /** 가로 막대를 위에서부터 차례로 시작하는 간격 */
  stagger: 70,
} as const;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/** recharts 그래프(Bar, Pie)에 그대로 펼쳐 넣는 애니메이션 설정 */
export function useChartMotion() {
  const reduced = usePrefersReducedMotion();
  return {
    isAnimationActive: !reduced,
    animationBegin: 0,
    animationDuration: CHART_MOTION.duration,
    animationEasing: "ease-out",
  } as const;
}

/** replayKey가 바뀌면 안의 그래프를 새로 그려 처음부터 다시 차오르게 한다 */
export function ChartReplay({ replayKey, children }: { replayKey: string; children: ReactNode }) {
  return <Fragment key={replayKey}>{children}</Fragment>;
}

/** 가로 막대의 채워지는 부분. 왼쪽에서 percent까지 차오른다 */
export function GrowBar({
  percent,
  color,
  order = 0,
  className,
}: {
  percent: number;
  color: string;
  /** 위에서부터 몇 번째 막대인지. 순서대로 조금씩 늦게 시작한다 */
  order?: number;
  className?: string;
}) {
  const style: CSSProperties = {
    width: percent + "%",
    backgroundColor: color,
    animationDelay: order * CHART_MOTION.stagger + "ms",
  };
  return <div className={cn("h-full rounded-full animate-chart-grow", className)} style={style} />;
}
