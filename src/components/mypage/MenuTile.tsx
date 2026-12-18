import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

/**
 * 데스크톱 마이페이지 메뉴 타일.
 * 모바일은 한 줄 목록(ListRowLink)이고, 넓은 화면에서는 한 줄이 화면 폭을 다 차지해 글자와 화살표가
 * 멀리 떨어지므로 아이콘·이름·한 줄 설명을 묶은 타일로 보여 준다.
 */
export interface MenuTileItem {
  to: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  /** 무엇을 하는 메뉴인지 한 줄 */
  description: string;
  /** 오른쪽 위 개수 (예: 4명) */
  count?: string;
}

export function MenuTile({ to, Icon, title, description, count }: MenuTileItem) {
  return (
    <Link
      to={to}
      className="group flex min-h-34 flex-col gap-3 rounded-card border border-border bg-card p-5 transition-colors duration-150 hover:border-primary/30 hover:bg-accent/40"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="flex size-10 items-center justify-center rounded-control bg-accent text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
        {count ? <span className="tnum pt-1 type-body text-muted-foreground">{count}</span> : null}
      </span>
      <span className="mt-auto flex flex-col gap-1">
        <span className="flex items-center gap-1 type-body font-bold text-foreground">
          {title}
          <ChevronRight
            className="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
        <span className="type-caption text-muted-foreground">{description}</span>
      </span>
    </Link>
  );
}
