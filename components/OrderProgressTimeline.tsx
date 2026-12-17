import {
  CheckCircle2,
  CreditCard,
  FileCheck,
  PackageCheck,
  Printer,
  Truck,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  TRACKING_STAGES,
  getStageLabel,
  getStageStates,
  type TrackingStageKey,
} from "@/lib/order-status-flow";

interface Props {
  status: string;
  historyStatuses?: readonly string[];
  pickupMethod?: string | null;
}

const STAGE_ICONS: Record<TrackingStageKey, LucideIcon> = {
  PAYMENT: CreditCard,
  DESIGN: FileCheck,
  PROCESS: Printer,
  HANDOVER: PackageCheck,
  COMPLETED: CheckCircle2,
};

/**
 * Stepper progress pesanan. Dipakai oleh halaman Lacak Pesanan (customer)
 * dan Detail Pesanan (admin) agar urutan & label tahapan selalu identik.
 * Tidak memakai hooks, sehingga aman dirender di server maupun client.
 */
export default function OrderProgressTimeline({
  status,
  historyStatuses = [],
  pickupMethod,
}: Props) {
  const states = getStageStates(status, historyStatuses);
  const isCancelled = status === "CANCELLED";

  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {TRACKING_STAGES.map((stage, index) => {
          const state = states[index];
          const Icon =
            stage.key === "HANDOVER" && pickupMethod === "DELIVERY"
              ? Truck
              : STAGE_ICONS[stage.key];
          const active = state !== "upcoming";
          const isCurrent = state === "current";

          return (
            <li
              key={stage.key}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex flex-col items-center rounded-2xl p-3 text-center transition ${
                isCurrent
                  ? "border border-primary/30 bg-primary-container/40 shadow-sm ring-2 ring-primary/20"
                  : "bg-surface-container-low/50"
              }`}
            >
              <div
                className={`mb-2 flex h-10 w-10 items-center justify-center rounded-xl transition ${
                  active
                    ? "bg-primary text-on-primary shadow-md shadow-primary/30"
                    : "bg-surface-container text-outline"
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span
                className={`text-xs font-bold leading-tight ${
                  active ? "text-on-surface" : "text-outline"
                }`}
              >
                <span className="mr-1 text-outline">{index + 1}.</span>
                {getStageLabel(stage, pickupMethod)}
              </span>
              {isCurrent && (
                <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                  Sedang Berjalan
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {isCancelled && (
        <p className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
          <XCircle className="h-4 w-4 shrink-0" />
          Pesanan dibatalkan. Tahapan yang sempat dilalui tetap ditandai.
        </p>
      )}
    </div>
  );
}
