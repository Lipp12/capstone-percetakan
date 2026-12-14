import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadFileBuffer } from "@/lib/upload";
import { randomUUID } from "crypto";
import { z } from "zod";

const reviewSchema = z.object({
  rating: z.number().int().min(1, "Rating minimal 1 bintang").max(5, "Rating maksimal 5 bintang"),
  comment: z.string().max(1000, "Ulasan maksimal 1000 karakter").optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu" },
        { status: 401 }
      );
    }

    const user = session.user as { id?: string; role?: string };
    if (user.role !== "CUSTOMER" || !user.id) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const order = await prisma.order.findFirst({
      where: { id: params.id, userId: user.id, status: "COMPLETED" },
      select: { id: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    }

    const reviews = await prisma.$queryRaw<Array<{
      id: string;
      orderId: string;
      userId: string;
      productId: string;
      rating: number;
      comment: string | null;
      imageUrl: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>>`
      SELECT "id", "orderId", "userId", "productId", "rating", "comment",
             "imageUrl", "createdAt", "updatedAt"
      FROM "Review"
      WHERE "orderId" = ${order.id}
      LIMIT 1;
    `;

    return NextResponse.json({ review: reviews[0] || null });
  } catch (error: any) {
    console.error("[Review GET Error]:", error);
    return NextResponse.json(
      { error: error?.message || "Gagal mengambil data ulasan" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu" },
        { status: 401 }
      );
    }

    const user = session.user as { id?: string; role?: string };

    // Validasi khusus akun pelanggan
    if (user.role !== "CUSTOMER" || !user.id) {
      return NextResponse.json(
        { error: "Fitur pemberian ulasan hanya dapat diakses oleh akun Pelanggan." },
        { status: 403 }
      );
    }

    // Ambil data pesanan
    const order = await prisma.order.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }

    // Validasi status pesanan: hanya pesanan yang sudah COMPLETED (selesai) yang dapat diulas
    if (order.status !== "COMPLETED") {
      return NextResponse.json(
        {
          error: "Ulasan hanya dapat diberikan untuk pesanan yang statusnya sudah Selesai (COMPLETED).",
        },
        { status: 400 }
      );
    }

    // Validasi payload (rating & komentar)
    const isMultipart = req.headers
      .get("content-type")
      ?.includes("multipart/form-data");
    let image: FormDataEntryValue | null = null;
    let reviewInput: unknown;
    if (isMultipart) {
      const body = await req.formData();
      image = body.get("image");
      reviewInput = {
        rating: Number(body.get("rating")),
        comment: body.get("comment") || "",
      };
    } else {
      reviewInput = await req.json();
    }

    const parsed = reviewSchema.safeParse(reviewInput);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data ulasan tidak valid." },
        { status: 400 }
      );
    }

    const { rating, comment } = parsed.data;
    const cleanComment = comment?.trim() || null;
    let imageUrl: string | undefined;

    if (image !== null && image !== "") {
      if (!(image instanceof File) || image.size === 0) {
        return NextResponse.json({ error: "Foto ulasan tidak valid." }, { status: 400 });
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedTypes.includes(image.type)) {
        return NextResponse.json(
          { error: "Format foto harus JPG, PNG, atau WEBP." },
          { status: 400 }
        );
      }
      if (image.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Ukuran foto maksimal 5 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await image.arrayBuffer());
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isPng =
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const isWebp =
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP";
      const matchesMimeType =
        (image.type === "image/jpeg" && isJpeg) ||
        (image.type === "image/png" && isPng) ||
        (image.type === "image/webp" && isWebp);

      if (!matchesMimeType) {
        return NextResponse.json(
          { error: "Isi file tidak sesuai dengan format gambar yang dipilih." },
          { status: 400 }
        );
      }

      imageUrl = await uploadFileBuffer(
        buffer,
        "reviews",
        image.name,
        "image"
      );
    }

    const reviews = await prisma.$queryRaw<Array<{
      id: string;
      orderId: string;
      userId: string;
      productId: string;
      rating: number;
      comment: string | null;
      imageUrl: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>>`
      INSERT INTO "Review" (
        "id", "orderId", "userId", "productId", "rating", "comment",
        "imageUrl", "createdAt", "updatedAt"
      )
      VALUES (
        ${`rev_${randomUUID().replace(/-/g, "")}`},
        ${order.id},
        ${order.userId},
        ${order.productId},
        ${rating},
        ${cleanComment},
        ${imageUrl ?? null},
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      ON CONFLICT ("orderId") DO UPDATE SET
        "rating" = excluded."rating",
        "comment" = excluded."comment",
        "imageUrl" = COALESCE(excluded."imageUrl", "imageUrl"),
        "updatedAt" = CURRENT_TIMESTAMP
      RETURNING "id", "orderId", "userId", "productId", "rating", "comment",
                "imageUrl", "createdAt", "updatedAt";
    `;
    const review = reviews[0];

    return NextResponse.json({
      success: true,
      message: "Terima kasih! Ulasan Anda telah berhasil disimpan.",
      data: review,
    });
  } catch (error: any) {
    console.error("[Review POST Error]:", error);
    return NextResponse.json(
      { error: error?.message || "Terjadi kesalahan internal saat menyimpan ulasan." },
      { status: 500 }
    );
  }
}
