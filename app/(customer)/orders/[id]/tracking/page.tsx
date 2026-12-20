import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { formatRupiah, formatDateTime } from "@/lib/utils";
import { getPaymentAwareOrderStatus } from "@/lib/order-rules";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import OrderReviewCard from "@/components/OrderReviewCard";
import PaymentStatusRefresher from "@/components/PaymentStatusRefresher";
import OrderStatusAutoRefresh from "@/components/OrderStatusAutoRefresh";
import OrderProgressTimeline from "@/components/OrderProgressTimeline";
import CompleteOrderButton from "@/components/CompleteOrderButton";
import Link from "next/link";
import {
  Clock,
  ArrowLeft,
  FileText,
  MapPin,
  Store,
  RefreshCw,
  Upload,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    id: string;
  };
}

export default async function OrderTrackingPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(`/login?callbackUrl=/orders/${params.id}/tracking`);
  }

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: {
      product: true,
      material: true,
      finishings: { include: { finishing: true } },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) {
    notFound();
  }

  const userId = (session.user as any)?.id;
  const role = (session.user as any)?.role;
  const isStaff = role === "ADMIN" || role === "OPERATOR";
  if (!isStaff && order.userId !== userId) {
    redirect("/orders");
  }

  const historyStatuses = order.statusHistory.map((history) => history.status);
  // Sama dengan perhitungan di halaman admin (OrderDetailClient).
  const displayStatus = getPaymentAwareOrderStatus(order.status, historyStatuses);
  const canConfirmReceived =
    !isStaff && (displayStatus === "READY" || displayStatus === "SHIPPING");

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PaymentStatusRefresher
        orderId={order.id}
        active={["PENDING_PAYMENT", "PAID"].includes(displayStatus)}
      />
      <OrderStatusAutoRefresh
        orderId={order.id}
        status={order.status}
        updatedAt={order.updatedAt.toISOString()}
        active={!["COMPLETED", "CANCELLED"].includes(order.status)}
      />

      {displayStatus === "PENDING_PAYMENT" && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-2xl flex items-center justify-between gap-3">
          <span>Pesanan ini belum lunas. Selesaikan pembayaran agar otomatis lanjut ke pengecekan desain.</span>
          <Link
            href={`/checkout/${order.id}`}
            className="shrink-0 px-3 py-1.5 bg-amber-600 text-white rounded-lg font-semibold"
          >
            Bayar Sekarang
          </Link>
        </div>
      )}

      {/* Back & Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Riwayat Pesanan</span>
        </Link>
        <div className="flex items-center gap-2">
          <OrderStatusBadge
            status={displayStatus}
            size="lg"
            customerFacing
            pickupMethod={order.pickupMethod}
          />
          <Link
            href={displayStatus === "DESIGN_REJECTED"
              ? `/order/${order.id}/upload`
              : `/order/${order.productId}?repeatOrderId=${order.id}`}
            className="px-3 py-1.5 rounded-xl border border-outline-variant text-xs font-semibold text-on-surface hover:bg-surface-container transition flex items-center gap-1.5"
          >
            {displayStatus === "DESIGN_REJECTED"
              ? <Upload className="w-3.5 h-3.5" />
              : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{displayStatus === "DESIGN_REJECTED" ? "Upload Revisi" : "Pesan Lagi"}</span>
          </Link>
        </div>
      </div>

      {/* Timeline Tracking */}
      <div className="bg-surface-container-lowest p-6 sm:p-8 rounded-3xl border border-outline-variant shadow-sm space-y-6">
        <div>
          <span className="text-xs font-bold text-primary uppercase tracking-wider">
            Live Order Tracking
          </span>
          <h1 className="text-2xl font-black text-on-surface mt-1">
            Status Pesanan #{order.orderNumber}
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Pantau perkembangan pengerjaan secara real-time dari meja operator cetak.
          </p>
        </div>

        {/* Stepper (komponen yang sama dengan halaman admin) */}
        <div className="relative pt-4 pb-2">
          <OrderProgressTimeline
            status={displayStatus}
            historyStatuses={historyStatuses}
            pickupMethod={order.pickupMethod}
          />
        </div>

        {canConfirmReceived && (
          <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-emerald-800">
              {displayStatus === "SHIPPING"
                ? "Pesanan sedang dikirim. Konfirmasi setelah pesanan diterima agar kamu bisa memberi ulasan."
                : "Pesanan siap diambil. Konfirmasi setelah pesanan diambil agar kamu bisa memberi ulasan."}
            </p>
            <CompleteOrderButton orderId={order.id} />
          </div>
        )}

        {/* Status Log */}
        <div className="pt-6 border-t border-surface-container-high space-y-3">
          <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-on-surface-variant" />
            Log Aktivitas &amp; Riwayat Perubahan Status
          </h3>
          <div className="divide-y divide-surface-container-low">
            {order.statusHistory.map((history) => (
              <div key={history.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <OrderStatusBadge status={history.status} size="sm" />
                    <span className="text-xs text-on-surface-variant">
                      oleh <span className="font-semibold text-on-surface">{history.changedBy}</span>
                    </span>
                  </div>
                  {history.notes && (
                    <p className="text-xs text-on-surface-variant mt-1">{history.notes}</p>
                  )}
                </div>
                <span className="text-[11px] text-outline shrink-0">
                  {formatDateTime(history.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Review Card (completed orders) */}
      {displayStatus === "COMPLETED" && (
        <OrderReviewCard
          orderId={order.id}
          orderNumber={order.orderNumber}
          productName={order.product.name}
          orderStatus={displayStatus}
        />
      )}

      {/* Product Detail & Design */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant shadow-sm space-y-3">
          <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider">
            Rincian Produk
          </h3>
          <div className="space-y-2 text-xs text-on-surface-variant">
            <div className="flex justify-between py-1 border-b border-surface-container-low">
              <span className="text-outline">Nama Produk:</span>
              <span className="font-semibold text-on-surface">{order.product.name}</span>
            </div>
            {order.material && (
              <div className="flex justify-between py-1 border-b border-surface-container-low">
                <span className="text-outline">Material / Bahan:</span>
                <span className="font-medium text-on-surface">{order.material.name}</span>
              </div>
            )}
            {order.width && order.height && (
              <div className="flex justify-between py-1 border-b border-surface-container-low">
                <span className="text-outline">Dimensi Ukuran:</span>
                <span className="font-medium text-on-surface">
                  {order.width} x {order.height} meter ({order.width * order.height} m²)
                </span>
              </div>
            )}
            <div className="flex justify-between py-1 border-b border-surface-container-low">
              <span className="text-outline">Jumlah:</span>
              <span className="font-semibold text-on-surface">
                {order.quantity} {order.product.unit}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-surface-container-low">
              <span className="text-outline">Total Harga:</span>
              <span className="font-bold text-primary text-sm">
                {formatRupiah(order.totalPrice)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant shadow-sm space-y-4">
          <div>
            <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider mb-2 flex items-center gap-1.5">
              {order.pickupMethod === "DELIVERY" ? (
                <MapPin className="w-4 h-4 text-primary" />
              ) : (
                <Store className="w-4 h-4 text-primary" />
              )}
              Metode Pengambilan
            </h3>
            <p className="text-xs text-on-surface-variant">
              {order.pickupMethod === "DELIVERY" ? (
                <span>Kurir Pengiriman: {order.address || "-"}</span>
              ) : (
                <span>Ambil di Tempat (Meja Kasir Workshop)</span>
              )}
            </p>
          </div>

          <div className="pt-3 border-t border-surface-container-low">
            <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-primary" />
              File Desain
            </h3>
            {order.designFileUrl ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-outline-variant text-xs">
                <span className="truncate max-w-[200px] text-on-surface-variant font-medium">
                  {order.designFileUrl.split("/").pop()}
                </span>
                <a
                  href={order.designFileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary font-semibold hover:underline"
                >
                  Buka File
                </a>
              </div>
            ) : (
              <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <span>File belum diunggah</span>
                <Link
                  href={`/order/${order.id}/upload`}
                  className="px-2.5 py-1 bg-amber-600 text-white rounded-lg font-semibold text-[11px]"
                >
                  Unggah Sekarang
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
