import type { StatPeriodUnit, StatisticPeriod } from "@/types";

/**
 * 통계에서 마지막으로 고른 이용자·기간을 기억해 새로고침하거나 다른 탭에 다녀와도 그대로 보여 준다.
 * 이용자 id와 기간만 담는다 (이름·기록은 담지 않는다). 앱(탭)을 닫으면 사라지는 sessionStorage를 쓰고,
 * 로그아웃하면 지운다. 시크릿 모드 등에서 막히면 기억만 못 한다.
 */
const STORAGE_KEY = "wonkwang:stats-selection";

export interface StatsSelection {
  userId?: string;
  period?: StatisticPeriod;
}

const UNITS: readonly StatPeriodUnit[] = ["week", "month", "quarter", "year"];

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** 저장된 값이 깨졌거나 예전 형식이면 그 부분만 버린다 */
function parsePeriod(raw: unknown): StatisticPeriod | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const p = raw as Record<string, unknown>;
  const unit = p.unit as StatPeriodUnit;
  if (!UNITS.includes(unit) || !isInt(p.year, 2000, 2100)) return undefined;
  const year = p.year;
  if (unit === "year") return { unit, year };
  if (unit === "quarter") return isInt(p.quarter, 1, 4) ? { unit, year, quarter: p.quarter } : undefined;
  if (!isInt(p.month, 1, 12)) return undefined;
  if (unit === "month") return { unit, year, month: p.month };
  return isInt(p.week, 1, 6) ? { unit, year, month: p.month, week: p.week } : undefined;
}

export function readStatsSelection(): StatsSelection {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      userId: typeof data.userId === "string" && data.userId ? data.userId : undefined,
      period: parsePeriod(data.period),
    };
  } catch {
    return {};
  }
}

/** 바꾼 값만 넘긴다. 나머지는 이미 기억한 값을 그대로 둔다 */
export function saveStatsSelection(patch: StatsSelection): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readStatsSelection(), ...patch }));
  } catch {
    // 무시한다
  }
}

export function forgetStatsSelection(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // 무시한다
  }
}
