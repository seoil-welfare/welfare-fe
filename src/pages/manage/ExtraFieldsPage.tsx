import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { FormSection } from "@/components/common/FormSection";
import { ListRowButton } from "@/components/common/ListRow";
import { EmptyState } from "@/components/common/states";
import { QueryGate } from "@/components/common/QueryGate";
import { errorMessage, isApiError } from "@/api/errors";
import { combineQueries, useAddExtraField, useExtraFields, useUpdateExtraField } from "@/api/queries";
import type { ExtraField, ExtraFieldUpdate } from "@/api/types";
import { extraFieldTag } from "@/services/extraFieldService";

/**
 * 추가 항목 관리 (팀장·국장). 마이페이지 > 일지 항목 관리에서 들어온다.
 * 일지 기본 항목에 없는 글자 입력 칸(예: 식사량)을 만든다. 일지 작성 화면의 '추가 항목'에 나오고,
 * 출력 양식에서는 {이름}(띄어쓰기 없이)으로 값이 채워진다.
 * 지우지 않고 숨긴다. 숨긴 항목은 새 일지에서만 빠지고 지난 일지의 값은 남는다.
 * 화면은 역할 가드, 저장 권한은 서버가 검사한다.
 */

/** 백엔드 extra_field.name 길이와 같다 */
const MAX_LABEL = 20;

export function ExtraFieldsPage() {
  const query = useExtraFields();
  return (
    <AppShell header={<AppHeader title="추가 항목 관리" backTo="/mypage" />} width="form">
      <QueryGate state={combineQueries([query])}>{() => <ExtraFieldList items={query.data!} />}</QueryGate>
    </AppShell>
  );
}

function ExtraFieldList({ items }: { items: ExtraField[] }) {
  const [editing, setEditing] = useState<ExtraField | null>(null);
  const sorted = [...items].sort((a, b) => a.order - b.order);
  const hiddenCount = items.filter((item) => !item.active).length;

  return (
    <div className="flex flex-col gap-3">
      <AddExtraFieldForm />

      <section className="flex flex-col gap-2">
        {items.length === 0 ? (
          <EmptyState message="아직 추가 항목이 없어요. 기관 양식에 있는데 일지에 없는 칸을 위에서 추가해 보세요." />
        ) : (
          <>
            <p className="px-1 tnum type-caption text-muted-foreground">
              추가 항목 {items.length}개{hiddenCount > 0 ? " · 숨김 " + hiddenCount + "개" : ""}
            </p>
            <Card variant="list">
              <ul className="divide-y divide-border">
                {sorted.map((item) => (
                  <li key={item.id}>
                    <ListRowButton
                      title={item.label}
                      subtitle={"출력 양식: {" + extraFieldTag(item.label) + "}"}
                      trailing={
                        !item.active ? (
                          <Badge variant="soft" tone="neutral">
                            숨김
                          </Badge>
                        ) : undefined
                      }
                      onClick={() => setEditing(item)}
                    />
                  </li>
                ))}
              </ul>
            </Card>
            <p className="px-1 type-caption break-keep text-muted-foreground">
              숨긴 항목은 새 일지에 나오지 않아요. 지난 일지에 적은 내용은 그대로 남아요.
            </p>
          </>
        )}
      </section>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing ? <EditExtraFieldDialog key={editing.id} item={editing} onDone={() => setEditing(null)} /> : null}
      </Dialog>
    </div>
  );
}

function AddExtraFieldForm() {
  const add = useAddExtraField();
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string>();

  function submit() {
    if (add.isPending) return;
    if (!label.trim()) {
      setError("추가할 항목 이름을 입력해 주세요.");
      return;
    }
    add.mutate(label.trim(), {
      onSuccess: (created) => {
        toast.success("'" + created.label + "'을 추가했어요.", { description: "일지 작성 화면 맨 아래에 나와요." });
        setLabel("");
        setError(undefined);
      },
      // 이름 중복(409)·형식 오류·개수 초과(400)는 입력란에, 그 밖에는 알림으로
      onError: (err) => {
        if (isApiError(err) && (err.status === 409 || err.status === 400)) {
          setError(errorMessage(err));
          return;
        }
        toast.error("항목을 추가하지 못했어요.", { description: errorMessage(err) });
      },
    });
  }

  return (
    <FormSection title="항목 추가">
      <Field>
        <FieldLabel htmlFor="extra-field-new" className="sr-only">
          추가할 항목 이름
        </FieldLabel>
        <div className="flex gap-2">
          <Input
            id="extra-field-new"
            value={label}
            maxLength={MAX_LABEL}
            placeholder="예: 식사량"
            aria-invalid={error ? true : undefined}
            onChange={(event) => setLabel(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) submit(); // 한글 조합 중 Enter는 무시
            }}
          />
          <Button className="shrink-0" onClick={submit} disabled={add.isPending}>
            {add.isPending ? "추가 중…" : "추가"}
          </Button>
        </div>
        <FieldError>{error}</FieldError>
        <FieldDescription>일지에 글로 적는 칸이 생겨요. 통계에는 들어가지 않아요.</FieldDescription>
      </Field>
    </FormSection>
  );
}

function EditExtraFieldDialog({ item, onDone }: { item: ExtraField; onDone: () => void }) {
  const update = useUpdateExtraField();
  const [label, setLabel] = useState(item.label);
  const [error, setError] = useState<string>();

  function save(input: ExtraFieldUpdate, doneMessage: string) {
    if (update.isPending) return;
    update.mutate(
      { id: item.id, input },
      {
        onSuccess: () => {
          toast.success(doneMessage);
          onDone();
        },
        onError: (err) => {
          if (isApiError(err) && (err.status === 409 || err.status === 400)) {
            setError(errorMessage(err));
            return;
          }
          toast.error("항목을 바꾸지 못했어요.", { description: errorMessage(err) });
        },
      },
    );
  }

  function saveLabel() {
    const next = label.trim();
    if (!next) {
      setError("항목 이름을 입력해 주세요.");
      return;
    }
    if (next === item.label) {
      onDone();
      return;
    }
    save({ label: next }, "이름을 '" + next + "'(으)로 바꿨어요.");
  }

  return (
    <DialogContent
      title="추가 항목 수정"
      description="이름을 바꾸면 출력 양식의 표시도 새 이름으로 바꿔야 해요."
    >
      <div className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor="extra-field-label">항목 이름</FieldLabel>
          <Input
            id="extra-field-label"
            value={label}
            maxLength={MAX_LABEL}
            aria-invalid={error ? true : undefined}
            onChange={(event) => setLabel(event.target.value)}
          />
          <FieldError>{error}</FieldError>
          <FieldDescription>출력 양식: {"{" + extraFieldTag(label.trim() || item.label) + "}"}</FieldDescription>
        </Field>

        <div className="flex gap-3">
          <Button
            variant="outline"
            block
            disabled={update.isPending}
            onClick={() =>
              item.active
                ? save({ active: false }, "'" + item.label + "'을 숨겼어요.")
                : save({ active: true }, "'" + item.label + "'을 다시 보이게 했어요.")
            }
          >
            {item.active ? "숨기기" : "다시 보이기"}
          </Button>
          <Button block disabled={update.isPending} onClick={saveLabel}>
            {update.isPending ? "저장 중…" : "이름 저장"}
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}
