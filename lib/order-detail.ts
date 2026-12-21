// lib/order-detail.ts
// Relasi yang dipakai halaman detail pesanan admin. Dipakai bareng oleh
// halaman (app/admin/orders/[id]/page.tsx) dan API ubah status, supaya data
// yang dikembalikan API selalu lengkap dan bisa langsung menggantikan state
// di OrderDetailClient.

import type { Prisma } from "@prisma/client";

export const adminOrderDetailInclude = {
  // Jangan pakai `user: true`: itu ikut mengirim hash password ke browser.
  user: { select: { id: true, name: true, email: true, phone: true } },
  product: true,
  material: true,
  finishings: { include: { finishing: true } },
  statusHistory: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.OrderInclude;
