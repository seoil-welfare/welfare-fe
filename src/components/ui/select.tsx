import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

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
>(({ className, children, triggerSize = "default", variant = "default", ...props }, ref) => {
  return (
    <SelectPrimitive.Trigger
      ref={ref}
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
>(({ className, children, position = "popper", variant = "default", ...props }, ref) => {
  const attached = variant === "attached";
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        position={position}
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
