import { test, expect } from "./fixtures";
import { mockApi } from "./support";

// 마이페이지: 모바일은 한 줄 목록, 데스크톱(1280+)은 왼쪽 프로필·설정 + 오른쪽 메뉴 타일. 메뉴 링크는 폭마다 하나씩만 있다
for (const width of [390, 1280, 1920]) {
  test(`마이페이지 ${width} 메뉴 배치`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, { role: "teamLead" });
    await page.goto("/mypage");
    for (const href of ["/users", "/users/new", "/exports/diaries", "/exports/monthly", "/staff", "/staff/new", "/settings/participation", "/settings/extra-fields"]) {
      await expect(page.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    const desktop = width >= 1280;
    await expect(page.getByRole("link", { name: "내 정보 보기" })).toHaveCount(desktop ? 1 : 0);
    // 데스크톱 타일에는 한 줄 설명이 붙는다
    await expect(page.getByText("하루 일지를 기관 양식 문서로 내려받아요")).toHaveCount(desktop ? 1 : 0);
    // 같은 묶음의 타일은 한 줄에 나란히 놓인다
    const users = (await page.locator('a[href="/users"]').boundingBox())!;
    const newUser = (await page.locator('a[href="/users/new"]').boundingBox())!;
    expect(Math.abs(users.y - newUser.y) < 1).toBe(desktop);
    // 설정은 데스크톱에서 메뉴 왼쪽 칸에 있다
    const settings = (await page.getByRole("switch", { name: "새 일지 알림 받기" }).boundingBox())!;
    expect(settings.x < users.x).toBe(desktop);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}

test("마이페이지 창 폭을 바꾸면 배치가 바뀐다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockApi(page);
  await page.goto("/mypage");
  await expect(page.getByRole("link", { name: "내 정보 보기" })).toBeVisible();
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(page.getByRole("link", { name: "내 정보 보기" })).toHaveCount(0);
  await expect(page.locator('a[href="/profile"]')).toHaveCount(1);
});
