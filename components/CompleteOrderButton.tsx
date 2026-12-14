"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";

interface Props {
  orderId: string;
}

export default function CompleteOrderButton({ orderId }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function completeOrder() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/orders/${orderId}/complete`, {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Pesanan gagal diselesaikan.");
        return;
      }

      router.push("/riwayat-pesanan?status=COMPLETED");
    } catch {
      setError("Terjadi kesalahan koneksi. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={completeOrder}
        disabled={loading}
        className="pointer-events-auto inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CheckCircle2 className="h-4 w-4" />
        )}
        <span>{loading ? "Memproses..." : "Selesaikan Pesanan"}</span>
      </button>
      {error && (
        <p role="alert" className="max-w-48 text-[10px] text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
