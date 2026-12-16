import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const SelectValue = SelectPrimitive.Value;

/*
 * 앱의 드롭박스 모양은 하나다: 목록이 선택칸 아래에 붙어서 한 상자처럼 펼쳐진다.
 *  - 닫혔을 때 흰 바탕 상자. 열리면 같은 테두리로 이어지고 사이에 옅은 구분선
 *  - 고른 줄은 바탕색으로 표시하고, 4줄 반만 보여서 아래에 더 있다는 걸 알린다
 *  - 열면 아래로 펼쳐지고 닫으면 접힌다 (globals.css dropdown-open / dropdown-close)
 */

/**
 * 열린 목록을 닫으려고 선택칸을 다시 누르면 Radix는 '바깥을 눌렀다'로 닫은 뒤,
 * 터치에서는 이어서 오는 click을 '선택칸을 눌렀다'로 받아 다시 연다.
 * 닫을 때 누른 곳이 선택칸이었으면 바로 이어지는 열기 한 번을 막는다.
 */
interface ReopenGuard {
  trigger: React.MutableRefObject<HTMLButtonElement | null>;
  blockedUntil: React.MutableRefObject<number>;
  /** 마지막으로 목록을 다룬 게 마우스·터치인지. 그렇게 닫았으면 선택칸에 포커스 표시를 남기지 않는다 */
  usedPointer: React.MutableRefObject<boolean>;
}
const ReopenGuardContext = React.createContext<ReopenGuard | null>(null);
/** 닫은 뒤 이 시간 안에 오는 열기만 막는다. 다시 열고 싶으면 잠시 뒤 누르면 된다 */
const REOPEN_BLOCK_MS = 500;

/**
 * 닫을 때 목록이 접히는 동안(globals.css dropdown-close 200ms) 선택칸도 열린 모양을 유지해야
 * 둘이 이어져 보인다. 그동안 true다
 */
const ClosingContext = React.createContext(false);
const CLOSE_ANIMATION_MS = 200;

export function Select({ onOpenChange, ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  const trigger = React.useRef<HTMLButtonElement | null>(null);
  const blockedUntil = React.useRef(0);
  const usedPointer = React.useRef(false);
  const guard = React.useMemo(() => ({ trigger, blockedUntil, usedPointer }), []);
  const [closing, setClosing] = React.useState(false);
  const closingTimer = React.useRef<number>(undefined);
  React.useEffect(() => () => window.clearTimeout(closingTimer.current), []);
  return (
    <ReopenGuardContext.Provider value={guard}>
      <ClosingContext.Provider value={closing}>
        <SelectPrimitive.Root
          {...props}
          onOpenChange={(open) => {
            window.clearTimeout(closingTimer.current);
            setClosing(!open);
            if (!open) closingTimer.current = window.setTimeout(() => setClosing(false), CLOSE_ANIMATION_MS);
            onOpenChange?.(open);
          }}
        />
      </ClosingContext.Provider>
    </ReopenGuardContext.Provider>
  );
}

export const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger> & {
    triggerSize?: "default" | "dense";
  }
>(({ className, children, triggerSize = "default", onPointerDown, onClick, ...props }, ref) => {
  const guard = React.useContext(ReopenGuardContext);
  const closing = React.useContext(ClosingContext);
  const setRef = (node: HTMLButtonElement | null) => {
    if (guard) guard.trigger.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };
  // preventDefault하면 Radix가 여는 처리를 건너뛴다
  const blockReopen = (event: React.SyntheticEvent) => {
    if (guard && performance.now() < guard.blockedUntil.current) event.preventDefault();
  };
  return (
    <SelectPrimitive.Trigger
      ref={setRef}
      data-closing={closing ? "" : undefined}
      onPointerDown={(event) => {
        blockReopen(event);
        onPointerDown?.(event);
      }}
      onClick={(event) => {
        blockReopen(event);
        onClick?.(event);
      }}
      className={cn(
        "group flex w-full items-center justify-between gap-2 rounded-control border border-input/40 bg-card px-3",
        "type-input text-foreground transition-colors duration-150",
        "data-[placeholder]:text-muted-foreground",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-[invalid=true]:border-2 aria-[invalid=true]:border-destructive",
        // 열리면 아래 모서리를 펴고, 아래 테두리는 목록과 나누는 옅은 선이 된다. 목록이 접히는 동안에도 유지한다
        "data-[state=open]:rounded-b-none data-[state=open]:border-primary/40 data-[state=open]:border-b-border",
        "data-closing:rounded-b-none data-closing:border-primary/40 data-closing:border-b-border",
        triggerSize === "default" ? "h-12" : "h-10",
        className,
      )}
      {...props}
    >
      <span className="truncate text-left">{children}</span>
      <SelectPrimitive.Icon asChild>
        <ChevronDown
          className="size-5 shrink-0 text-primary transition-transform duration-150 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
});
SelectTrigger.displayName = "SelectTrigger";

export const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  Omit<React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>, "position" | "side" | "sideOffset" | "avoidCollisions">
>(({ className, children, onPointerDownOutside, onCloseAutoFocus, onKeyDown, ...props }, ref) => {
  const guard = React.useContext(ReopenGuardContext);
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        // 항상 선택칸 바로 아래에 같은 폭으로 연다 (위로 뒤집히면 이어진 모양이 깨진다)
        position="popper"
        side="bottom"
        sideOffset={0}
        avoidCollisions={false}
        onPointerDownOutside={(event) => {
          // 목록이 열려 있는 동안 화면의 나머지는 눌리지 않아서, 선택칸을 눌렀는지는 위치로 본다
          const trigger = guard?.trigger.current;
          const { clientX, clientY } = event.detail.originalEvent;
          if (guard && trigger) {
            const r = trigger.getBoundingClientRect();
            if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
              guard.blockedUntil.current = performance.now() + REOPEN_BLOCK_MS;
            }
          }
          if (guard) guard.usedPointer.current = true;
          onPointerDownOutside?.(event);
        }}
        onPointerDownCapture={() => {
          if (guard) guard.usedPointer.current = true;
        }}
        onPointerUpCapture={() => {
          if (guard) guard.usedPointer.current = true;
        }}
        onKeyDown={(event) => {
          if (guard) guard.usedPointer.current = false;
          onKeyDown?.(event);
        }}
        // 닫으면 Radix가 선택칸에 포커스를 돌려 두는데, 마우스로 고른 뒤에도 키보드 포커스 표시(두꺼운 테두리)가 남는다.
        // 마우스·터치로 닫았으면 포커스를 돌려 두지 않고, 키보드로 닫았으면 그대로 돌려 둔다
        onCloseAutoFocus={(event) => {
          if (guard?.usedPointer.current) event.preventDefault();
          if (guard) guard.usedPointer.current = false;
          onCloseAutoFocus?.(event);
        }}
        className={cn(
          "z-50 w-[var(--radix-select-trigger-width)] overflow-hidden bg-popover text-popover-foreground",
          "rounded-b-control border border-t-0 border-primary/40",
          // 4줄 반만 보여서 아래에 더 있다는 게 드러나게 한다 (줄 44px)
          "max-h-[min(12.5rem,var(--radix-select-content-available-height))]",
          "shadow-[0_10px_20px_-12px_rgb(21_46_99/0.35)]",
          // 열면 아래로 펼쳐지고 닫으면 접힌다 (Radix가 닫힘 애니메이션이 끝난 뒤 목록을 없앤다).
          // 동작 줄이기 설정이면 globals.css가 바로 나타나고 사라지게 한다
          "data-[state=open]:animate-dropdown-open data-[state=closed]:animate-dropdown-close",
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="select-viewport py-1">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
});
SelectContent.displayName = "SelectContent";

/** 줄 전체를 칠하고 글자는 선택칸 글자와 같은 위치에서 시작한다. 고른 줄은 바탕색으로 표시한다 */
export const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex min-h-11 w-full cursor-pointer select-none items-center px-3 py-2",
      "type-input text-foreground outline-none",
      "data-[highlighted]:bg-muted",
      "data-[state=checked]:bg-accent data-[state=checked]:font-semibold data-[state=checked]:text-primary",
      "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className,
    )}
    {...props}
  >
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = "SelectItem";

export const SelectGroup = SelectPrimitive.Group;

/** 목록 안 묶음의 제목 (예: 이용 종결). 고를 수 없다 */
export const SelectLabel = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn("px-3 pt-2 pb-1 type-caption font-medium text-muted-foreground", className)}
    {...props}
  />
));
SelectLabel.displayName = "SelectLabel";

/** 목록 안 묶음 사이의 구분선 */
export const SelectSeparator = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator ref={ref} className={cn("my-1 h-px bg-border", className)} {...props} />
));
SelectSeparator.displayName = "SelectSeparator";
