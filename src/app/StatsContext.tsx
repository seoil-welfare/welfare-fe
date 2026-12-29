import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useServiceUsers } from "@/api/queries";
import { useSearchParams } from "react-router-dom";
import { currentPeriod } from "@/services/statsService";
import { useToday } from "@/lib/today";
import { readStatsSelection, saveStatsSelection } from "@/lib/statsSelection";
import type { StatPeriodUnit, StatisticPeriod } from "@/types";

/**
 * 통계 메인에서 선택한 이용자·조회 기간·조회 단위를 상세 화면에서도 유지한다
 * (FR-44, FR-45, FR-51, FR-52).
 * 마지막으로 고른 값은 sessionStorage에 기억해 새로고침하거나 다른 탭에 다녀와도 그대로다 (lib/statsSelection).
 */
interface StatsContextValue {
  /** 이용자 목록을 불러오기 전에는 빈 문자열 */
  userId: string;
  setUserId: (userId: string) => void;
  period: StatisticPeriod;
  setPeriod: (period: StatisticPeriod) => void;
  unit: StatPeriodUnit;
  setUnit: (unit: StatPeriodUnit) => void;
}

const StatsContext = createContext<StatsContextValue | null>(null);

export function StatsProvider({ children }: { children: ReactNode }) {
  const today = useToday();
  const usersQuery = useServiceUsers();
  const [params] = useSearchParams();
  // 종결된 이용자도 고를 수 있다 (통계 화면 목록 맨 아래 '이용 종결'). 처음에는 이용 중인 이용자부터 고른다
  const users = usersQuery.data ?? [];
  const firstUserId = (users.find((u) => u.status === "active") ?? users[0])?.id ?? "";

  // 처음 한 번만 읽는다. 주소의 userId(다른 화면에서 이용자를 골라 들어온 경우)가 기억한 값보다 먼저다
  const [remembered] = useState(readStatsSelection);
  // 최초 진입 시 기본 선택 이용자는 미확정(FR-29)이라 첫 번째 활성 이용자를 쓴다.
  const [selectedUserId, setSelectedUserId] = useState(params.get("userId") ?? remembered.userId ?? "");
  const userId = users.some((u) => u.id === selectedUserId) ? selectedUserId : firstUserId;
  // 최초 진입 기본값은 '월'이며 현재 연월이다 (FR-31)
  const [period, setPeriodState] = useState<StatisticPeriod>(
    () => remembered.period ?? currentPeriod("month", today),
  );

  // 사용자가 직접 바꾼 값만 기억한다. 기본값까지 저장하면 달이 바뀌어도 지난달에 머문다
  const setUserId = useCallback((next: string) => {
    setSelectedUserId(next);
    saveStatsSelection({ userId: next });
  }, []);
  const setPeriod = useCallback((next: StatisticPeriod) => {
    setPeriodState(next);
    saveStatsSelection({ period: next });
  }, []);

  const value = useMemo<StatsContextValue>(
    () => ({
      userId,
      setUserId,
      period,
      setPeriod,
      unit: period.unit,
      setUnit: (unit) => setPeriod(currentPeriod(unit, today)),
    }),
    [userId, setUserId, period, setPeriod, today],
  );

  return <StatsContext.Provider value={value}>{children}</StatsContext.Provider>;
}

export function useStatsContext(): StatsContextValue {
  const ctx = useContext(StatsContext);
  if (!ctx) throw new Error("useStatsContext must be used inside StatsProvider");
  return ctx;
}
