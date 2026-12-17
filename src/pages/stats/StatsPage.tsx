import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { MainHeader } from "@/components/layout/AppHeader";
import { FormSection } from "@/components/common/FormSection";
import { ChartSkeleton, EmptyState } from "@/components/common/states";
import { QueryGate } from "@/components/common/QueryGate";
import { BehaviorDonut, HorizontalBars, TrendBars } from "@/components/stats/charts";
import { ChartReplay } from "@/components/stats/chartMotion";
import { PeriodPicker, UnitToggle } from "@/components/stats/PeriodPicker";
import { combineQueries, treatPlaceholderAsPending, useServiceUsers } from "@/api/queries";
import { useStatsSummary } from "@/app/useStatsSummary";
import { useToday } from "@/lib/today";
import { currentPeriod, nonZero, summaryFor } from "@/services/statsService";
import { BehaviorSummaryMetrics } from "@/components/stats/BehaviorSummaryMetrics";
import { useStatsContext } from "@/app/StatsContext";
import type { CountItem } from "@/types";

/**
 * 통계 메인 (2.1.8/FR-29 ~ FR-43).
 * - 이용자·조회 기간·조회 단위 선택이 실제 데이터에 연결된다
 * - 행동 선택 건수 / 발생 일수 / 이전 동기간 대비 증감
 * - 기간 추이 바 차트 + 유형 도넛
 * - 참여활동·이용자 반응·사전 지원·긍정행동지원·컨디션 상위 3개 + 더 보기 + '자세히' 이동
 */
export function StatsPage() {
  const today = useToday();
  const usersQuery = useServiceUsers();
  const { userId, setUserId, period, setPeriod, unit, setUnit } = useStatsContext();
  const { query: statsQuery, summary: stats } = useStatsSummary(userId, period);
  const users = usersQuery.data ?? [];
  // 이용 중인 이용자를 위에, 종결된 이용자는 맨 아래 '이용 종결' 묶음에 둔다 (따로 켜는 칸 없이 바로 고른다)
  const activeUsers = users.filter((user) => user.status === "active");
  const closedUsers = users.filter((user) => user.status === "closed");
  const selectedUser = users.find((user) => user.id === userId);
  const loadState = treatPlaceholderAsPending(combineQueries([usersQuery, statsQuery]), [statsQuery]);

  const summary = summaryFor(stats, "all");
  const typeCounts = stats.behavior.byType;
  const trend = stats.behavior.trend;

  if (usersQuery.isSuccess && users.length === 0) {
    return (
      <AppShell header={<MainHeader />}>
        <EmptyState message="통계를 볼 이용자가 없어요. 먼저 이용자를 등록해 주세요." />
      </AppShell>
    );
  }

  return (
    <AppShell header={<MainHeader />} width="full">
      {/* 데스크톱(1280+)에서는 영역을 나눠 배치하고 폭을 1200까지 넓힌다. 모바일·태블릿은 한 줄씩 쌓는다 */}
      <div className="mx-auto flex w-full max-w-240 flex-col gap-3 xl:max-w-300 xl:gap-4">
        {/* 조회 조건: 데스크톱에서는 이용자·기간·단위를 한 줄로 모은다 */}
        <div className="flex flex-col gap-3 px-1 xl:flex-row xl:items-start">
          {/* 화면 이름은 하단 탭에 있어 화면 낭독기용으로만 남긴다 */}
          <h1 className="sr-only">통계</h1>
          <div className="flex flex-wrap items-center gap-3 xl:flex-1">
            <div className="min-w-40 flex-1">
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger aria-label="통계 조회 이용자" triggerSize="dense">
                  {/* 선택칸에는 종결 여부를 함께 보여 준다 (목록에서는 묶음 제목으로 구분) */}
                  <SelectValue>
                    {selectedUser ? selectedUser.name + " 님" + (selectedUser.status === "closed" ? " · 이용 종결" : "") : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name} 님
                    </SelectItem>
                  ))}
                  {closedUsers.length > 0 ? (
                    <>
                      {activeUsers.length > 0 ? <SelectSeparator /> : null}
                      <SelectGroup>
                        <SelectLabel>이용 종결</SelectLabel>
                        {closedUsers.map((user) => (
                          <SelectItem key={user.id} value={user.id} className="text-muted-foreground">
                            {user.name} 님
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <PeriodPicker period={period} onChange={setPeriod} today={today} />
          </div>
          <div className="flex flex-col gap-3 xl:w-96">
            <UnitToggle
              unit={unit}
              period={period}
              onUnitChange={(next) => {
                setUnit(next);
                setPeriod(currentPeriod(next, today));
              }}
            />
          </div>
        </div>

        {/* 기간·이용자를 바꾸는 동안 이전 결과로 계산한 수치를 보여 주지 않는다 */}
        <QueryGate
          state={loadState}
          skeleton={
            <div className="flex flex-col gap-3">
              <ChartSkeleton />
              <ChartSkeleton />
            </div>
          }
        >
          {() => (
            // 이용자·기간을 바꾸면 그래프가 처음부터 다시 차오른다 (이미 불러온 결과라 바로 그려질 때도)
            <ChartReplay replayKey={userId + ":" + JSON.stringify(period)}>
              {/* 도전적 행동: 데스크톱에서는 요약 → 추이(넓게)·유형별 비율(좁게)을 나란히 */}
              <section className="flex flex-col gap-3 xl:grid xl:grid-cols-12 xl:gap-4">
                <div className="flex items-center justify-between gap-2 px-1 xl:col-span-12">
                  <h2 className="type-heading">도전적 행동</h2>
                  <Button variant="ghost" size="dense" asChild>
                    <Link to="/stats/behaviors">
                      자세히
                      <ChevronRight aria-hidden />
                    </Link>
                  </Button>
                </div>

                <div className="xl:col-span-12">
                  <BehaviorSummaryMetrics summary={summary} />
                </div>

                <FormSection title="기간 추이" className="xl:col-span-8">
                  <TrendBars points={trend} fill />
                </FormSection>

                <FormSection title="유형별 비율" className="xl:col-span-4">
                  {/* 좁은 칸에서는 도넛 아래에 범례를 둔다 */}
                  <BehaviorDonut counts={typeCounts} className="xl:flex-col xl:items-stretch" />
                </FormSection>
              </section>

              {/*
               * 항목별 상위 3개: 데스크톱에서는 3칸 + 2칸으로 빈자리 없이 채운다.
               * 사전 지원·긍정행동지원은 둘 다 지원이라 아래 줄에 짝지어 둔다 (모바일 순서는 그대로)
               */}
              <section aria-labelledby="stats-records-title" className="flex flex-col gap-3 pt-2 xl:gap-4">
                {/* 위 '도전적 행동'과 같은 높이의 영역 제목. 모바일에서도 두 영역이 나뉘어 보이게 한다 */}
                <h2 id="stats-records-title" className="px-1 type-heading">
                  활동·지원 기록
                </h2>
                <div className="flex flex-col gap-3 xl:grid xl:grid-cols-6 xl:gap-4">
                  <TopItemsSection
                    title="참여 활동"
                    to="/stats/activities"
                    items={nonZero(stats.participation)}
                    className="xl:order-1 xl:col-span-2"
                  />
                  <TopItemsSection
                    title="이용자 반응"
                    to="/stats/reaction"
                    items={nonZero(stats.reaction)}
                    className="xl:order-2 xl:col-span-2"
                  />
                  <TopItemsSection
                    title="사전 지원"
                    to="/stats/preSupport"
                    items={nonZero(stats.preSupport)}
                    className="xl:order-4 xl:col-span-3"
                  />
                  <TopItemsSection
                    title="긍정행동지원"
                    to="/stats/positiveSupport"
                    items={nonZero(stats.positiveSupport)}
                    className="xl:order-5 xl:col-span-3"
                  />
                  <TopItemsSection
                    title="컨디션"
                    to="/stats/condition"
                    items={nonZero(stats.condition)}
                    className="xl:order-3 xl:col-span-2"
                  />
                </div>
              </section>
            </ChartReplay>
          )}
        </QueryGate>

      </div>
    </AppShell>
  );
}

/** 상위 3개 + '더 보기' + '자세히' (FR-38~FR-43) */
function TopItemsSection({
  title,
  to,
  items,
  className,
}: {
  title: string;
  to: string;
  items: CountItem[];
  /** 데스크톱 격자 안의 자리 */
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = items.length > 3;

  return (
    <FormSection
      title={title}
      className={className}
      action={
        <Button variant="ghost" size="dense" asChild>
          <Link to={to}>
            자세히
            <ChevronRight aria-hidden />
          </Link>
        </Button>
      }
    >
      {items.length === 0 ? (
        <EmptyState message="이 기간에는 기록이 없어요." />
      ) : (
        <>
          <HorizontalBars items={items} maxVisible={expanded ? undefined : 3} />
          {hasMore ? (
            <Button
              variant="ghost"
              size="dense"
              block
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? "접기" : "더 보기 (" + (items.length - 3) + "개)"}
            </Button>
          ) : null}
        </>
      )}
    </FormSection>
  );
}
