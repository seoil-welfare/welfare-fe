import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import type { DailyRecordData } from "@/services/dailyRecordService";
import { withKoreanLabels } from "@/services/reportFormFields";

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * 일일 기록지 템플릿에 값을 채워 docx 파일(Blob)을 만든다.
 * 템플릿 파일을 불러오는 일과 내려받게 하는 일은 하지 않는다 (downloadDailyRecord.ts가 맡는다).
 * 브라우저 전용 기능을 쓰지 않아서 Node 검증 스크립트에서도 그대로 부를 수 있다.
 *
 * - paragraphLoop: {#activities}…{/activities}가 표 한 줄 안에 있으면 그 줄을 활동 수만큼 복사한다
 * - linebreaks: 값 안의 \n을 Word 줄바꿈으로 바꾼다 (한 칸에 값이 여러 개일 때)
 * - nullGetter: 값이 없는 자리표시자는 'undefined' 대신 빈칸으로 둔다
 * - 기관 양식의 한글 표시({이용자이름} 등)도 같은 값으로 채운다 (reportFormFields.ts)
 */
export function renderDailyRecordDocx(template: ArrayBuffer, data: DailyRecordData): Blob {
  return render(new PizZip(template), reportValues(data));
}

/**
 * 양식에 넣을 값: 기본 항목(영어·한글 표시) + 추가 항목({식사량} 등).
 * 추가 항목 이름은 서버가 기본 항목 이름과 겹치지 않게 막지만, 혹시 겹치면 기본 항목이 이긴다
 */
function reportValues(data: DailyRecordData): Record<string, unknown> {
  const { extras, ...base } = data;
  return { ...extras, ...withKoreanLabels("daily", base) };
}

/**
 * 일지 여러 건을 일일 기록지 한 파일로 만든다. 하루가 한 페이지에서 시작한다 (일지 모아 출력).
 * 양식 파일을 따로 두지 않고 단건 양식을 반복형으로 바꿔 쓴다. 양식을 고치면 두 출력에 함께 반영된다.
 */
export function renderDailyRecordBundleDocx(template: ArrayBuffer, records: DailyRecordData[]): Blob {
  return render(toBundleTemplate(new PizZip(template)), {
    records: records.map((record, index) => ({
      ...reportValues(record),
      pageBreak: index > 0 ? PAGE_BREAK_PARAGRAPH : "",
    })),
  });
}

function render(zip: PizZip, data: object): Blob {
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => "",
  });
  doc.render(data);
  return doc.getZip().generate({ type: "blob", mimeType: DOCX_MIME, compression: "DEFLATE" });
}

const DOCUMENT_XML = "word/document.xml";

/** 두 번째 일지부터 새 페이지에서 시작하려고 넣는, 표 밖의 독립된 페이지 나누기 문단 */
const PAGE_BREAK_PARAGRAPH = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

/**
 * 본문 전체를 {#records}…{/records}로 감싸 일지 수만큼 반복하게 한다.
 * 두 번째 일지부터는 본문 맨 앞, 표 밖의 별도 문단에 페이지 나누기를 넣는다.
 * Word·한글은 표 칸(w:tc) 안의 페이지 나누기를 무시하므로 표(제목+결재 표 포함) 앞에 독립된 문단으로 둬야 한다.
 * {@pageBreak}는 docxtemplater의 rawxml 모듈 문법으로, 값이 그 문단(<w:p>) 전체를 그대로 대신한다.
 * 값이 빈 문자열이면 문단이 통째로 사라져서 (일반 {tag} 치환과 달리 빈 문단이 남지 않음) 첫 일지 위에 빈 줄이 생기지 않는다.
 */
function toBundleTemplate(zip: PizZip): PizZip {
  const xml = zip.file(DOCUMENT_XML)?.asText() ?? "";
  const tagParagraph = (tag: string) => "<w:p><w:r><w:t>" + tag + "</w:t></w:r></w:p>";
  const pageBreakSlot = "<w:p><w:r><w:t>{@pageBreak}</w:t></w:r></w:p>";

  const bodyStart = xml.indexOf("<w:body>") + "<w:body>".length;
  const sectionStart = xml.lastIndexOf("<w:sectPr");
  if (bodyStart < "<w:body>".length || sectionStart < bodyStart) {
    throw new Error("일일 기록지 양식의 구조가 예상과 달라요.");
  }

  zip.file(
    DOCUMENT_XML,
    xml.slice(0, bodyStart) +
      tagParagraph("{#records}") +
      pageBreakSlot +
      xml.slice(bodyStart, sectionStart) +
      tagParagraph("{/records}") +
      xml.slice(sectionStart),
  );
  return zip;
}
