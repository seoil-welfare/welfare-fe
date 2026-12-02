import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { LoaderCircle, Printer, Share2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomActionBar, BottomNoticeBar } from "@/components/layout/bars";
import { FormSection } from "@/components/common/FormSection";
import { MetricCard } from "@/components/common/MetricCard";
import { EmptyState } from "@/components/common/states";
import { QueryGate } from "@/components/common/QueryGate";
import { ActivityAccordion } from "@/components/diary/ActivityAccordion";
import { TEMPERATURE_BANDS } from "@/data/catalog";
import { isApiError } from "@/api/errors";
import { combineQueries, useDiary, useExtraFields, useServiceUsers, useStaffList } from "@/api/queries";
import { filledExtraFields } from "@/services/extraFieldService";
import { useCurrentStaff } from "@/app/auth";
import { useDraft } from "@/app/DraftContext";
import { TODAY_CARD_ENABLED } from "@/app/features";
import {
  countDiaryBehaviors,
  findServiceUser,
  findStaff,
} from "@/services/diaryService";
import { downloadDailyRecord } from "@/lib/export/downloadDailyRecord";
import { DEFAULT_FORM, type ReportFormChoice } from "@/lib/export/reportTemplate";
import { useActiveReportForms } from "@/components/export/ReportFormField";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ListRowButton } from "@/components/common/ListRow";
import { formatDateTime, formatLongDate } from "@/lib/utils";
import type { Diary, ServiceUser, Staff } from "@/types";

/**
 * 일지 상세 조회 (2.1.11/FR-57 ~ FR-64, 2.1.12/FR-65 ~ FR-72).
 * 세 상태를 각각 구현한다 (가이드 7장):
 *  1) 작성 완료 — 전체 활동 + 작성·수정 메타 + 아코디언 + 상단바 '출력하기'·'공유하기' 아이콘 + 하단 고정 '수정하기'
 *  2) 본인이 작성 중 — 작성 중 Badge + 남은 활동 안내 + '이어서 작성' 작업 버튼
 *  3) 다른 담당자가 작성 중 — 작성 중 Badge + BottomNoticeBar (수정 CTA 없음)
 * 어떤 상태를 누구에게 보여 줄지의 권한·동시 편집 판정은 이 프로토타입에서 정하지 않는다.
 */
export function DiaryDetailPage() {
  const navigate = useNavigate();
  const { diaryId } = useParams();
  const diaryQuery = useDiary(diaryId);
  const usersQuery = useServiceUsers();
  const staffQuery = useStaffList();

  if (!diaryId || (isApiError(diaryQuery.error) && diaryQuery.error.status === 404)) {
    return (
      <AppShell header={<AppHeader title="일지" backTo="/home" />} bottom="nav">
        <Card variant="form">
          <EmptyState
            message="찾을 수 없는 일지예요."
            action={<Button onClick={() => navigate("/calendar")}>달력으로 이동</Button>}
          />
        </Card>
      </AppShell>
    );
  }

  if (!diaryQuery.data || !usersQuery.data || !staffQuery.data) {
    return (
      <AppShell header={<AppHeader title="일지 상세" backTo="/calendar" />} width="form">
        <QueryGate state={combineQueries([diaryQuery, usersQuery, staffQuery])}>
          {() => null}
        </QueryGate>
      </AppShell>
    );
  }

  return (
    <DiaryDetail diary={diaryQuery.data} serviceUsers={usersQuery.data} staff={staffQuery.data} />
  );
}

function DiaryDetail({
  diary,
  serviceUsers,
  staff,
}: {
  diary: Diary;
  serviceUsers: ServiceUser[];
  staff: Staff[];
}) {
  const navigate = useNavigate();
  const currentStaff = useCurrentStaff();
  const { continueDraft } = useDraft();

  const serviceUser = findServiceUser(serviceUsers, diary.userId);
  const author = findStaff(staff, diary.authorId);
  const lastEditor = diary.lastEditorId ? findStaff(staff, diary.lastEditorId) : undefined;
  const behaviorCount = countDiaryBehaviors(diary);
  const isMine = diary.authorId === currentStaff?.id;
  const isDraft = diary.status === "draft";

  // 이어서 작성·수정하기 모두 이 일지를 작성 화면으로 불러온다
  function handleContinue() {
    continueDraft(diary);
    navigate("/diaries/new");
  }

  // 상단바 오른쪽 아이콘 (홈 상단바의 알림 종과 같은 모양).
  // 출력은 작성 완료 일지만 (JD-09). 공유는 미정이라 지금은 버튼만 둔다
  const canPrint = !isDraft && serviceUser !== undefined;
  const canShare = !isDraft || isMine;
  const headerAction =
    canPrint || canShare ? (
      <>
        {canPrint ? <PrintButton diary={diary} serviceUser={serviceUser} staff={staff} /> : null}
        {canShare ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="공유하기"
            onClick={() => toast.info("공유 기능은 준비 중이에요.")}
          >
            <Share2 aria-hidden />
          </Button>
        ) : null}
      </>
    ) : undefined;

  return (
    <AppShell
      header={<AppHeader title="일지 상세" backTo="/calendar" action={headerAction} />}
      bottom="action"
      width="form"
      bottomBar={
        isDraft ? (
          isMine ? (
            <BottomActionBar>
              <Button block onClick={handleContinue}>
                이어서 작성
              </Button>
            </BottomActionBar>
          ) : (
            // 수정 CTA를 두지 않고 수정할 수 없는 이유를 문구로 알린다 (FR-71, 가이드 9장 14번)
            <BottomNoticeBar
              title={(author?.name ?? "다른 담당자") + " 님이 작성 중이에요"}
              description="다른 담당자가 작성 중인 일지는 이어서 작성할 수 없어요. 저장된 내용만 볼 수 있어요."
            />
          )
        ) : (
          // 스크롤 위치와 상관없이 화면 하단에 고정된다
          <BottomActionBar>
            {/* 작성 완료하면 AI가 오늘 카드 초안을 만든다. 담당자가 확인하고 보호자에게 보낸다 */}
            {TODAY_CARD_ENABLED ? (
              <Button variant="outline" className="flex-1" onClick={() => navigate("/diaries/" + diary.id + "/card")}>
                <Sparkles aria-hidden />
                오늘 카드
              </Button>
            ) : null}
            <Button block className="flex-1" onClick={handleContinue}>
              수정하기
            </Button>
          </BottomActionBar>
        )
      }
    >
      <div className="flex flex-col gap-3">
        <FormSection>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-title">{serviceUser?.name ?? "알 수 없는 이용자"} 님 일지</h2>
            {isDraft ? (
              <Badge variant="soft" tone="warning">
                작성 중
              </Badge>
            ) : (
              <Badge variant="soft" tone="primary">
                작성 완료
              </Badge>
            )}
            {behaviorCount > 0 ? (
              <Badge variant="soft" tone="behavior">
                도전적 행동 {behaviorCount}건
              </Badge>
            ) : null}
          </div>
          <p className="tnum type-body text-muted-foreground">{formatLongDate(diary.date)}</p>
          <dl className="mt-1 flex flex-col gap-1 type-caption text-muted-foreground">
            <div className="flex gap-2">
              <dt>최초 작성자</dt>
              <dd className="text-foreground">{author?.name ?? "알 수 없음"}</dd>
            </div>
            {isDraft ? (
              <div className="flex gap-2">
                <dt>마지막 저장</dt>
                <dd className="tnum text-foreground">{formatDateTime(diary.updatedAt)}</dd>
              </div>
            ) : (
              <div className="flex gap-2">
                <dt>최종 수정</dt>
                <dd className="tnum text-foreground">
                  {lastEditor ? lastEditor.name + " · " : ""}
                  {formatDateTime(diary.updatedAt)}
                </dd>
              </div>
            )}
          </dl>
        </FormSection>

        <div className="grid grid-cols-3 gap-3">
          <MetricCard value={diary.activities.length} unit="건" description="기록된 활동" />
          <MetricCard
            value={behaviorCount}
            unit="건"
            description="도전적 행동"
            tone={behaviorCount > 0 ? "behavior" : "default"}
          />
          <MetricCard
            value={diary.weather}
            // 온도는 고른 일지만 함께 적는다 (온도 칸이 생기기 전 일지는 날씨만)
            description={["날씨", TEMPERATURE_BANDS.find((band) => band.code === diary.temperature)?.label].filter(Boolean).join(" · ")}
            size="compact"
          />
        </div>

        <FormSection title="이용자 컨디션">
          <p className="type-body">{diary.condition}</p>
          {diary.condition === "기타" ? (
            <p className="type-body-long text-muted-foreground">
              {diary.conditionOther?.trim() || "입력된 내용이 없어요."}
            </p>
          ) : null}
        </FormSection>

        <FormSection title="활동" description={"활동 " + diary.activities.length + "건"}>
          {diary.activities.length === 0 ? (
            <EmptyState message="저장된 활동이 없어요." />
          ) : (
            <ActivityAccordion
              activities={diary.activities}
              // 완료 일지에서만 '이 활동만 수정'을 제공한다. 권한·수정 가능 기간은 미확정(FR-63)
              editLinkOf={
                !isDraft
                  ? (activity) => {
                      return "/diaries/" + diary.id + "/activities/" + activity.id;
                    }
                  : undefined
              }
            />
          )}

          {/* 부분 미작성 안내 — 남은 양을 문구로 알린다 (가이드 7장) */}
          {isDraft ? (
            <div className="rounded-card bg-warning-soft p-3 text-warning-foreground">
              <p className="type-body font-medium">아직 작성 전이에요</p>
              <p className="type-caption break-keep">
                지금까지 활동 {diary.activities.length}건을 저장했어요.
              </p>
            </div>
          ) : null}
        </FormSection>

        <FormSection title="특이사항">
          {diary.notes.trim() ? (
            <p className="type-body-long whitespace-pre-wrap break-keep wrap-anywhere">{diary.notes}</p>
          ) : (
            <p className="type-body text-muted-foreground">
              {isDraft ? "아직 작성 전이에요." : "기록된 특이사항이 없어요."}
            </p>
          )}
        </FormSection>

        <ExtraFieldsCard values={diary.extraFields} />
      </div>
    </AppShell>
  );
}

/** 추가 항목 중 이 일지에 적은 것만. 적은 게 없으면 그리지 않는다 */
function ExtraFieldsCard({ values }: { values: Diary["extraFields"] }) {
  const fields = useExtraFields();
  const filled = filledExtraFields(fields.data ?? [], values);
  if (filled.length === 0) return null;
  return (
    <FormSection title="추가 항목">
      <dl className="flex flex-col gap-3">
        {filled.map(({ field, value }) => (
          <div key={field.id} className="flex flex-col gap-1">
            <dt className="type-caption text-muted-foreground">{field.label}</dt>
            <dd className="type-body-long whitespace-pre-wrap break-keep wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </FormSection>
  );
}

function PrintButton({ diary, serviceUser, staff }: { diary: Diary; serviceUser: ServiceUser; staff: Staff[] }) {
  const [running, setRunning] = useState(false);
  // 기관 양식을 올려 두었으면 어떤 양식으로 출력할지 먼저 묻는다. 없으면 기본 양식으로 바로 출력
  const { forms } = useActiveReportForms("daily");
  const [choosing, setChoosing] = useState(false);

  async function handlePrint(form: ReportFormChoice = DEFAULT_FORM) {
    if (running) return; // 중복 클릭 방지 (가이드 7장 파일 출력 피드백)
    setChoosing(false);
    setRunning(true);
    try {
      await downloadDailyRecord(diary, serviceUser, staff, form);
      toast.success("일별활동일지를 내려받았어요.");
    } catch {
      toast.error("일별활동일지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={running ? "일별활동일지 만드는 중" : "일별활동일지 출력하기"}
        aria-busy={running}
        onClick={() => (forms.length > 0 ? setChoosing(true) : void handlePrint())}
        disabled={running}
      >
        {running ? <LoaderCircle className="animate-spin" aria-hidden /> : <Printer aria-hidden />}
      </Button>
      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent title="어떤 양식으로 출력할까요?" description="고른 양식으로 일별활동일지를 내려받아요.">
          <ul className="-mx-1 divide-y divide-border">
            <li>
              <ListRowButton title="기본 양식" onClick={() => void handlePrint(DEFAULT_FORM)} />
            </li>
            {forms.map((form) => (
              <li key={form.id}>
                <ListRowButton title={form.name} onClick={() => void handlePrint({ type: "uploaded", id: form.id })} />
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
