import type { ExtraField } from "@/api/types";

/**
 * 추가 항목 (팀장·국장이 일지에 더하는 글자 입력 칸) 규칙.
 * 출력 양식에서는 {이름}을 띄어쓰기 없이 쓴다. 서버도 띄어쓰기만 다른 이름은 같은 이름으로 막는다.
 */

/** 출력 양식에 쓰는 표시 이름 ("보호자 전달사항" → 보호자전달사항) */
export function extraFieldTag(label: string): string {
  return label.replace(/\s/g, "");
}

function byOrder(a: ExtraField, b: ExtraField) {
  return a.order - b.order || Number(a.id) - Number(b.id);
}

/**
 * 일지 작성 화면에 보일 항목: 보이는 항목 + 숨겼지만 이 일지에 값이 있는 항목, 순서대로.
 * 숨긴 항목은 "값이 있는지"가 아니라 "이 일지에 그 항목 값이 들어 있는지(키가 있는지)"로 본다.
 * 글자 수로 판단하면 내용을 다 지우는 순간 칸이 사라져 다시 쓸 수 없다.
 * 서버는 빈 값을 저장하지 않으므로, 지운 채로 저장하면 다음에 열 때는 칸이 없다.
 */
export function visibleExtraFields(fields: readonly ExtraField[], values: Record<string, string>): ExtraField[] {
  return fields.filter((field) => field.active || values[field.id] !== undefined).sort(byOrder);
}

/** 이 일지에 적은 추가 항목 값 (상세·출력용). 값이 없는 항목과 목록에 없는 id는 뺀다 */
export function filledExtraFields(
  fields: readonly ExtraField[],
  values: Record<string, string> | undefined,
): { field: ExtraField; value: string }[] {
  return [...fields]
    .sort(byOrder)
    .map((field) => ({ field, value: values?.[field.id]?.trim() ?? "" }))
    .filter((entry) => entry.value);
}

/**
 * 출력 양식에 넣을 값 { 표시 이름: 값 }. 모든 항목을 넣어서, 적지 않은 항목은 빈칸으로 나온다.
 * 띄어쓰기를 뺀 이름과 원래 이름 둘 다 넣는다 ({보호자전달사항}, {보호자 전달사항})
 */
export function extraFieldReportValues(
  fields: readonly ExtraField[],
  values: Record<string, string> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) {
    const value = values?.[field.id]?.trim() ?? "";
    out[extraFieldTag(field.label)] = value;
    out[field.label] = value;
  }
  return out;
}
