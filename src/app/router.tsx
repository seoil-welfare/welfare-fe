import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/misc";
import { useDiary } from "@/api/queries";
import { errorMessage } from "@/api/errors";
import { RequireAuth, RequireManager } from "@/app/auth";
import { useDraft } from "@/app/DraftContext";
import { useRememberLastPage } from "@/app/lastPage";
import { StatsProvider } from "@/app/StatsContext";
import { LoginPage } from "@/pages/auth/LoginPage";
import { HomePage } from "@/pages/home/HomePage";
import { NewsPage } from "@/pages/home/NewsPage";
import { DiaryEditPage } from "@/pages/diary/DiaryEditPage";
import { ActivityEditPage } from "@/pages/diary/ActivityEditPage";
import { BehaviorDetailPage } from "@/pages/diary/BehaviorDetailPage";
import { CalendarPage } from "@/pages/calendar/CalendarPage";
import { DiaryDetailPage } from "@/pages/diary/DiaryDetailPage";
import { MyPage } from "@/pages/mypage/MyPage";
import { UserDetailPage, UserNewPage, UsersPage } from "@/pages/manage/UsersPages";
import { PasswordPage, ProfilePage } from "@/pages/mypage/SettingsPages";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { REPORT_FORMS_ENABLED, TODAY_CARD_ENABLED } from "@/app/features";

/*
 * 자주 쓰지 않는 화면은 들어갈 때 불러온다. 처음 여는 데 받는 파일이 작아진다.
 * 통계 화면은 차트 라이브러리(recharts)가 커서 로그인·일지 작성 화면과 따로 받는다.
 */
const StatsPage = lazy(() => import("@/pages/stats/StatsPage").then((m) => ({ default: m.StatsPage })));
const StatsBehaviorsPage = lazy(() =>
  import("@/pages/stats/StatsBehaviorsPage").then((m) => ({ default: m.StatsBehaviorsPage })),
);
const StatsActivitiesPage = lazy(() =>
  import("@/pages/stats/StatsActivitiesPage").then((m) => ({ default: m.StatsActivitiesPage })),
);
const StatsCategoryPage = lazy(() =>
  import("@/pages/stats/StatsCategoryPage").then((m) => ({ default: m.StatsCategoryPage })),
);

// 팀장·국장만 쓰는 관리 화면과 출력 화면
const StaffPage = lazy(() => import("@/pages/manage/StaffPages").then((m) => ({ default: m.StaffPage })));
const StaffNewPage = lazy(() => import("@/pages/manage/StaffPages").then((m) => ({ default: m.StaffNewPage })));
const StaffDetailPage = lazy(() =>
  import("@/pages/manage/StaffDetailPage").then((m) => ({ default: m.StaffDetailPage })),
);
const ParticipationPage = lazy(() =>
  import("@/pages/manage/ParticipationPage").then((m) => ({ default: m.ParticipationPage })),
);
const ExtraFieldsPage = lazy(() =>
  import("@/pages/manage/ExtraFieldsPage").then((m) => ({ default: m.ExtraFieldsPage })),
);
const ExportPage = lazy(() => import("@/pages/export/ExportPage").then((m) => ({ default: m.ExportPage })));

// 기능을 꺼 두면(features.ts) 운영 빌드에서는 받지 않는다
const ReportFormsPage = lazy(() =>
  import("@/pages/manage/ReportFormsPage").then((m) => ({ default: m.ReportFormsPage })),
);
const GuardianCardPage = lazy(() =>
  import("@/pages/card/GuardianCardPage").then((m) => ({ default: m.GuardianCardPage })),
);
const TodayCardReviewPage = lazy(() =>
  import("@/pages/diary/TodayCardReviewPage").then((m) => ({ default: m.TodayCardReviewPage })),
);
const TodayCardPreviewPage = lazy(() =>
  import("@/pages/diary/TodayCardPreviewPage").then((m) => ({ default: m.TodayCardPreviewPage })),
);

/** 나눠 둔 화면을 받는 동안. 화면을 옮길 때는 받는 동안 이전 화면이 그대로 보이고, 주소로 바로 열 때만 보인다 */
function PageLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner label="화면을 불러오는 중…" />
    </div>
  );
}

/**
 * 완료된 일지의 개별 활동 수정 진입점 (FR-63).
 * 해당 일지를 작성 중 데이터로 불러온 뒤 활동 수정 화면으로 보낸다.
 * 저장/취소 시의 이동 방식은 미확정 사항이다.
 */
function DiaryActivityEditEntry() {
  const { continueDraft, setPendingActivity } = useDraft();
  const navigate = useNavigate();
  const { diaryId, activityId } = useParams();
  const diaryQuery = useDiary(diaryId);

  useEffect(() => {
    if (diaryQuery.isPending) return;
    const diary = diaryQuery.data;
    if (!diary) {
      toast.error("일지를 불러오지 못했어요.", { description: errorMessage(diaryQuery.error) });
      navigate("/calendar", { replace: true });
      return;
    }
    continueDraft(diary);
    const activity = diary.activities.find((a) => a.id === activityId);
    setPendingActivity(activity ? { ...activity } : null);
    navigate("/diaries/new/activities/" + activityId, { replace: true });
  }, [diaryQuery.isPending, diaryQuery.data, diaryQuery.error, activityId, continueDraft, setPendingActivity, navigate]);

  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner label="일지를 불러오는 중…" />
    </div>
  );
}

export function AppRoutes() {
  useRememberLastPage();
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        {/* 보호자가 링크로 여는 화면이라 로그인 없이 연다 */}
        {TODAY_CARD_ENABLED ? <Route path="/card/:token" element={<GuardianCardPage />} /> : null}
  
        <Route element={<RequireAuth />}>
          <Route path="/home" element={<HomePage />} />
          <Route path="/news" element={<NewsPage />} />
  
          <Route path="/diaries/new" element={<DiaryEditPage />} />
          <Route path="/diaries/new/activities/:activityId" element={<ActivityEditPage />} />
          <Route
            path="/diaries/new/activities/:activityId/behaviors/:type"
            element={<BehaviorDetailPage />}
          />
          <Route path="/diaries/:diaryId" element={<DiaryDetailPage />} />
          {TODAY_CARD_ENABLED ? <Route path="/diaries/:diaryId/card" element={<TodayCardReviewPage />} /> : null}
          {TODAY_CARD_ENABLED ? (
            <Route path="/diaries/:diaryId/card/preview" element={<TodayCardPreviewPage />} />
          ) : null}
          <Route
            path="/diaries/:diaryId/activities/:activityId"
            element={<DiaryActivityEditEntry />}
          />
  
          <Route path="/calendar" element={<CalendarPage />} />
  
          {/* 통계 메인에서 고른 이용자·기간·단위를 상세 화면에서도 유지한다 */}
          <Route
            element={
              <StatsProvider>
                <Outlet />
              </StatsProvider>
            }
          >
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/stats/behaviors" element={<StatsBehaviorsPage />} />
            <Route path="/stats/activities" element={<StatsActivitiesPage />} />
            <Route path="/stats/:category" element={<StatsCategoryPage />} />
          </Route>
  
          <Route path="/mypage" element={<MyPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/users/new" element={<UserNewPage />} />
          <Route path="/users/:userId" element={<UserDetailPage />} />
          <Route element={<RequireManager />}>
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/staff/new" element={<StaffNewPage />} />
            <Route path="/staff/:staffId" element={<StaffDetailPage />} />
            <Route path="/settings/participation" element={<ParticipationPage />} />
            <Route path="/settings/extra-fields" element={<ExtraFieldsPage />} />
            {REPORT_FORMS_ENABLED ? <Route path="/settings/forms" element={<ReportFormsPage />} /> : null}
          </Route>
          <Route path="/exports/:kind" element={<ExportPage />} />
          <Route path="/settings/password" element={<PasswordPage />} />
        </Route>
  
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
