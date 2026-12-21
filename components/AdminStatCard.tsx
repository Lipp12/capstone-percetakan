import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
type AdminStatTone = "yellow" | "mint" | "rose" | "lavender";
interface AdminStatCardProps { label: string; value: string | number; caption: string; icon: LucideIcon; tone?: AdminStatTone; className?: string; valueClassName?: string; footer?: React.ReactNode; }
export default function AdminStatCard({ label, value, caption, className, valueClassName, footer }: AdminStatCardProps) {
  return (
    <div className={cn("rounded-xl border border-outline-variant/60 bg-white p-5", className)}>
      <div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-on-surface-variant">{label}</p>
          <p className={cn("mt-3 break-words font-heading text-2xl font-bold tracking-[-0.01em] text-on-surface tabular-nums", valueClassName)}>{value}</p>
        </div>
      </div>
      {footer ? <div className="mt-4 border-t border-outline-variant/50 pt-3">{footer}</div> : <p className="mt-4 border-t border-outline-variant/50 pt-3 text-sm leading-6 text-on-surface-variant">{caption}</p>}
    </div>
  );
}
