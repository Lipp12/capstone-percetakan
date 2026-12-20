// lib/order-status-flow.ts
// SUMBER TUNGGAL (single source of truth) untuk status pesanan.
// Dipakai bersama oleh:
//   - Admin  : /admin/orders (filter), /admin/orders/[id] (dropdown + timeline)
//   - Customer: /orders (badge), /orders/[id]/tracking (timeline + badge)
//   - API    : /api/orders/[id]/status (validasi status yang boleh disimpan)
// Dengan begitu daftar status, urutan tahapan, dan label selalu sinkron.

export const ORDER_STATUS_CODES = [
  "PENDING_PAYMENT",
  "PAID",
  "DESIGN_CHECKING",
  "DESIGN_REJECTED",
  "DESIGN_APPROVED",
  "IN_PRODUCTION",
  "FINISHING",
  "READY",
  "SHIPPING",
  "COMPLETED",
  "CANCELLED",
] as const;

export type OrderStatusCode = (typeof ORDER_STATUS_CODES)[number];

/** Label status yang SAMA persis di halaman Admin dan Customer. */
export const ORDER_STATUS_LABELS: Record<OrderStatusCode, string> = {
  PENDING_PAYMENT: "Menunggu Pembayaran",
  PAID: "Sudah Dibayar",
  DESIGN_CHECKING: "Pengecekan Desain",
  DESIGN_REJECTED: "Revisi Desain",
  DESIGN_APPROVED: "Desain Disetujui",
  IN_PRODUCTION: "Proses Cetak",
  FINISHING: "Finishing",
  READY: "Siap Diambil",
  SHIPPING: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

/**
 * Label tampilan untuk sisi CUSTOMER.
 * Disederhanakan ke 6 status yang disepakati tim:
 * Menunggu Pembayaran, Pengecekan Desain, Revisi Desain, Diproses, Siap Diambil, Selesai.
 * Status internal (PAID/DESIGN_APPROVED/IN_PRODUCTION/FINISHING) dipetakan ke "Diproses"
 * agar konsisten dengan tab/filter customer.
 */
export function getCustomerStatusLabel(
  status: string | null | undefined,
  pickupMethod?: string | null
): string {
  if (!status) return "-";
  switch (status) {
    case "PENDING_PAYMENT":
      return "Menunggu Pembayaran";
    case "PAID":
    case "DESIGN_CHECKING":
      return "Pengecekan Desain";
    case "DESIGN_REJECTED":
      return "Revisi Desain";
    case "DESIGN_APPROVED":
    case "IN_PRODUCTION":
    case "FINISHING":
      return "Diproses";
    case "READY":
      return "Siap Diambil";
    case "SHIPPING":
      return pickupMethod === "PICKUP" ? "Siap Diambil" : "Dikirim";
    case "COMPLETED":
      return "Selesai";
    case "CANCELLED":
      return "Dibatalkan";
    default:
      return getOrderStatusLabel(status);
  }
}

/** Status yang boleh dipilih admin lewat dropdown detail pesanan. */
export const ADMIN_SETTABLE_STATUS_CODES = [
  "PENDING_PAYMENT",
  "PAID",
  "DESIGN_CHECKING",
  "DESIGN_REJECTED",
  "DESIGN_APPROVED",
  "IN_PRODUCTION",
  "FINISHING",
  "READY",
  "SHIPPING",
  "CANCELLED",
] as const satisfies readonly OrderStatusCode[];

/** Status yang hanya boleh dilakukan oleh customer (bukan admin/operator). */
export const CUSTOMER_ONLY_STATUS_CODES = ["COMPLETED"] as const satisfies readonly OrderStatusCode[];

export function isOrderStatusCode(value: unknown): value is OrderStatusCode {
  return typeof value === "string" && (ORDER_STATUS_CODES as readonly string[]).includes(value);
}

export function getOrderStatusLabel(status: string | null | undefined): string {
  if (!status) return "-";
  return isOrderStatusCode(status) ? ORDER_STATUS_LABELS[status] : status;
}

export type TrackingStageKey = "PAYMENT" | "DESIGN" | "PROCESS" | "HANDOVER" | "COMPLETED";

export interface TrackingStage {
  key: TrackingStageKey;
  label: string;
  /** Status-status yang berarti pesanan SEDANG berada di tahap ini. */
  statuses: readonly OrderStatusCode[];
}

/**
 * Urutan tahapan progress/timeline pesanan. Admin dan Customer membaca daftar
 * yang sama sehingga posisi "Sedang Berjalan" selalu identik.
 */
export const TRACKING_STAGES: readonly TrackingStage[] = [
  { key: "PAYMENT", label: "Pembayaran", statuses: ["PENDING_PAYMENT"] },
  {
    key: "DESIGN",
    label: "Pengecekan Desain",
    statuses: ["PAID", "DESIGN_CHECKING", "DESIGN_REJECTED"],
  },
  {
    key: "PROCESS",
    label: "Proses Produksi",
    statuses: ["DESIGN_APPROVED", "IN_PRODUCTION", "FINISHING"],
  },
  { key: "HANDOVER", label: "Siap Diambil / Dikirim", statuses: ["READY", "SHIPPING"] },
  { key: "COMPLETED", label: "Selesai", statuses: ["COMPLETED"] },
];

/** Label tahap serah-terima mengikuti metode pengambilan pesanan. */
export function getStageLabel(stage: TrackingStage, pickupMethod?: string | null): string {
  if (stage.key !== "HANDOVER") return stage.label;
  if (pickupMethod === "DELIVERY") return "Dikirim";
  if (pickupMethod === "PICKUP") return "Siap Diambil";
  return stage.label;
}

/** Indeks tahap untuk sebuah status, atau -1 untuk CANCELLED / tidak dikenal. */
export function getStageIndex(status: string): number {
  return TRACKING_STAGES.findIndex((stage) =>
    (stage.statuses as readonly string[]).includes(status)
  );
}

export type StageState = "done" | "current" | "upcoming";

/**
 * Menghitung keadaan setiap tahap. Untuk pesanan dibatalkan, tahap yang
 * sempat dilalui (berdasarkan riwayat) ditandai selesai, sisanya belum.
 */
export function getStageStates(
  status: string,
  historyStatuses: readonly string[] = []
): StageState[] {
  if (status === "CANCELLED") {
    const reached = historyStatuses.reduce(
      (max, historyStatus) => Math.max(max, getStageIndex(historyStatus)),
      -1
    );
    return TRACKING_STAGES.map((_, index) => (index <= reached ? "done" : "upcoming"));
  }

  const currentIndex = getStageIndex(status);
  return TRACKING_STAGES.map((_, index) => {
    if (status === "COMPLETED") return "done";
    if (index < currentIndex) return "done";
    if (index === currentIndex) return "current";
    return "upcoming";
  });
}

/**
 * Status yang hanya boleh disimpan admin jika pembayaran sudah lunas
 * (ada entri PAID di riwayat). Tanpa aturan ini, halaman customer yang
 * "payment-aware" akan menampilkan status berbeda dari halaman admin.
 */
export const REQUIRES_PAYMENT_STATUSES: readonly OrderStatusCode[] = [
  "DESIGN_CHECKING",
  "DESIGN_REJECTED",
  "DESIGN_APPROVED",
  "IN_PRODUCTION",
  "FINISHING",
  "READY",
  "SHIPPING",
  "COMPLETED",
];
