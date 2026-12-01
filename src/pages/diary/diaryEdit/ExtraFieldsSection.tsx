import { FormSection } from "@/components/common/FormSection";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { useExtraFields } from "@/api/queries";
import { visibleExtraFields } from "@/services/extraFieldService";
import type { DiaryDraft } from "@/types";

/** 백엔드 검사와 같다 (한 칸 2000자) */
const MAX_VALUE = 2000;

/**
 * 추가 항목 (팀장·국장이 '추가 항목 관리'에서 만든 글자 입력 칸).
 * - 보이는 항목만 보여 준다. 숨긴 항목이라도 이 일지에 이미 적은 값이 있으면 남겨서 고칠 수 있게 한다
 * - 항목이 하나도 없으면 섹션을 그리지 않는다. 목록을 못 불러와도 일지 작성은 막지 않는다
 */
export function ExtraFieldsSection({
  draft,
  onChange,
}: {
  draft: DiaryDraft;
  onChange: (partial: Partial<DiaryDraft>) => void;
}) {
  const query = useExtraFields();
  const values = draft.extraFields ?? {};
  const fields = visibleExtraFields(query.data ?? [], values);
  if (fields.length === 0) return null;

  return (
    <FormSection title="추가 항목">
      {fields.map((field) => (
        <Field key={field.id}>
          <FieldLabel htmlFor={"extra-field-" + field.id}>{field.label}</FieldLabel>
          <Textarea
            id={"extra-field-" + field.id}
            value={values[field.id] ?? ""}
            maxLength={MAX_VALUE}
            className="min-h-20"
            onChange={(event) => onChange({ extraFields: { ...values, [field.id]: event.target.value } })}
          />
          {!field.active ? <FieldDescription>지금은 숨긴 항목이에요. 이미 적은 내용만 남아 있어요.</FieldDescription> : null}
        </Field>
      ))}
    </FormSection>
  );
}
