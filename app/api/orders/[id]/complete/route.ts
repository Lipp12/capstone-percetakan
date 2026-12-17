import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as { id?: string; name?: string; role?: string };
    if (user.role !== "CUSTOMER" || !user.id) {
      return NextResponse.json(
        { error: "Hanya pelanggan yang dapat mengonfirmasi pesanan miliknya" },
        { status: 403 }
      );
    }

    const order = await prisma.order.findFirst({
      where: { id: params.id, userId: user.id },
      select: { id: true, status: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    }
    if (order.status !== "READY" && order.status !== "SHIPPING") {
      return NextResponse.json(
        { error: "Hanya pesanan berstatus Siap Diambil atau Dikirim yang dapat diselesaikan" },
        { status: 409 }
      );
    }

    const completed = await prisma.$transaction(async (transaction) => {
      const result = await transaction.order.updateMany({
        where: { id: order.id, userId: user.id, status: order.status },
        data: { status: "COMPLETED" },
      });

      if (result.count !== 1) return false;

      await transaction.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: "COMPLETED",
          notes: "Pesanan dikonfirmasi selesai oleh pelanggan",
          changedBy: user.name || "Pelanggan",
        },
      });

      return true;
    });

    if (!completed) {
      return NextResponse.json(
        { error: "Status pesanan berubah. Muat ulang halaman dan coba lagi." },
        { status: 409 }
      );
    }

    return NextResponse.json({ message: "Pesanan berhasil diselesaikan" });
  } catch (error) {
    console.error("Complete Order error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyelesaikan pesanan" },
      { status: 500 }
    );
  }
}
