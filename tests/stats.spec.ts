import { test, expect } from "./fixtures";
import { mockApi, summary, users } from "./support";
import { selectFocusActivity } from "../src/services/statsService";

for (const path of ["unknown", "__proto__", "constructor", "prototype", "toString", "null", "undefined", "weather", "all", "없는분류"]) {
  test(`11-04 없는 분류 ${path}`, async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/stats/" + encodeURIComponent(path));
    await expect(page.getByRole("heading", { name: "찾을 수 없는 화면" })).toBeVisible();
    expect(calls.filter((c) => c.path === "/stats/summary")).toHaveLength(0);
  });
}

for (const path of ["behaviors", "activities", "reaction", "preSupport", "condition"]) {
  for (const width of [360, 1366]) {
    test(`06-06 ${path} ${width} 기간 한 번 표시`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page);
      await page.goto("/stats/" + path);
      await expect(page.getByRole("button", { name: "2026년 11월", exact: true })).toBeVisible();
      await expect(page.getByText("2026년 11월", { exact: true })).toHaveCount(1);
    });
  }
}

for (const status of [400, 403, 404, 408, 409, 422, 429, 500, 502, 503]) {
  test(`11-07 조회 ${status} 실패는 0건 안내 없음`, async ({ page }) => {
    await mockApi(page, { statsStatus: status });
    await page.goto("/stats");
    await expect(page.getByRole("button", { name: "다시 시도", exact: true })).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText(/작성 완료 일지 .*건 기준/)).toHaveCount(0);
    await expect(page.getByText("기록 조회 실패", { exact: true })).toBeVisible();
  });
}

for (let index = 0; index < 10; index++) {
  test(`06-05 기본 활동/유효 선택 ${index}`, async () => {
    const data = summary();
    const labels = ["일상생활훈련", "예술활동", "새 활동 " + index];
    const counts = [0, index + 1, index + 3];
    data.participation = labels.map((label, i) => ({ label, count: counts[i] }));
    data.activities.reactionByParticipation = labels.map((label) => ({ label, reaction: [] }));
    expect(selectFocusActivity(data)).toBe(labels[2]);
    expect(selectFocusActivity(data, labels[0])).toBe(labels[0]); // 명시적으로 고른 0건 활동은 유지
    expect(selectFocusActivity(data, "사라진 활동")).toBe(labels[2]);
    data.participation = data.participation.map((item) => ({ ...item, count: 0 }));
    expect(selectFocusActivity(data)).toBe(labels[0]);
    data.activities.reactionByParticipation = [];
    expect(selectFocusActivity(data)).toBe("");
  });
}

for (const role of ["staff", "teamLead", "director"]) {
  for (const width of [360, 1366]) {
    test(`06-09 ${role} ${width} 종결 이용자 조회`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const calls = await mockApi(page, { role });
      await page.goto("/stats?userId=2");
      // 종결된 이용자는 따로 켜지 않아도 목록 맨 아래 '이용 종결' 묶음에서 고를 수 있다
      const trigger = page.locator("button[aria-label='통계 조회 이용자']");
      await expect(trigger).toContainText("종결 이용자 님 · 이용 종결");
      await expect(page.getByRole("checkbox", { name: "종결 이용자 포함" })).toHaveCount(0);
      await trigger.click();
      await expect(page.getByRole("listbox").getByText("이용 종결", { exact: true })).toBeVisible();
      await page.getByRole("option", { name: "가상 이용자 님" }).click();
      await expect(trigger).toContainText("가상 이용자");
      expect(calls.some((c) => c.path === "/stats/summary")).toBeTruthy();
    });
  }
}
for (const scenario of ["allClosed", "invalidId", "empty", "link"]) {
  test(`06-09 ${scenario}`, async ({ page }) => {
    await mockApi(page, { users: scenario === "empty" ? [] : scenario === "allClosed" ? [users[1]] : users });
    if (scenario === "link") {
      await page.goto("/users/2");
      await page.getByRole("link", { name: "지난 통계 보기" }).click();
      await expect(page.getByRole("combobox", { name: "통계 조회 이용자" })).toContainText("종결 이용자");
    } else {
      await page.goto("/stats?userId=missing");
      if (scenario === "empty") await expect(page.getByText(/통계를 볼 이용자가 없어요/)).toBeVisible();
      // 이용 중인 이용자가 없으면 종결된 이용자를 바로 보여 준다
      else if (scenario === "allClosed") await expect(page.getByRole("combobox", { name: "통계 조회 이용자" })).toContainText("종결 이용자");
      else await expect(page.getByRole("combobox", { name: "통계 조회 이용자" })).toContainText("가상 이용자");
    }
  });
}

for (const width of [320, 360, 375, 390, 414, 480, 640, 768, 1366, 1920]) {
  test(`06-07 ${width} 통계 카드 넘침 없음`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page);
    await page.goto("/stats/activities");
    const description = page.getByText("활동 종류", { exact: true });
    await expect(description).toBeVisible();
    expect(await description.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}

// 열린 목록을 닫으려고 선택칸을 다시 누르면 닫혀야 한다 (터치에서는 이어 오는 click 때문에 다시 열리던 문제)
for (const touch of [false, true]) test.describe(touch ? "터치" : "마우스", () => {
  test.use({ hasTouch: touch, isMobile: touch, viewport: { width: 390, height: 844 } });
  test("이용자 선택칸을 다시 누르면 목록이 닫힌다", async ({ page }) => {
    await mockApi(page);
    await page.goto("/stats");
    const trigger = page.locator("button[aria-label='통계 조회 이용자']");
    await expect(trigger).toContainText("가상 이용자");
    const box = (await trigger.boundingBox())!;
    const press = () => touch
      ? page.touchscreen.tap(box.x + 40, box.y + box.height / 2)
      : page.mouse.click(box.x + 40, box.y + box.height / 2);
    await press();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.waitForTimeout(300);
    await press();
    await page.waitForTimeout(600);
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(trigger).toHaveAttribute("data-state", "closed");
    // 조금 뒤 다시 누르면 정상으로 열린다
    await press();
    await expect(page.getByRole("listbox")).toBeVisible();
  });
});

// 마지막으로 고른 이용자·기간은 새로고침하거나 다른 탭에 다녀와도 그대로다 (앱을 닫기 전까지)
test("통계 이용자·기간 선택을 기억한다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  await page.goto("/stats");
  const trigger = page.locator("button[aria-label='통계 조회 이용자']");
  await expect(trigger).toContainText("가상 이용자");
  await trigger.click();
  await page.getByRole("option", { name: "종결 이용자 님" }).click();
  await expect(trigger).toContainText("종결 이용자");
  await page.getByRole("button", { name: "2026년 11월", exact: true }).click();
  await page.getByRole("list", { name: "월" }).getByRole("button", { name: "9월", exact: true }).click();
  await page.getByRole("button", { name: "기간 적용", exact: true }).click();
  const period = page.getByRole("button", { name: "2026년 9월", exact: true });
  await expect(period).toBeVisible();

  const expectRemembered = async () => {
    await expect(trigger).toContainText("종결 이용자");
    await expect(period).toBeVisible();
  };
  await page.reload();
  await expectRemembered();
  await page.getByRole("link", { name: "홈", exact: true }).first().click();
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole("link", { name: "통계", exact: true }).first().click();
  await expectRemembered();
  // 저장 값이 깨져 있으면 기본값으로 연다
  await page.evaluate(() => sessionStorage.setItem("wonkwang:stats-selection", "{깨진 값"));
  await page.reload();
  await expect(trigger).toContainText("가상 이용자");
  await expect(page.getByRole("button", { name: "2026년 11월", exact: true })).toBeVisible();
});

// 그래프는 처음 그릴 때 차오르고, 이용자를 바꾸면 이미 불러온 결과여도 다시 차오른다
test.describe("통계 그래프 차오르기", () => {
  const withBars = () => {
    const data = summary();
    data.participation = [{ label: "예술활동", count: 3 }, { label: "일상생활훈련", count: 1 }];
    return data;
  };
  const bar = (page: import("@playwright/test").Page) => page.locator(".animate-chart-grow").first();

  test("이용자를 바꾸면 다시 차오른다", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page, { stats: withBars() });
    await page.goto("/stats");
    await expect(bar(page)).toBeVisible();
    expect(await bar(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("chart-grow");

    const trigger = page.locator("button[aria-label='통계 조회 이용자']");
    await trigger.click();
    await page.getByRole("option", { name: "종결 이용자 님" }).click();
    await expect(trigger).toContainText("종결 이용자");
    await expect(bar(page)).toBeVisible();
    // 이미 불러온 이용자로 돌아가면 로딩 없이 바로 그려진다. 그래도 막대를 새로 그려야 다시 차오른다
    await bar(page).evaluate((el) => el.setAttribute("data-old", ""));
    await trigger.click();
    await page.getByRole("option", { name: "가상 이용자 님" }).click();
    await expect(trigger).toContainText("가상 이용자");
    await expect(bar(page)).toBeVisible();
    await expect(page.locator(".animate-chart-grow[data-old]")).toHaveCount(0);
  });

  test("움직임 줄이기 설정이면 바로 그린다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page, { stats: withBars() });
    await page.goto("/stats");
    await expect(bar(page)).toBeVisible();
    const seconds = await bar(page).evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
    expect(seconds).toBeLessThan(0.01);
    // recharts 추이 막대도 애니메이션 없이 그려 건수 라벨이 바로 보인다
    await expect(page.locator("svg text", { hasText: "0건" }).first()).toBeVisible({ timeout: 1000 });
  });
});

// 기간 선택 창: 모바일은 아래에서 올라오는 시트, 데스크톱은 사이드바를 뺀 본문 영역 가운데
for (const width of [390, 1280, 1920]) {
  test(`기간 선택 창 위치 ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page);
    await page.goto("/stats");
    await page.getByRole("button", { name: "2026년 11월", exact: true }).click();
    const box = (await page.getByRole("dialog").boundingBox())!;
    if (width < 1280) {
      expect(Math.round(box.y + box.height)).toBe(900);
    } else {
      const contentCenter = 248 + (width - 248) / 2;
      expect(Math.abs(box.x + box.width / 2 - contentCenter)).toBeLessThan(2);
      expect(Math.abs(box.y + box.height / 2 - 450)).toBeLessThan(2);
    }
  });
}
