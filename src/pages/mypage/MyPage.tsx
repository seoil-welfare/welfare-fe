import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Bell,
  FileCog,
  FileText,
  KeyRound,
  ListChecks,
  LogOut,
  Printer,
  Share,
  Smartphone,
  TextCursorInput,
  UserPlus,
  Users,
  UserCog,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator, Switch } from "@/components/ui/misc";
import { AppShell } from "@/components/layout/AppShell";
import { MainHeader } from "@/components/layout/AppHeader";
import { ListRowButton, ListRowLink } from "@/components/common/ListRow";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import {
  useLogout,
  useNotificationSettings,
  useServiceUsers,
  useStaffList,
  useUpdateNotificationSettings,
} from "@/api/queries";
import { useCurrentStaff } from "@/app/auth";
import { REPORT_FORMS_ENABLED } from "@/app/features";
import { useDraft } from "@/app/DraftContext";
import { promptInstall, useInstallMode } from "@/app/installApp";
import { activeServiceUsers } from "@/services/diaryService";
import { MenuTile, type MenuTileItem } from "@/components/mypage/MenuTile";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/useMediaQuery";
import { Fragment, useState } from "react";

const APP_VERSION = "0.1.0";

/**
 * 마이페이지 (2.1.13/FR-73 ~ FR-85).
 * 계정 추가·관리 메뉴의 가시성은 역할별 데모 예시이며 확정 권한이 아니다 (지시서 4.5).
 * 로그아웃은 메뉴 행 구조를 유지하고 일반 foreground를 쓴다 (가이드 2-3 3번).
 */
export function MyPage() {
  const navigate = useNavigate();
  const currentStaff = useCurrentStaff();
  const notifySettings = useNotificationSettings();
  const updateNotify = useUpdateNotificationSettings();
  const { discardDraft } = useDraft();
  const logout = useLogout();
  const usersQuery = useServiceUsers();
  const staffQuery = useStaffList();
  const [logoutOpen, setLogoutOpen] = useState(false);
  // 홈 화면에 추가: Chrome·Edge는 설치 창, 아이폰 Safari는 안내 창. 이미 설치했거나 지원하지 않으면 줄을 숨긴다
  const installMode = useInstallMode();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  async function handleInstall() {
    if (installMode === "ios") {
      setIosGuideOpen(true);
      return;
    }
    if (await promptInstall()) toast.success("홈 화면에 추가했어요.");
  }
  const userCount = usersQuery.data ? activeServiceUsers(usersQuery.data).length + "명" : "–";
  const staffCount = staffQuery.data ? staffQuery.data.length + "명" : "–";

  // 담당자 관리 메뉴는 현재 목업에서 팀장 전용으로 표시되어 있다 (FR-80, FR-81 미확정)
  const canManageStaff = currentStaff?.role === "teamLead" || currentStaff?.role === "director";

  // 프로필·메뉴는 모바일(한 줄 목록)과 데스크톱(카드·타일)의 마크업이 달라 폭에 맞는 쪽 하나만 그린다
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const isTeamLead = currentStaff?.position === "팀장";
  const profileSubtitle = (currentStaff?.department ?? "") + " · " + (currentStaff?.position ?? "");

  // 메뉴 묶음. 모바일은 한 줄 목록, 데스크톱(1280+)은 같은 메뉴를 타일로 보여 준다
  const menuGroups: { title: string; items: MenuTileItem[] }[] = [
    {
      title: "이용자 관리",
      items: [
        { to: "/users", Icon: Users, title: "이용자 목록", description: "이용자 정보를 보고 고쳐요", count: userCount },
        { to: "/users/new", Icon: UserPlus, title: "이용자 등록", description: "새 이용자를 등록해요" },
      ],
    },
    {
      title: "파일 출력",
      items: [
        { to: "/exports/diaries", Icon: FileText, title: "일별활동일지 출력", description: "하루 일지를 기관 양식 문서로 내려받아요" },
        { to: "/exports/monthly", Icon: Printer, title: "월별활동일지 출력", description: "한 달 기록을 기관 양식 문서로 내려받아요" },
      ],
    },
    ...(canManageStaff
      ? [
          {
            title: "담당자 관리",
            items: [
              { to: "/staff", Icon: UserCog, title: "담당자 목록", description: "직원 계정과 역할을 관리해요", count: staffCount },
              { to: "/staff/new", Icon: UserPlus, title: "계정 추가", description: "새 직원 계정을 만들어요" },
            ],
          },
          {
            title: "일지 항목 관리",
            items: [
              { to: "/settings/participation", Icon: ListChecks, title: "참여 활동 관리", description: "일지에서 고르는 활동 목록을 정해요" },
              { to: "/settings/extra-fields", Icon: TextCursorInput, title: "추가 항목 관리", description: "일지에 더 적을 입력칸을 만들어요" },
              ...(REPORT_FORMS_ENABLED
                ? [{ to: "/settings/forms", Icon: FileCog, title: "출력 양식 관리", description: "출력할 문서 양식을 올려요" }]
                : []),
            ],
          },
        ]
      : []),
  ];

  return (
    <AppShell header={<MainHeader />} width="full">
      {/*
       * 모바일: 프로필 → 메뉴 묶음 → 설정 → 앱 버전 순으로 한 줄씩.
       * 데스크톱(1280+): 왼쪽에 프로필·설정을 묶은 칸, 오른쪽에 메뉴 타일.
       * 왼쪽 칸은 모바일에서 display: contents라 안의 항목이 order대로 메뉴 사이사이에 놓인다
       */}
      <div className="mx-auto flex w-full max-w-240 flex-col gap-3 xl:max-w-300 xl:flex-row xl:items-start xl:gap-8">
        {/* 화면 이름은 하단 탭에 있어 화면 낭독기용으로만 남긴다 */}
        <h1 className="sr-only">마이페이지</h1>

        <div className="contents xl:flex xl:w-80 xl:shrink-0 xl:flex-col xl:gap-4">
          {/* 데스크톱 프로필은 이름 첫 글자 동그라미와 소속을 크게 보여 페이지의 시작점이 되게 한다 */}
          {isDesktop ? (
            <Card variant="plain" className="flex flex-col items-center gap-3 px-5 pt-7 pb-5 text-center">
              <span
                aria-hidden
                className="flex size-16 items-center justify-center rounded-full bg-primary type-title text-primary-foreground"
              >
                {(currentStaff?.name ?? "담").slice(0, 1)}
              </span>
              <span className="flex flex-col items-center gap-1">
                <span className="flex items-center gap-2">
                  <span className="type-title">{currentStaff?.name ?? "담당자"}</span>
                  {isTeamLead ? (
                    <Badge variant="soft" tone="primary">
                      팀장
                    </Badge>
                  ) : null}
                </span>
                <span className="type-body text-muted-foreground">{profileSubtitle}</span>
              </span>
              <Button variant="outline" size="dense" block className="mt-2" asChild>
                <Link to="/profile">내 정보 보기</Link>
              </Button>
            </Card>
          ) : (
            <Card variant="list" className="order-1">
              <ListRowLink
                to="/profile"
                tall
                title={currentStaff?.name ?? "담당자"}
                subtitle={profileSubtitle}
                trailing={
                  isTeamLead ? (
                    <Badge variant="soft" tone="primary">
                      팀장
                    </Badge>
                  ) : undefined
                }
              />
            </Card>
          )}

          <section className="order-3 flex flex-col gap-2">
            <h2 className="px-1 type-heading">설정</h2>
            <Card variant="list">
              <label htmlFor="notify-new-log" className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3">
                <Bell className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 type-body font-medium">새 일지 알림 받기</span>
                  <Switch
                    id="notify-new-log"
                    checked={notifySettings.data?.notifyNewLog ?? false}
                    disabled={!notifySettings.data || updateNotify.isPending}
                    onCheckedChange={(value) => {
                      updateNotify.mutate(
                        { notifyNewLog: value },
                        {
                          onSuccess: () =>
                            toast.success(value ? "알림을 받도록 설정했어요." : "알림을 껐어요."),
                          onError: () => toast.error("알림 설정을 저장하지 못했어요. 다시 시도해 주세요."),
                        },
                      );
                    }}
                    aria-label="새 일지 알림 받기"
                  />
              </label>
              {installMode === "prompt" || installMode === "ios" ? (
                <>
                  <Separator />
                  <ListRowButton
                    leading={<Smartphone className="size-5 text-primary" aria-hidden />}
                    title="홈 화면에 추가"
                    // 아이폰은 바로 추가할 수 없어 누르면 안내가 뜬다는 걸 미리 알려 준다
                    subtitle={
                      installMode === "ios"
                        ? "Safari 공유 메뉴에서 직접 추가해요"
                        : "앱처럼 전체 화면으로 쓸 수 있어요"
                    }
                    trailing={
                      <span className="type-body text-muted-foreground">
                        {installMode === "ios" ? "방법 보기" : "추가"}
                      </span>
                    }
                    onClick={() => void handleInstall()}
                  />
                </>
              ) : null}
              <Separator />
              <ListRowLink
                to="/settings/password"
                leading={<KeyRound className="size-5 text-primary" aria-hidden />}
                title="비밀번호 변경"
              />
              <Separator />
              {/* 로그아웃은 메뉴 행 구조를 유지하고 일반 글자색을 쓴다 */}
              <ListRowButton
                leading={<LogOut className="size-5 text-foreground" aria-hidden />}
                title="로그아웃"
                showChevron={false}
                onClick={() => setLogoutOpen(true)}
              />
            </Card>
          </section>

          <p className="order-4 px-1 py-2 type-caption text-muted-foreground xl:py-0">앱 버전 {APP_VERSION}</p>
        </div>

        <div className="order-2 flex flex-col gap-3 xl:min-w-0 xl:flex-1 xl:gap-6">
          {menuGroups.map((group) => (
            <section key={group.title} className="flex flex-col gap-2 xl:gap-3">
              <h2 className="px-1 type-heading">{group.title}</h2>
              {isDesktop ? (
                // 묶음마다 타일 수만큼 칸을 나눠 한 줄을 빈칸 없이 채운다
                <div
                  className="grid gap-3"
                  style={{ gridTemplateColumns: `repeat(${group.items.length}, minmax(0, 1fr))` }}
                >
                  {group.items.map((item) => (
                    <MenuTile key={item.to} {...item} />
                  ))}
                </div>
              ) : (
                // 모바일: 한 줄 목록
                <Card variant="list">
                  {group.items.map((item, index) => (
                    <Fragment key={item.to}>
                      {index > 0 ? <Separator /> : null}
                      <ListRowLink
                        to={item.to}
                        leading={<item.Icon className="size-5 text-primary" aria-hidden />}
                        title={item.title}
                        trailing={
                          item.count ? (
                            <span className="tnum type-body text-muted-foreground">{item.count}</span>
                          ) : undefined
                        }
                      />
                    </Fragment>
                  ))}
                </Card>
              )}
            </section>
          ))}
        </div>
      </div>

      {/* 아이폰·아이패드 Safari는 버튼으로 바로 설치할 수 없어 방법을 안내한다 */}
      <Dialog open={iosGuideOpen} onOpenChange={setIosGuideOpen}>
        <DialogContent title="홈 화면에 추가하기" description="Safari에서 아래 순서로 추가할 수 있어요.">
          <ol className="flex flex-col gap-3 type-body">
            <li>
              <span className="tnum font-medium">1.</span> 공유 버튼{" "}
              <Share className="inline size-5 align-text-bottom text-primary" aria-label="공유 아이콘" />
              을 눌러요. 아이폰은 화면 아래, 아이패드는 위에 있어요.
            </li>
            <li>
              <span className="tnum font-medium">2.</span> 목록에서 <strong>홈 화면에 추가</strong>를 골라요.
            </li>
            <li>
              <span className="tnum font-medium">3.</span> 오른쪽 위 <strong>추가</strong>를 눌러요.
            </li>
          </ol>
          <DialogClose asChild>
            <Button block className="mt-5">
              확인
            </Button>
          </DialogClose>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="로그아웃할까요?"
        description="작성 중이지만 저장하지 않은 내용은 사라져요."
        confirmLabel="로그아웃"
        tone="default"
        onConfirm={() => {
          // 서버 로그아웃이 실패해도 이 기기의 로그인 상태는 비운다 (useLogout onSettled)
          logout.mutate(undefined, {
            onSettled: () => {
              discardDraft();
              navigate("/login", { replace: true });
            },
          });
        }}
      />
    </AppShell>
  );
}
