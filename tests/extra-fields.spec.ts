import { test, expect } from "./fixtures";
import { readFileSync } from "node:fs";
import PizZip from "pizzip";
import { diary, users, member, mockApi } from "./support";
import type { ExtraField } from "../src/api/types";
import type { Diary, ServiceUser, Staff } from "../src/types";
import { dailyRecordData } from "../src/services/dailyRecordService";
import { renderDailyRecordDocx } from "../src/lib/export/dailyRecordDocx";
import { checkReportForm } from "../src/lib/export/reportFormCheck";
import { extraFieldTag } from "../src/services/extraFieldService";

const meal: ExtraField = { id: "101", label: "식사량", order: 1, active: true };
const note: ExtraField = { id: "102", label: "보호자 전달사항", order: 2, active: true };
const hidden: ExtraField = { id: "103", label: "투약", order: 3, active: false };

/** 기본 일별 양식의 특이사항 칸 뒤에 추가 항목 표시를 붙인 양식 */
function dailyFormWith(tags: string): ArrayBuffer {
  const zip = new PizZip(Uint8Array.from(readFileSync("src/assets/forms/daily-record.template.docx")).buffer);
  const xml = zip.file("word/document.xml")!.asText();
  zip.file("word/document.xml", xml.replace("{notes}", "{notes}" + tags));
  return zip.generate({ type: "arraybuffer" });
}

function documentText(blob: ArrayBuffer): string {
  const xml = new PizZip(blob).file("word/document.xml")!.asText();
  return xml.replace(/<[^>]+>/g, "");
}

test("팀장은 추가 항목을 만들고 숨길 수 있다", async ({ page }) => {
  const calls = await mockApi(page, { role: "teamLead" });
  await page.goto("/mypage");
  await page.getByRole("link", { name: "추가 항목 관리" }).click();
  await expect(page.getByText("아직 추가 항목이 없어요", { exact: false })).toBeVisible();

  await page.getByLabel("추가할 항목 이름").fill("보호자 전달사항");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await expect(page.getByRole("button", { name: /보호자 전달사항/ })).toContainText("{보호자전달사항}");
  expect(calls.find((c) => c.path === "/extra-fields" && c.method === "POST")?.body).toEqual({ label: "보호자 전달사항" });

  await page.getByRole("button", { name: /보호자 전달사항/ }).click();
  await page.getByRole("button", { name: "숨기기", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /보호자 전달사항/ })).toContainText("숨김");
  expect(calls.find((c) => c.path === "/extra-fields/100" && c.method === "PUT")?.body).toEqual({ active: false });
});

test("담당자에게는 추가 항목 관리가 보이지 않는다", async ({ page }) => {
  await mockApi(page, { role: "staff" });
  await page.goto("/mypage");
  await expect(page.getByRole("heading", { name: "새 일지 알림 받기" }).or(page.getByText("새 일지 알림 받기"))).toBeVisible();
  await expect(page.getByRole("link", { name: "추가 항목 관리" })).toHaveCount(0);
});

test("일지 작성에 보이는 추가 항목만 나오고, 적은 값이 저장 요청에 들어간다", async ({ page }) => {
  const calls = await mockApi(page, { extraFields: [note, meal, hidden] });
  await page.goto("/diaries/new");
  await expect(page.getByRole("heading", { name: "추가 항목" })).toBeVisible();
  // 순서대로, 숨긴 항목은 빠진다
  const labels = page.locator('label[for^="extra-field-"]');
  await expect(labels).toHaveText(["식사량", "보호자 전달사항"]);

  await page.getByLabel("식사량").fill("절반 정도 먹음");
  await page.getByRole("button", { name: "작성 완료", exact: true }).click();
  await expect.poll(() => calls.find((c) => c.path === "/diaries" && c.method === "POST")?.body.extraFields).toEqual({
    "101": "절반 정도 먹음",
  });
});

test("추가 항목이 없으면 일지 작성에 섹션이 없다", async ({ page }) => {
  await mockApi(page);
  await page.goto("/diaries/new");
  await expect(page.getByRole("heading", { name: "특이사항" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "추가 항목" })).toHaveCount(0);
});

test("숨긴 항목이라도 이미 적은 값은 수정 화면과 상세 화면에 남는다", async ({ page }) => {
  const saved = { ...structuredClone(diary), extraFields: { "103": "점심 약 복용", "101": "" } };
  await mockApi(page, { role: "teamLead", diary: saved, extraFields: [meal, hidden] });
  await page.goto("/diaries/10");
  await expect(page.getByRole("heading", { name: "추가 항목" })).toBeVisible();
  await expect(page.getByText("점심 약 복용")).toBeVisible();
  await expect(page.getByText("식사량", { exact: true })).toHaveCount(0); // 적지 않은 항목은 상세에 없다

  await page.getByRole("button", { name: "수정하기", exact: true }).click();
  await expect(page.getByLabel("투약")).toHaveValue("점심 약 복용");
  await expect(page.getByText("지금은 숨긴 항목이에요.", { exact: false })).toBeVisible();

  // 내용을 다 지워도 저장하기 전까지는 칸이 남아서 다시 쓸 수 있다
  await page.getByLabel("투약").fill("");
  await expect(page.getByLabel("투약")).toBeVisible();
  await page.getByLabel("투약").fill("저녁 약 복용");
  await expect(page.getByLabel("투약")).toHaveValue("저녁 약 복용");
});

test("출력: 양식의 {항목이름}에 값이 채워지고, 적지 않은 항목은 빈칸", async () => {
  const value: Diary = { ...(structuredClone(diary) as Diary), extraFields: { "101": "절반 정도 먹음" } };
  const data = dailyRecordData(value, users[0] as ServiceUser, [member() as Staff], [meal, note]);
  const form = dailyFormWith("[식사:{식사량}][전달:{보호자전달사항}][원래:{보호자 전달사항}]");
  const text = documentText(await renderDailyRecordDocx(form, data).arrayBuffer());
  expect(text).toContain("[식사:절반 정도 먹음]");
  expect(text).toContain("[전달:]");
  expect(text).toContain("[원래:]");
  expect(text).toContain(value.notes);
});

test("출력: 추가 항목 목록을 못 불러와도 일별 출력은 내려받아진다", async ({ page }) => {
  await mockApi(page, { diaries: [structuredClone(diary) as Diary] });
  // 추가 항목 API가 없는 서버 (배포 전 운영 서버를 쓰는 미리보기 등). 나중에 등록한 경로가 먼저 걸린다
  const failed: number[] = [];
  await page.route((url) => url.pathname === "/api/extra-fields", (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "NOT_FOUND", message: "없는 주소" }) }));
  page.on("response", (response) => { if (new URL(response.url()).pathname === "/api/extra-fields") failed.push(response.status()); });

  await page.goto("/mypage");
  await page.getByRole("link", { name: "일별활동일지 출력" }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "출력 시작" }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toContain("일별활동일지.docx");
  expect(failed).toContain(404);
});

test("양식 검사: 추가 항목 이름은 앱이 채우는 칸으로 본다", () => {
  const form = dailyFormWith("{식사량}{보호자전달사항}{없는칸}");
  const tags = [meal, note].flatMap((f) => [extraFieldTag(f.label), f.label]);
  const checked = checkReportForm("양식.docx", form, "daily", tags);
  expect(checked.ok).toBe(true);
  expect(checked.filled).toEqual(expect.arrayContaining(["식사량", "보호자전달사항"]));
  expect(checked.unknownTags).toEqual(["없는칸"]);
  // 추가 항목을 알려 주지 않으면 앱에 없는 칸이다 (월별 양식에는 넣지 않는다)
  expect(checkReportForm("양식.docx", form, "daily").unknownTags).toEqual(["식사량", "보호자전달사항", "없는칸"]);
});
