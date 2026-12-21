import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
interface AdminPageHeaderProps { eyebrow: string; title: string; description: string; actions?: ReactNode; className?: string; }
export default function AdminPageHeader({ eyebrow, title, description, actions, className }: AdminPageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">{eyebrow}</p>
        <h1 className="mt-2 font-heading text-2xl font-bold tracking-[-0.01em] text-on-surface sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-on-surface-variant">{description}</p>
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}
