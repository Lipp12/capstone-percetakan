import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadFileBuffer } from "@/lib/upload";
import { randomUUID } from "crypto";
import { validateReviewInput } from "@/lib/validations";

export const dynamic = "force-dynamic";

// Catatan: query memakai SQL mentah karena Prisma Client yang ter-generate
// belum mengenal kolom Review.imageUrl (lihat migrasi add_review_image_url).

type ReviewRow = {
  id: string;
  orderId: string;
  userId: string;
  productId: string;
  rating: number;
  comment: string | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type CustomerContext =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

async function requireCustomer(): Promise<CustomerContext> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 }),
    };
  }
  const user = session.user as { id?: string; role?: string };
  if (user.role !== "CUSTOMER" || !user.id) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Fitur ulasan hanya dapat diakses oleh akun Pelanggan." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, userId: user.id };
}

async function findExistingReview(orderId: string): Promise<ReviewRow | null> {
  const rows = await prisma.$queryRaw<ReviewRow[]>`
    SELECT "id", "orderId", "userId", "productId", "rating", "comment",
           "imageUrl", "createdAt", "updatedAt"
    FROM "Review"
    WHERE "orderId" = ${orderId}
    LIMIT 1;
  `;
  return rows[0] || null;
}

type ParsedBody =
  | { ok: true; rating: number; comment: string; image: FormDataEntryValue | null }
  | { ok: false; response: NextResponse };

/** Membaca & memvalidasi body (multipart atau JSON). */
async function parseReviewBody(req: NextRequest): Promise<ParsedBody> {
  const isMultipart = req.headers.get("content-type")?.includes("multipart/form-data");
  let image: FormDataEntryValue | null = null;
  let raw: { rating?: unknown; comment?: unknown };

  try {
    if (isMultipart) {
      const body = await req.formData();
      image = body.get("image");
      raw = { rating: body.get("rating"), comment: body.get("comment") };
    } else {
      raw = await req.json();
    }
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Format data ulasan tidak valid." }, { status: 400 }),
    };
  }

  const parsed = validateReviewInput(raw ?? {});
  if (!parsed.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: parsed.error }, { status: 400 }),
    };
  }

  return { ok: true, rating: parsed.data.rating, comment: parsed.data.comment, image };
}

type UploadResult =
  | { ok: true; imageUrl: string | null }
  | { ok: false; response: NextResponse };

/** Validasi & unggah foto ulasan (opsional). */
async function handleImage(image: FormDataEntryValue | null): Promise<UploadResult> {
  if (image === null || image === "") return { ok: true, imageUrl: null };

  const fail = (error: string): UploadResult => ({
    ok: false,
    response: NextResponse.json({ error }, { status: 400 }),
  });

  if (!(image instanceof File) || image.size === 0) return fail("Foto ulasan tidak valid.");

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(image.type)) return fail("Format foto harus JPG, PNG, atau WEBP.");
  if (image.size > 5 * 1024 * 1024) return fail("Ukuran foto maksimal 5 MB.");

  const buffer = Buffer.from(await image.arrayBuffer());
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp =
    buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  const matchesMimeType =
    (image.type === "image/jpeg" && isJpeg) ||
    (image.type === "image/png" && isPng) ||
    (image.type === "image/webp" && isWebp);

  if (!matchesMimeType) return fail("Isi file tidak sesuai dengan format gambar yang dipilih.");

  const imageUrl = await uploadFileBuffer(buffer, "reviews", image.name, "image");
  return { ok: true, imageUrl };
}

/** Pesanan milik customer yang sudah COMPLETED, atau respons error. */
async function findReviewableOrder(orderId: string, userId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    select: { id: true, userId: true, productId: true, status: true },
  });
  if (!order) {
    return {
      order: null,
      response: NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 }),
    };
  }
  if (order.status !== "COMPLETED") {
    return {
      order: null,
      response: NextResponse.json(
        { error: "Ulasan hanya dapat diberikan untuk pesanan yang sudah berstatus Selesai." },
        { status: 400 }
      ),
    };
  }
  return { order, response: null };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ctx = await requireCustomer();
    if (!ctx.ok) return ctx.response;

    const order = await prisma.order.findFirst({
      where: { id: params.id, userId: ctx.userId },
      select: { id: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({ review: await findExistingReview(order.id) });
  } catch (error) {
    console.error("[Review GET Error]:", error);
    return NextResponse.json({ error: "Gagal mengambil data ulasan" }, { status: 500 });
  }
}

/** Membuat ulasan baru. Satu pesanan hanya boleh punya satu ulasan. */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ctx = await requireCustomer();
    if (!ctx.ok) return ctx.response;

    const { order, response } = await findReviewableOrder(params.id, ctx.userId);
    if (!order) return response;

    // Cegah duplikasi sebelum mengunggah foto.
    const existing = await findExistingReview(order.id);
    if (existing) {
      return NextResponse.json(
        {
          error: "Anda sudah memberikan ulasan untuk pesanan ini. Gunakan tombol Ubah Ulasan untuk memperbaruinya.",
          review: existing,
        },
        { status: 409 }
      );
    }

    const body = await parseReviewBody(req);
    if (!body.ok) return body.response;

    const upload = await handleImage(body.image);
    if (!upload.ok) return upload.response;

    // ON CONFLICT DO NOTHING + kolom orderId yang UNIQUE menjamin tidak ada
    // ulasan ganda walau dua request masuk bersamaan.
    const rows = await prisma.$queryRaw<ReviewRow[]>`
      INSERT INTO "Review" (
        "id", "orderId", "userId", "productId", "rating", "comment",
        "imageUrl", "createdAt", "updatedAt"
      )
      VALUES (
        ${`rev_${randomUUID().replace(/-/g, "")}`},
        ${order.id},
        ${order.userId},
        ${order.productId},
        ${body.rating},
        ${body.comment},
        ${upload.imageUrl},
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      ON CONFLICT ("orderId") DO NOTHING
      RETURNING "id", "orderId", "userId", "productId", "rating", "comment",
                "imageUrl", "createdAt", "updatedAt";
    `;

    if (!rows[0]) {
      return NextResponse.json(
        {
          error: "Anda sudah memberikan ulasan untuk pesanan ini.",
          review: await findExistingReview(order.id),
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Terima kasih! Ulasan Anda telah berhasil disimpan.",
        data: rows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Review POST Error]:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal saat menyimpan ulasan." },
      { status: 500 }
    );
  }
}

/** Memperbarui ulasan milik customer sendiri. */
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ctx = await requireCustomer();
    if (!ctx.ok) return ctx.response;

    const { order, response } = await findReviewableOrder(params.id, ctx.userId);
    if (!order) return response;

    const existing = await findExistingReview(order.id);
    if (!existing || existing.userId !== ctx.userId) {
      return NextResponse.json(
        { error: "Ulasan belum ada. Kirim ulasan baru terlebih dahulu." },
        { status: 404 }
      );
    }

    const body = await parseReviewBody(req);
    if (!body.ok) return body.response;

    const upload = await handleImage(body.image);
    if (!upload.ok) return upload.response;

    // Foto lama dipertahankan bila customer tidak mengunggah foto baru.
    const rows = upload.imageUrl
      ? await prisma.$queryRaw<ReviewRow[]>`
          UPDATE "Review"
          SET "rating" = ${body.rating},
              "comment" = ${body.comment},
              "imageUrl" = ${upload.imageUrl},
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${existing.id}
          RETURNING "id", "orderId", "userId", "productId", "rating", "comment",
                    "imageUrl", "createdAt", "updatedAt";
        `
      : await prisma.$queryRaw<ReviewRow[]>`
          UPDATE "Review"
          SET "rating" = ${body.rating},
              "comment" = ${body.comment},
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${existing.id}
          RETURNING "id", "orderId", "userId", "productId", "rating", "comment",
                    "imageUrl", "createdAt", "updatedAt";
        `;

    return NextResponse.json({
      success: true,
      message: "Ulasan Anda berhasil diperbarui.",
      data: rows[0],
    });
  } catch (error) {
    console.error("[Review PUT Error]:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal saat memperbarui ulasan." },
      { status: 500 }
    );
  }
}
