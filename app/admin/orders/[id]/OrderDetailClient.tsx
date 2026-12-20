"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah, formatDateTime, formatDate } from "@/lib/utils";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import OrderProgressTimeline from "@/components/OrderProgressTimeline";
import { getPaymentAwareOrderStatus } from "@/lib/order-rules";
import {
  CUSTOMER_ONLY_STATUS_CODES,
  ORDER_STATUS_LABELS,
  TRACKING_STAGES,
  getCustomerStatusLabel,
  getOrderStatusLabel,
  getStageLabel,
} from "@/lib/order-status-flow";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  ExternalLink,
  CreditCard,
  Truck,
  Store,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  Phone,
  Mail,
  Printer,
} from "lucide-react";

interface Props {
  order: any;
}

export default function OrderDetailClient({ order: initialOrder }: Props) {
  const router = useRouter();
  const [order, setOrder] = useState(initialOrder);
  const [newStatus, setNewStatus] = useState(initialOrder.status);
  const [notes, setNotes] = useState("");
  const [courier, setCourier] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const historyStatuses: string[] = (order.statusHistory ?? []).map((h: any) => h.status);
  // Status persis seperti yang dibaca customer di halaman Lacak Pesanan.
  const customerStatus = getPaymentAwareOrderStatus(order.status, historyStatuses);

  async function handleUpdateStatus(statusToApply?: string, customNotes?: string) {
    setLoading(true);
    setFeedback(null);

    const targetStatus = statusToApply || newStatus;

    try {
      const res = await fetch(`/api/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: targetStatus,
          notes: customNotes || notes,
          courier: courier || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal memperbarui status" });
        setLoading(false);
        return;
      }

      setFeedback({ type: "success", text: "Status pesanan berhasil diperbarui!" });
      // Gabungkan agar relasi (user, product, dst.) tetap ada di state.
      setOrder((prev: any) => ({ ...prev, ...data.order }));
      setNewStatus(data.order.status);
      setNotes("");
      setCourier("");
      router.refresh();
    } catch (err) {
      setFeedback({ type: "error", text: "Terjadi kesalahan koneksi" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-lowest px-3 py-2 text-xs font-semibold text-on-surface-variant shadow-sm hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Pesanan</span>
        </Link>
        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.status} size="lg" />
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-primary-container/20 text-brand-800 border-brand-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Info Card */}
      <div className="relative overflow-hidden bg-surface-container-lowest rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="absolute left-0 right-0 top-0 flex h-1">
          <div className="h-full w-1/3 bg-cmyk-cyan" />
          <div className="h-full w-1/3 bg-cmyk-magenta" />
          <div className="h-full w-1/3 bg-cmyk-yellow" />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-outline-variant/30">
          <div>
            <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
              Order Detail Management
            </span>
            <h1 className="text-2xl font-black text-on-surface">
              {order.orderNumber}
            </h1>
            <span className="text-xs text-on-surface-variant/60">
              Dibuat pada {formatDateTime(order.createdAt)}
            </span>
          </div>

          <div className="text-right">
            <span className="text-xs text-on-surface-variant/60 block font-medium">Total Nilai Pesanan</span>
            <span className="text-2xl font-black text-primary">
              {formatRupiah(order.totalPrice)}
            </span>
          </div>
        </div>

        {/* 3 Kolom Info: Pelanggan, Produk, Pengiriman */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          {/* Info Customer */}
          <div className="p-4 bg-surface-container-low rounded-2xl space-y-2">
            <span className="font-bold text-on-surface uppercase tracking-wider text-[10px] flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-primary" />
              Data Pelanggan
            </span>
            <p className="font-bold text-on-surface text-sm">{order.user.name}</p>
            <p className="text-on-surface-variant flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-on-surface-variant/60" />
              {order.user.email}
            </p>
            <p className="text-on-surface-variant flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-on-surface-variant/60" />
              {order.user.phone || "-"}
            </p>
          </div>

          {/* Info Produk */}
          <div className="p-4 bg-surface-container-low rounded-2xl space-y-2">
            <span className="font-bold text-on-surface uppercase tracking-wider text-[10px] flex items-center gap-1">
              <Printer className="w-3.5 h-3.5 text-primary" />
              Spesifikasi Produk
            </span>
            <p className="font-bold text-on-surface text-sm">{order.product.name}</p>
            <p className="text-on-surface-variant">
              Bahan: {order.material ? order.material.name : "Standar"}
            </p>
            <p className="text-on-surface-variant">
              {order.width && order.height ? `Dimensi: ${order.width} x ${order.height} m \u2022 ` : ""}
              Jumlah: {order.quantity} {order.product.unit}
            </p>
            {order.finishings.length > 0 && (
              <p className="text-[11px] text-on-surface-variant/70">
                Finishing: {order.finishings.map((f: any) => f.finishing.name).join(", ")}
              </p>
            )}
          </div>

          {/* Info Pengiriman */}
          <div className="p-4 bg-surface-container-low rounded-2xl space-y-2">
            <span className="font-bold text-on-surface uppercase tracking-wider text-[10px] flex items-center gap-1">
              {order.pickupMethod === "DELIVERY" ? (
                <Truck className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Store className="w-3.5 h-3.5 text-primary" />
              )}
              Metode Penyerahan
            </span>
            <p className="font-bold text-on-surface text-sm">
              {order.pickupMethod === "DELIVERY" ? "Kirim ke Alamat" : "Ambil di Toko"}
            </p>
            {order.address && (
              <p className="text-on-surface-variant leading-relaxed">{order.address}</p>
            )}
          </div>
        </div>

        {/* File Desain & Pembayaran Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* File Desain */}
          <div className="p-4 border border-outline-variant/50 rounded-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">
              File Desain Cetak
            </span>
            {order.designFileUrl ? (
              <div className="flex items-center justify-between p-3 bg-primary-container/20/60 rounded-xl text-xs">
                <span className="font-semibold text-on-surface truncate max-w-xs">
                  {order.designFileUrl.split("/").pop()}
                </span>
                <a
                  href={order.designFileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-primary text-white rounded-lg font-semibold flex items-center gap-1"
                >
                  <span>Buka File</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant/60 italic">File desain belum diunggah</p>
            )}
            {order.designNotes && (
              <p className="text-xs text-on-surface-variant/70 bg-surface-container-low p-2.5 rounded-xl">
                Catatan Desain: "{order.designNotes}"
              </p>
            )}
          </div>

          {/* Bukti Pembayaran */}
          <div className="p-4 border border-outline-variant/50 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Bukti Pembayaran ({order.paymentMethod || "Belum Bayar"})
              </span>
              {order.status === "PENDING_PAYMENT" && (
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("PAID", "Pembayaran diverifikasi admin")}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px]"
                >
                  Verifikasi Lunas
                </button>
              )}
            </div>

            {order.paymentProofUrl ? (
              <div className="flex items-center justify-between p-3 bg-surface-container-low rounded-xl text-xs">
                <span className="font-semibold text-on-surface truncate max-w-xs">
                  {order.paymentProofUrl.split("/").pop()}
                </span>
                <a
                  href={order.paymentProofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-surface-container text-white rounded-lg font-semibold flex items-center gap-1"
                >
                  <span>Lihat Bukti</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant/60 italic">Bukti transfer belum diunggah</p>
            )}
          </div>
        </div>



        {/* Progress — identik dengan halaman Lacak Pesanan milik customer */}
        <div className="space-y-3 rounded-2xl border border-outline-variant/50 p-4">
          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Progress Pesanan (tampilan Lacak Pesanan customer)
            </span>
            <span className="text-[11px] text-on-surface-variant/70">
              Customer melihat status: <strong>{getOrderStatusLabel(customerStatus)}</strong>
            </span>
          </div>
          <OrderProgressTimeline
            status={customerStatus}
            historyStatuses={historyStatuses}
            pickupMethod={order.pickupMethod}
          />
          {customerStatus !== order.status && (
            <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Pembayaran belum tercatat lunas, sehingga customer tetap melihat
              &ldquo;Menunggu Pembayaran&rdquo;. Verifikasi pembayaran terlebih dahulu.
            </p>
          )}
        </div>

        {/* Panel Update Status & Pengiriman */}
        <div className="p-6 bg-surface-container rounded-xl space-y-4">
          <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand-400" />
            <span>Perbarui Status & Pengiriman Pesanan</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-on-surface-variant/60 mb-1.5 block font-semibold">Ubah Status Ke:</span>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface outline-none focus:ring-1 focus:ring-primary"
              >
                {TRACKING_STAGES.map((stage, index) => {
                  const adminStatuses = stage.statuses.filter(
                    (st) => !(CUSTOMER_ONLY_STATUS_CODES as readonly string[]).includes(st)
                  );
                  if (adminStatuses.length === 0) return null;
                  return (
                    <optgroup
                      key={stage.key}
                      label={`Tahap ${index + 1}: ${getStageLabel(stage, order.pickupMethod)}`}
                    >
                      {adminStatuses.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]} (Customer: {getCustomerStatusLabel(st, order.pickupMethod)})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
                <optgroup label="Lainnya">
                  <option value="CANCELLED">{ORDER_STATUS_LABELS.CANCELLED}</option>
                </optgroup>
              </select>
              <p className="mt-1.5 text-[11px] text-on-surface-variant/70">
                Status <strong>Selesai</strong> dikonfirmasi oleh pelanggan dari halaman lacak pesanan.
              </p>
            </div>

            {order.pickupMethod === "DELIVERY" && (
              <div>
                <span className="text-on-surface-variant/60 mb-1.5 block font-semibold">Nama Kurir:</span>
                <input
                  type="text"
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  placeholder="Contoh: JNE / SiCepat / Kurir Internal"
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            )}
          </div>

          <div>
            <span className="text-on-surface-variant/60 mb-1.5 block text-xs font-semibold">
              Catatan Log Perubahan:
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Paket sudah diserahkan ke kurir JNE..."
              className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <button
            type="button"
            disabled={loading || (CUSTOMER_ONLY_STATUS_CODES as readonly string[]).includes(newStatus)}
            onClick={() => handleUpdateStatus()}
            className="py-3 px-6 bg-primary hover:bg-primary/90 text-on-primary font-bold text-xs rounded-lg shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <span>Simpan Perubahan Status</span>
            )}
          </button>
        </div>

        {/* Tabel Riwayat Status Log */}
        <div className="pt-4 border-t border-outline-variant/30 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-on-surface">
            Riwayat Status Pesanan ({order.statusHistory.length})
          </h3>
          <div className="divide-y divide-ink-100 text-xs">
            {order.statusHistory.map((h: any) => (
              <div key={h.id} className="py-2.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <OrderStatusBadge status={h.status} size="sm" />
                    <span className="text-on-surface-variant/60 font-medium">oleh {h.changedBy}</span>
                  </div>
                  {h.notes && <p className="text-on-surface-variant mt-1">{h.notes}</p>}
                </div>
                <span className="text-[11px] text-on-surface-variant/60 shrink-0">
                  {formatDateTime(h.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
