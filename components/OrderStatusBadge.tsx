import React from "react";
import {
  getCustomerStatusLabel,
  getOrderStatusLabel,
  type OrderStatusCode,
} from "@/lib/order-status-flow";

export type OrderStatus = OrderStatusCode;

interface Props {
  status: string;
  size?: "sm" | "md" | "lg";
  /** Tampilkan label sederhana 6-status untuk sisi customer. */
  customerFacing?: boolean;
  pickupMethod?: string | null;
}

// Label diambil dari lib/order-status-flow.ts agar sama persis di Admin & Customer.
const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  PENDING_PAYMENT: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
  PAID: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  DESIGN_CHECKING: { bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200" },
  DESIGN_REJECTED: { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
  DESIGN_APPROVED: { bg: "bg-teal-50", text: "text-teal-700", border: "border-teal-200" },
  IN_PRODUCTION: { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },
  FINISHING: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  READY: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  SHIPPING: { bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200" },
  COMPLETED: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200" },
  CANCELLED: { bg: "bg-slate-100", text: "text-slate-600", border: "border-slate-300" },
};

export default function OrderStatusBadge({
  status,
  size = "md",
  customerFacing = false,
  pickupMethod,
}: Props) {
  const config = statusColors[status] || {
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-300",
  };

  const sizeClass = {
    sm: "text-[11px] px-2 py-0.5",
    md: "text-xs px-2.5 py-1",
    lg: "text-sm px-3.5 py-1.5 font-semibold",
  }[size];

  const label = customerFacing
    ? getCustomerStatusLabel(status, pickupMethod)
    : getOrderStatusLabel(status);

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium ${sizeClass} ${config.bg} ${config.text} ${config.border}`}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-70" />
      {label}
    </span>
  );
}
