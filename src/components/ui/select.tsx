import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

export const SelectValue = SelectPrimitive.Value;

/**
 * 열린 목록을 닫으려고 선택칸을 다시 누르면 Radix는 '바깥을 눌렀다'로 닫은 뒤,
 * 터치에서는 이어서 오는 click을 '선택칸을 눌렀다'로 받아 다시 연다.
 * 닫을 때 누른 곳이 선택칸이었으면 바로 이어지는 열기 한 번을 막는다.
 */
interface ReopenGuard {
  trigger: React.MutableRefObject<HTMLButtonElement | null>;
  blockedUntil: React.MutableRefObject<number>;
}
const ReopenGuardContext = React.createContext<ReopenGuard | null>(null);
/** 닫은 뒤 이 시간 안에 오는 열기만 막는다. 다시 열고 싶으면 잠시 뒤 누르면 된다 */
const REOPEN_BLOCK_MS = 500;

/**
 * 붙은 모양은 닫을 때 목록이 접히는 동안(globals.css dropdown-close 200ms) 선택칸도 열린 모양을 유지해야
 * 둘이 이어져 보인다. 그동안 true다
 */
const ClosingContext = React.createContext(false);
const CLOSE_ANIMATION_MS = 200;

export function Select({ onOpenChange, ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  const trigger = React.useRef<HTMLButtonElement | null>(null);
  const blockedUntil = React.useRef(0);
  const guard = React.useMemo(() => ({ trigger, blockedUntil }), []);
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

/**
 * 모양
 *  - default: 선택칸과 목록이 따로 뜬다
 *  - attached: 목록이 선택칸 아래에 붙어서 한 상자처럼 펼쳐진다 (SelectTrigger·SelectContent에 같이 준다)
 */
export type SelectVariant = "default" | "attached";

const VariantContext = React.createContext<SelectVariant>("default");

export const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger> & {
    triggerSize?: "default" | "dense";
    variant?: SelectVariant;
  }
>(({ className, children, triggerSize = "default", variant = "default", onPointerDown, onClick, ...props }, ref) => {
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
      data-closing={variant === "attached" && closing ? "" : undefined}
      onPointerDown={(event) => {
        blockReopen(event);
        onPointerDown?.(event);
      }}
      onClick={(event) => {
        blockReopen(event);
        onClick?.(event);
      }}
      className={cn(
        "group flex w-full items-center justify-between gap-2 rounded-control border px-3",
        "type-input text-foreground transition-colors duration-150",
        "data-[placeholder]:text-muted-foreground",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-[invalid=true]:border-2 aria-[invalid=true]:border-destructive",
        variant === "default" && "border-input bg-muted",
        // 열리면 아래 모서리를 펴고, 아래 테두리는 목록과 나누는 옅은 선이 된다
        variant === "attached" && [
          "border-input/40 bg-card",
          "data-[state=open]:rounded-b-none data-[state=open]:border-primary/40 data-[state=open]:border-b-border",
          // 목록이 접히는 동안에도 같은 모양을 유지한다
          "data-closing:rounded-b-none data-closing:border-primary/40 data-closing:border-b-border",
        ],
        triggerSize === "default" ? "h-12" : "h-10",
        className,
      )}
      {...props}
    >
      <span className="truncate text-left">{children}</span>
      <SelectPrimitive.Icon asChild>
        <ChevronDown
          className={cn(
            "size-5 shrink-0 text-muted-foreground",
            variant === "attached" &&
              "text-primary transition-transform duration-150 group-data-[state=open]:rotate-180 motion-reduce:transition-none",
          )}
          aria-hidden
        />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
});
SelectTrigger.displayName = "SelectTrigger";

export const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content> & { variant?: SelectVariant }
>(({ className, children, position = "popper", variant = "default", onPointerDownOutside, ...props }, ref) => {
  const attached = variant === "attached";
  const guard = React.useContext(ReopenGuardContext);
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        position={position}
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
          onPointerDownOutside?.(event);
        }}
        // 붙은 모양은 항상 선택칸 바로 아래에 같은 폭으로 연다 (위로 뒤집히면 이어진 모양이 깨진다)
        {...(attached ? { side: "bottom" as const, sideOffset: 0, avoidCollisions: false } : {})}
        className={cn(
          "z-50 min-w-[8rem] overflow-hidden bg-popover text-popover-foreground",
          !attached && [
            "max-h-72 rounded-card border border-border shadow-lg",
            position === "popper" && "data-[side=bottom]:translate-y-1",
          ],
          attached && [
            "w-[var(--radix-select-trigger-width)] rounded-b-control border border-t-0 border-primary/40",
            // 4줄 반만 보여서 아래에 더 있다는 게 드러나게 한다 (줄 44px)
            "max-h-[min(12.5rem,var(--radix-select-content-available-height))]",
            "shadow-[0_10px_20px_-12px_rgb(21_46_99/0.35)]",
            // 열면 아래로 펼쳐지고 닫으면 접힌다 (Radix가 닫힘 애니메이션이 끝난 뒤 목록을 없앤다).
            // 동작 줄이기 설정이면 globals.css가 바로 나타나고 사라지게 한다
            "data-[state=open]:animate-dropdown-open data-[state=closed]:animate-dropdown-close",
          ],
          className,
        )}
        {...props}
      >
        {attached ? null : (
          <SelectPrimitive.ScrollUpButton className="flex h-6 items-center justify-center">
            <ChevronUp className="size-4" aria-hidden />
          </SelectPrimitive.ScrollUpButton>
        )}
        <SelectPrimitive.Viewport className={attached ? "select-attached-viewport py-1" : "p-1"}>
          <VariantContext.Provider value={variant}>{children}</VariantContext.Provider>
        </SelectPrimitive.Viewport>
        {attached ? null : (
          <SelectPrimitive.ScrollDownButton className="flex h-6 items-center justify-center">
            <ChevronDown className="size-4" aria-hidden />
          </SelectPrimitive.ScrollDownButton>
        )}
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
});
SelectContent.displayName = "SelectContent";

export const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => {
  const variant = React.useContext(VariantContext);
  if (variant === "attached") {
    // 줄 전체를 칠하고 글자는 선택칸 글자와 같은 위치에서 시작한다. 고른 줄은 바탕색으로 표시한다
    return (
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
    );
  }
  return (
    <SelectPrimitive.Item
      ref={ref}
      className={cn(
        "relative flex min-h-11 w-full cursor-pointer select-none items-center",
        "rounded-control py-2 pl-3 pr-9 type-body outline-none",
        "focus:bg-accent focus:text-accent-foreground",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="absolute right-3 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="size-4" aria-hidden />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  );
});
SelectItem.displayName = "SelectItem";
