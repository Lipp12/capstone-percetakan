"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Menjaga halaman Lacak Pesanan selalu sinkron dengan perubahan yang dibuat
 * admin di "Kelola Pesanan". Status dicek berkala (dan saat tab kembali
 * aktif); bila status/updatedAt di database berubah, halaman server
 * di-refresh sehingga badge, timeline, dan log riwayat ikut ter-update.
 */
export default function OrderStatusAutoRefresh({
  orderId,
  status,
  updatedAt,
  active = true,
  intervalMs = 10000,
}: {
  orderId: string;
  status: string;
  updatedAt: string;
  active?: boolean;
  intervalMs?: number;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;

    let stopped = false;
    let inFlight = false;

    const check = async () => {
      if (stopped || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const res = await fetch(`/api/orders/${orderId}/status`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const latestUpdatedAt = data?.updatedAt
          ? new Date(data.updatedAt).toISOString()
          : updatedAt;
        if (!stopped && (data?.status !== status || latestUpdatedAt !== updatedAt)) {
          router.refresh();
        }
      } catch {
        // dicoba lagi pada interval berikutnya
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(check, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [orderId, status, updatedAt, active, intervalMs, router]);

  return null;
}
