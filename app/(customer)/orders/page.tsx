import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { formatRupiah } from "@/lib/utils";
import { getPaymentAwareOrderStatus } from "@/lib/order-rules";
import Link from "next/link";
import { ArrowLeft, Search, Package, Clock, CheckCircle2, AlertCircle, XCircle, RefreshCw, FileCheck, Printer, Scissors, PackageCheck } from "lucide-react";
import CompleteOrderButton from "@/components/CompleteOrderButton";
import { getCustomerStatusLabel } from "@/lib/order-status-flow";

export const dynamic = "force-dynamic";

interface OrdersPageProps {
  searchParams: {
    status?: string;
    q?: string;
  };
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return (
      <div className="text-center py-12">
        <p className="text-on-surface-variant">Silakan login untuk melihat pesanan.</p>
        <Link href="/login" className="text-primary font-semibold hover:underline mt-2 inline-block">
          Login
        </Link>
      </div>
    );
  }

  const userId = (session.user as any)?.id;
  const role = (session.user as any)?.role;
  const isAdmin = role === "ADMIN" || role === "OPERATOR";

  const orders = await prisma.order.findMany({
    where: isAdmin ? {} : { userId },
    orderBy: { createdAt: "desc" },
    include: {
      product: true,
      material: true,
      finishings: { include: { finishing: true } },
      statusHistory: { select: { status: true } },
      review: { select: { id: true, rating: true } },
    },
  });

  const displayOrders = orders.map((order) => ({
    ...order,
    displayStatus: getPaymentAwareOrderStatus(
      order.status,
      order.statusHistory.map((history) => history.status)
    ),
  }));
  const searchQuery = searchParams.q?.trim() || "";
  const normalizedSearchQuery = searchQuery
    .replace(/^#/, "")
    .trim()
    .toLocaleLowerCase("id-ID");
  const exactOrderMatch = normalizedSearchQuery
    ? displayOrders.find(
        (order) =>
          order.orderNumber.toLocaleLowerCase("id-ID") === normalizedSearchQuery
      ) ||
      displayOrders.find(
        (order) => order.id.toLocaleLowerCase("id-ID") === normalizedSearchQuery
      )
    : undefined;
  const isOrderIdentifierQuery =
    searchQuery.startsWith("#") ||
    /^ORD-/i.test(normalizedSearchQuery) ||
    /^c[a-z0-9]{24}$/i.test(normalizedSearchQuery);
  const searchedOrders = !searchQuery
    ? displayOrders
    : !normalizedSearchQuery
    ? []
    : exactOrderMatch
    ? [exactOrderMatch]
    : isOrderIdentifierQuery
    ? []
    : displayOrders.filter((order) =>
        order.product.name.toLocaleLowerCase("id-ID").includes(normalizedSearchQuery)
      );

  // Label tampilan customer disederhanakan ke 6 status yang disepakati tim.
  const statusStyle: Record<string, { color: string; icon: any }> = {
    PENDING_PAYMENT: { color: "bg-amber-100 text-amber-800 border-amber-300", icon: Clock },
    PAID: { color: "bg-blue-100 text-blue-800 border-blue-300", icon: CheckCircle2 },
    DESIGN_CHECKING: { color: "bg-sky-100 text-sky-800 border-sky-300", icon: FileCheck },
    DESIGN_REJECTED: { color: "bg-rose-100 text-rose-800 border-rose-300", icon: AlertCircle },
    DESIGN_APPROVED: { color: "bg-emerald-100 text-emerald-800 border-emerald-300", icon: CheckCircle2 },
    IN_PRODUCTION: { color: "bg-indigo-100 text-indigo-800 border-indigo-300", icon: Printer },
    FINISHING: { color: "bg-purple-100 text-purple-800 border-purple-300", icon: Scissors },
    READY: { color: "bg-teal-100 text-teal-800 border-teal-300", icon: PackageCheck },
    SHIPPING: { color: "bg-cyan-100 text-cyan-800 border-cyan-300", icon: Package },
    COMPLETED: { color: "bg-emerald-100 text-emerald-800 border-emerald-300", icon: CheckCircle2 },
    CANCELLED: { color: "bg-stone-100 text-stone-600 border-stone-300", icon: XCircle },
  };
  const statusConfig: Record<string, { label: string; color: string; icon: any }> =
    Object.fromEntries(
      Object.entries(statusStyle).map(([code, style]) => [
        code,
        { ...style, label: getCustomerStatusLabel(code) },
      ])
    );

  const filterTabs = [
    { id: "all", label: "Semua", count: displayOrders.length },
    { id: "pending", label: "Menunggu Pembayaran", count: displayOrders.filter((o) => o.displayStatus === "PENDING_PAYMENT").length },
    { id: "design-checking", label: "Pengecekan Desain", count: displayOrders.filter((o) => o.displayStatus === "PAID" || o.displayStatus === "DESIGN_CHECKING").length },
    { id: "revision", label: "Revisi Desain", count: displayOrders.filter((o) => o.displayStatus === "DESIGN_REJECTED").length },
    { id: "processing", label: "Diproses", count: displayOrders.filter((o) => ["DESIGN_APPROVED", "IN_PRODUCTION", "FINISHING"].includes(o.displayStatus)).length },
    { id: "ready", label: "Siap Diambil", count: displayOrders.filter((o) => o.displayStatus === "READY" || o.displayStatus === "SHIPPING").length },
    { id: "completed", label: "Selesai", count: displayOrders.filter((o) => o.displayStatus === "COMPLETED").length },
  ];
  const requestedFilter = searchParams.status || "all";
  const activeFilter = filterTabs.some((tab) => tab.id === requestedFilter)
    ? requestedFilter
    : "all";
  const filteredOrders = searchedOrders.filter((order) => {
    switch (activeFilter) {
      case "pending":
        return order.displayStatus === "PENDING_PAYMENT";
      case "design-checking":
        return order.displayStatus === "PAID" || order.displayStatus === "DESIGN_CHECKING";
      case "processing":
        return ["DESIGN_APPROVED", "IN_PRODUCTION", "FINISHING"].includes(order.displayStatus);
      case "revision":
        return order.displayStatus === "DESIGN_REJECTED";
      case "ready":
        return order.displayStatus === "READY" || order.displayStatus === "SHIPPING";
      case "completed":
        return order.displayStatus === "COMPLETED";
      default:
        return true;
    }
  });

  function getOrdersHref(status: string) {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (searchQuery) params.set("q", searchQuery);
    const queryString = params.toString();
    return queryString ? `/orders?${queryString}` : "/orders";
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Pesanan Saya
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Pantau seluruh progres kurasi &amp; produksi pesanan cetakmu di sini secara transparan.
          </p>
        </div>
        <Link
          href="/katalog"
          className="inline-flex items-center gap-2 bg-primary text-on-primary font-label-md text-label-md px-5 py-2.5 rounded-full shadow-[2px_2px_0px_#2D2926] hover:bg-primary/90 transition"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Pesan Baru</span>
        </Link>
      </div>

      {/* Alert banner for action-needed orders */}
      {displayOrders.some((o) => o.displayStatus === "DESIGN_REJECTED" || o.displayStatus === "PENDING_PAYMENT") && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 rounded-3xl p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 border border-amber-300 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-lg">warning</span>
              </div>
              <div>
                <h2 className="font-heading text-base font-bold text-on-surface">
                  Pesanan perlu tindakanmu
                </h2>
                <p className="text-xs text-amber-800 mt-0.5">
                  Selesaikan tindakan berikut agar proses cetak &amp; kurasi warna tidak tertunda.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {displayOrders
                .filter((o) => o.displayStatus === "DESIGN_REJECTED")
                .slice(0, 1)
                .map((o) => (
                  <Link
                    key={o.id}
                    href={`/order/${o.id}/upload`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold bg-rose-50 text-rose-800 border border-rose-300 hover:bg-rose-100 transition shadow-xs group"
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>Desain perlu revisi: #{o.orderNumber}</span>
                    <ArrowLeft className="w-3 h-3 rotate-180 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                ))}
              {displayOrders
                .filter((o) => o.displayStatus === "PENDING_PAYMENT")
                .slice(0, 1)
                .map((o) => (
                  <Link
                    key={o.id}
                    href={`/checkout/${o.id}`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 transition shadow-xs group"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Menunggu pembayaran: #{o.orderNumber}</span>
                    <ArrowLeft className="w-3 h-3 rotate-180 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-surface-container-low px-5 py-3 rounded-2xl">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
          {filterTabs.map((tab) => (
            <Link
              key={tab.id}
              href={getOrdersHref(tab.id)}
              aria-current={activeFilter === tab.id ? "page" : undefined}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeFilter === tab.id
                  ? "bg-primary text-on-primary shadow-sm"
                  : "bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant"
              }`}
            >
              {tab.label} ({tab.count})
            </Link>
          ))}
        </div>
        <form action="/orders" method="GET" className="relative min-w-[280px]">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-outline">
            <Search className="w-4 h-4" />
          </span>
          {activeFilter !== "all" && (
            <input type="hidden" name="status" value={activeFilter} />
          )}
          <input
            type="text"
            name="q"
            defaultValue={searchQuery}
            placeholder="Cari nomor pesanan atau produk..."
            className="w-full pl-10 pr-4 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-2xl text-xs sm:text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
          />
          <button type="submit" className="sr-only">Cari pesanan</button>
        </form>
      </div>

      {/* Order list */}
      <div className="space-y-4">
        {filteredOrders.length === 0 && (
          <div
            role={searchQuery && searchedOrders.length === 0 ? "alert" : undefined}
            className="bg-surface-container-lowest border border-outline-variant rounded-3xl p-12 text-center"
          >
            <Package className="w-12 h-12 text-outline mx-auto mb-3" />
            <p className="text-on-surface-variant text-sm">
              {searchQuery && searchedOrders.length === 0
                ? "ID pesanan yang Anda masukkan tidak tersedia. Silakan periksa kembali ID pesanan Anda."
                : displayOrders.length === 0
                ? "Belum ada pesanan."
                : "Tidak ada pesanan pada kategori ini."}
            </p>
            <Link
              href={displayOrders.length === 0 ? "/katalog" : getOrdersHref("all")}
              className="text-primary font-semibold hover:underline mt-2 inline-block text-sm"
            >
              {displayOrders.length === 0
                ? "Mulai belanja"
                : searchQuery && searchedOrders.length === 0
                ? "Coba lagi"
                : "Tampilkan semua pesanan"}
            </Link>
          </div>
        )}

        {filteredOrders.map((order) => {
          const orderStatus = order.displayStatus;
          const cfg = statusConfig[orderStatus] || {
            label: orderStatus,
            color: "bg-surface-container text-on-surface-variant border-outline-variant",
            icon: Package,
          };
          const displayLabel = getCustomerStatusLabel(orderStatus, order.pickupMethod);
          const Icon = cfg.icon;
          const isCancelled = orderStatus === "CANCELLED";
          const isCompleted = orderStatus === "COMPLETED";
          const isReady = orderStatus === "READY" || orderStatus === "SHIPPING";
          const isPending = orderStatus === "PENDING_PAYMENT";
          const isRevision = orderStatus === "DESIGN_REJECTED";

          return (
            <article
              key={order.id}
              className={`bg-surface-container-lowest border-2 rounded-3xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden ${
                isRevision
                  ? "border-rose-300"
                  : isPending
                  ? "border-amber-300"
                  : isCompleted
                  ? "border-emerald-300"
                  : "border-outline-variant"
              }`}
            >
              {isPending && (
                <Link
                  href={`/checkout/${order.id}`}
                  aria-label={`Lanjutkan pembayaran untuk pesanan #${order.orderNumber}`}
                  className="absolute inset-0 z-0"
                />
              )}
              <div className="pointer-events-none absolute top-0 left-0 bottom-0 w-2 bg-primary" />

              <div className={`relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 pl-2 ${isPending ? "pointer-events-none" : ""}`}>
                {/* Product info */}
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-[#e0f2fe] to-[#bae6fd] flex-shrink-0 flex flex-col items-center justify-center p-3 border border-[#93c5fd] shadow-inner">
                    <span className="material-symbols-outlined text-4xl text-[#0369a1]">inventory_2</span>
                    <span className="text-[9px] font-black uppercase tracking-tight text-[#0369a1] mt-0.5 bg-white/80 px-1.5 rounded">
                      {order.product.unit}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-xs font-bold text-primary font-mono bg-primary-container/40 px-2 py-0.5 rounded-md">
                        #{order.orderNumber}
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        • {new Date(order.createdAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}
                      </span>
                    </div>
                    <h3 className="font-heading text-xl font-bold text-on-surface leading-snug">
                      {isPending ? (
                        <Link href={`/checkout/${order.id}`} className="pointer-events-auto hover:text-amber-800">
                          {order.product.name}
                        </Link>
                      ) : (
                        order.product.name
                      )}
                    </h3>
                    <p className="text-xs sm:text-sm text-on-surface-variant">
                      {order.quantity} {order.product.unit}
                      {order.material ? ` · ${order.material.name}` : ""}
                      {order.width && order.height ? ` · ${order.width}×${order.height}m` : ""}
                    </p>
                    {isRevision && (
                      <div className="mt-2 max-w-lg bg-rose-50 border border-rose-200 rounded-2xl p-3 flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-rose-600 text-sm mt-0.5 shrink-0">error</span>
                        <p className="text-xs text-rose-800 leading-relaxed">
                          <strong className="font-bold text-rose-900">Catatan revisi:</strong>{" "}
                          {order.designNotes || "Desain perlu revisi. Silakan unggah ulang file desain."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Status, Price & Actions */}
                <div className="flex flex-col sm:flex-row lg:flex-row items-start sm:items-center justify-between lg:justify-end gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-surface-container-low">
                  <div className="flex flex-col lg:items-end">
                    {isPending ? (
                      <Link
                        href={`/checkout/${order.id}`}
                        className={`pointer-events-auto inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-bold border ${cfg.color} hover:bg-amber-200 transition`}
                      >
                        <span className="w-2 h-2 rounded-full bg-current mr-2" />
                        {displayLabel}
                      </Link>
                    ) : (
                      <span className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-bold border ${cfg.color}`}>
                        <span className="w-2 h-2 rounded-full bg-current mr-2" />
                        {displayLabel}
                      </span>
                    )}
                    <span className="font-heading text-2xl font-extrabold text-on-surface mt-2">
                      {formatRupiah(order.totalPrice)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <Link
                      href={`/orders/${order.id}/invoice`}
                      className="pointer-events-auto flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full transition"
                    >
                      <span className="material-symbols-outlined text-xs">receipt</span>
                      <span>Invoice</span>
                    </Link>
                    {!isPending && (
                      <Link
                        href={`/orders/${order.id}/tracking`}
                        className="pointer-events-auto flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full transition"
                      >
                        <span className="material-symbols-outlined text-xs">local_shipping</span>
                        <span>Lacak</span>
                      </Link>
                    )}
                    {!isAdmin && isReady && (
                      <CompleteOrderButton orderId={order.id} />
                    )}
                    {!isAdmin && isCompleted && (
                      <Link
                        href={`/orders/${order.id}/review`}
                        className={`pointer-events-auto flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full border transition ${
                          order.review
                            ? "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                            : "bg-amber-500 border-amber-500 text-white hover:bg-amber-600"
                        }`}
                      >
                        <span className="material-symbols-outlined text-xs">star</span>
                        <span>{order.review ? `Ulasan Saya (${order.review.rating}★)` : "Beri Ulasan"}</span>
                      </Link>
                    )}
                    {isRevision && (
                      <Link
                        href={`/order/${order.id}/upload`}
                        className="pointer-events-auto flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-amber-100 border border-amber-300 text-amber-900 hover:bg-amber-200 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full transition"
                      >
                        <span className="material-symbols-outlined text-xs">upload_file</span>
                        <span>Upload Revisi</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
