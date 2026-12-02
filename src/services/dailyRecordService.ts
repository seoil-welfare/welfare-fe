import { behaviorDetailLabel, behaviorTypeLabel, OTHER_LABEL, temperatureLabel } from "@/data/catalog";
import { behaviorEntries, labelsOf, sortActivities } from "@/services/diaryService";
import { parseISODate, weekdayLabel } from "@/lib/utils";
import type { ExtraField } from "@/api/types";
import { extraFieldReportValues } from "@/services/extraFieldService";
import type { Activity, Diary, ServiceUser, Staff } from "@/types";

/**
 * 일일 기록지(docx) 출력용 값 만들기.
 * 일지 1건을 템플릿(src/assets/forms/daily-record.template.docx)의 자리표시자 값으로 바꾸는 순수 함수다.
 * 파일을 만드는 일은 하지 않는다 — 여기서는 '무엇을 적을지'만 정한다.
 *
 * 규칙
 * - 한 칸에 값이 여러 개면 줄바꿈(\n)으로 잇는다. 템플릿을 채울 때 linebreaks 옵션이 Word 줄바꿈으로 바꾼다
 * - '기타'에 직접 입력이 있으면 '기타(입력값)'으로 적는다
 * - 도전적 행동은 '영역 - 항목'으로 적는다 (양식 안내문, 예: 파괴행동 - 물건 던지기)
 * - 결재란(담당/팀장)은 손 서명용이라 값을 만들지 않는다
 */

/** 활동 표 한 줄. 키 이름이 템플릿의 {time}, {participation} … 과 같다 */
export interface DailyRecordRow {
  time: string;
  participation: string;
  detail: string;
  preSupport: string;
  reaction: string;
  positiveSupport: string;
  /** 도전적 행동 여부 체크칸: 선택된 쪽이 ■, 아닌 쪽이 □ */
  noneMark: "■" | "□";
  someMark: "■" | "□";
  behaviors: string;
}

/** 템플릿 전체 값. 키 이름이 템플릿의 자리표시자와 같다 */
export interface DailyRecordData {
  clientName: string;
  authorName: string;
  behaviorCount: number;
  behaviorRecords: { time: string; behaviors: string; support: string }[];
  /** 생년월일 6자리 (YYMMDD) */
  birth6: string;
  year: number;
  month: number;
  day: number;
  /** 월, 화 … (양식에 '요일'이 이미 적혀 있다) */
  weekday: string;
  weather: string;
  /** 따뜻함(20~27℃). 고르지 않았으면 빈 글자 */
  temperature: string;
  condition: string;
  activities: DailyRecordRow[];
  notes: string;
  /** 추가 항목 값 { 표시 이름: 값 }. 양식의 {식사량} 같은 표시를 채운다. 적지 않은 항목은 빈 글자 */
  extras: Record<string, string>;
}

const CHECKED = "■";
const UNCHECKED = "□";

/** 가상이용자 A_2026-09-21_일일기록지.docx — 파일 이름에 못 쓰는 글자는 _로 바꾼다 */
export function dailyRecordFileName(diary: Diary, client: ServiceUser): string {
  const name = client.name.replace(/[\\/:*?"<>|]/g, "_");
  return name + "_" + diary.date + "_일별활동일지.docx";
}

/** 가상이용자 A_2026-10-01~2026-10-31_일지모음.docx (일지 모아 출력) */
export function diaryBundleFileName(client: ServiceUser, from: string, to: string): string {
  const name = client.name.replace(/[\\/:*?"<>|]/g, "_");
  return name + "_" + from + "~" + to + "_일별활동일지.docx";
}

/** 2001-03-05 → 010305 */
export function toBirth6(birthDate: string): string {
  return birthDate.replaceAll("-", "").slice(2, 8);
}

/** 도전적 행동을 '영역 - 항목' 줄 목록으로. 상위 '기타'는 세부 항목이 없어 '기타(내용)'만 적는다 */
export function behaviorLines(activity: Activity): string[] {
  return behaviorEntries(activity).map((entry) => {
    const area = behaviorTypeLabel(entry.type);
    if (entry.type === "other") return labelsOf([OTHER_LABEL], entry.otherText)[0];
    return area + " - " + labelsOf([behaviorDetailLabel(entry.type, entry.detailId)], entry.otherText)[0];
  });
}

function toRow(activity: Activity): DailyRecordRow {
  const lines = (selected: readonly string[], otherText?: string) => labelsOf(selected, otherText).join("\n");
  return {
    // 양식 예시처럼 시작 / ~ / 종료를 세 줄로 적는다
    time: [activity.startTime, "~", activity.endTime].filter(Boolean).join("\n"),
    participation: lines(activity.participation, activity.participationOther),
    detail: activity.detail,
    preSupport: lines(activity.preSupport, activity.preSupportOther),
    reaction: lines(activity.reaction, activity.reactionOther),
    positiveSupport: lines(activity.positiveSupport, activity.positiveSupportOther),
    noneMark: activity.hasBehavior ? UNCHECKED : CHECKED,
    someMark: activity.hasBehavior ? CHECKED : UNCHECKED,
    behaviors: behaviorLines(activity).join("\n"),
  };
}

export function dailyRecordData(
  diary: Diary,
  client: ServiceUser,
  staff: readonly Staff[] = [],
  extraFields: readonly ExtraField[] = [],
): DailyRecordData {
  if (diary.userId !== client.id || diary.status !== "completed") throw new Error("대상 이용자의 작성 완료 일지만 출력할 수 있어요.");
  const date = parseISODate(diary.date);
  const activities = sortActivities(diary.activities).map(toRow);
  return {
    clientName: client.name,
    authorName: staff.find((person) => person.id === diary.authorId)?.name ?? "",
    behaviorCount: diary.activities.reduce((sum, activity) => sum + behaviorLines(activity).length, 0),
    behaviorRecords: activities.filter((row) => row.behaviors).map((row) => ({
      time: row.time, behaviors: row.behaviors,
      support: [row.preSupport && "사전 지원: " + row.preSupport, row.positiveSupport && "긍정행동지원: " + row.positiveSupport].filter(Boolean).join("\n"),
    })),
    birth6: toBirth6(client.birthDate),
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    weekday: weekdayLabel(diary.date),
    weather: diary.weather,
    temperature: temperatureLabel(diary.temperature),
    condition: labelsOf([diary.condition], diary.conditionOther)[0],
    // 일지 상세 화면과 같은 순서(시작 시간순)로 적는다
    activities,
    notes: diary.notes,
    extras: extraFieldReportValues(extraFields, diary.extraFields),
  };
}
