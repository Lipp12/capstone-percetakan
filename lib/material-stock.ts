// lib/material-stock.ts
// Pengurangan stok bahan otomatis saat pesanan masuk tahap "Diproses"
// (status IN_PRODUCTION / "Proses Cetak") atau tahap sesudahnya.

import type { Prisma } from "@prisma/client";

/**
 * Status mulai dari tahap cetak ke belakang. Begitu pesanan masuk salah satu
 * status ini, bahan dianggap terpakai dan stok harus sudah dipotong, walaupun
 * tahap IN_PRODUCTION sendiri dilompati (misal kartu Kanban digeser langsung
 * ke Finishing).
 */
export const STOCK_CONSUMED_STATUSES = [
  "IN_PRODUCTION",
  "FINISHING",
  "READY",
  "SHIPPING",
  "COMPLETED",
] as const;

export function consumesMaterialStock(status: string): boolean {
  return (STOCK_CONSUMED_STATUSES as readonly string[]).includes(status);
}

type OrderForStock = {
  id: string;
  materialId: string | null;
  quantity: number;
  width: number | null;
  height: number | null;
  product: { unit: string };
  material: { unit: string } | null;
};

/** Jumlah bahan yang dipakai satu pesanan (m2 untuk produk per meter, pcs untuk lainnya). */
export function requiredMaterialQuantity(order: OrderForStock): number {
  const isM2 = order.product.unit.toLowerCase() === "m2";
  const area = isM2 ? (order.width || 1) * (order.height || 1) : 1;
  return Number((area * order.quantity).toFixed(2));
}

/**
 * Mencatat MaterialUsage dan memotong stok bahan untuk pesanan, tepat satu kali
 * per pesanan. Kalau pesanan sudah pernah tercatat memakai bahan (misal kartu
 * dibolak-balik antara Siap dicetak dan Proses Cetak), tidak dipotong lagi.
 *
 * Wajib dipanggil di dalam prisma.$transaction supaya pencatatan dan
 * pemotongan stok selalu jadi bersama.
 *
 * @returns jumlah bahan yang dipotong, atau 0 kalau tidak ada yang dipotong.
 */
export async function consumeMaterialStockOnce(
  tx: Prisma.TransactionClient,
  order: OrderForStock
): Promise<number> {
  if (!order.materialId) return 0;

  const alreadyRecorded = await tx.materialUsage.findFirst({
    where: { orderId: order.id },
    select: { id: true },
  });
  if (alreadyRecorded) return 0;

  const quantity = requiredMaterialQuantity(order);
  if (quantity <= 0) return 0;

  await tx.materialUsage.create({
    data: {
      materialId: order.materialId,
      orderId: order.id,
      quantity,
      unit: order.material?.unit || order.product.unit,
    },
  });

  await tx.material.update({
    where: { id: order.materialId },
    data: { stock: { decrement: quantity } },
  });

  return quantity;
}
