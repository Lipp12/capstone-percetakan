import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import OrderFormClient from "./OrderFormClient";
import ProductReviews from "@/components/ProductReviews";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    id: string; // productId
  };
  searchParams: {
    repeatOrderId?: string;
  };
}

export default async function CustomOrderPage({ params, searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(`/login?callbackUrl=/order/${params.id}`);
  }

  const product = await prisma.product.findUnique({
    where: { id: params.id },
    include: {
      materials: {
        include: { material: true },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const [finishings, reviews, reviewSummary] = await Promise.all([
    prisma.finishing.findMany(),
    prisma.$queryRaw<Array<{
      id: string;
      rating: number;
      comment: string | null;
      imageUrl: string | null;
      createdAt: Date;
    }>>`
      SELECT "id", "rating", "comment", "imageUrl", "createdAt"
      FROM "Review"
      WHERE "productId" = ${product.id}
      ORDER BY "createdAt" DESC
      LIMIT 5;
    `,
    prisma.$queryRaw<Array<{ totalReviews: number; averageRating: number | null }>>`
      SELECT COUNT(*)::int AS "totalReviews", AVG("rating")::float8 AS "averageRating"
      FROM "Review"
      WHERE "productId" = ${product.id};
    `,
  ]);
  const totalReviews = Number(reviewSummary[0]?.totalReviews || 0);
  const averageRating = reviewSummary[0]?.averageRating ?? null;

  // Jika repeat order, ambil data pesanan lama untuk prefill form
  let initialData: any = null;
  if (searchParams.repeatOrderId) {
    const oldOrder = await prisma.order.findUnique({
      where: { id: searchParams.repeatOrderId },
      include: {
        finishings: true,
      },
    });

    if (oldOrder && oldOrder.productId === product.id) {
      initialData = {
        materialId: oldOrder.materialId || "",
        width: oldOrder.width || 1,
        height: oldOrder.height || 1,
        quantity: oldOrder.quantity || 1,
        pickupMethod: oldOrder.pickupMethod || "PICKUP",
        address: oldOrder.address || "",
        finishingIds: oldOrder.finishings.map((f) => f.finishingId),
        notes: oldOrder.notes || "",
      };
    }
  }

  return (
    <div className="w-full max-w-[1280px] mx-auto space-y-8 px-4 lg:px-10 pt-8 pb-8 bg-background min-h-screen">
      <div className="space-y-1">
        <span className="font-label-caps text-label-caps text-tertiary uppercase tracking-widest">
          Formulir Pemesanan Custom
        </span>
        <h1 className="font-epilogue text-2xl sm:text-3xl font-bold text-on-surface">
          Kustomisasi Pesanan: {product.name}
        </h1>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          Tentukan spesifikasi ukuran, material, dan finishing. Estimasi harga langsung dihitung secara otomatis.
        </p>
      </div>

      <OrderFormClient
        product={product}
        finishings={finishings}
        initialData={initialData}
      />

      <div className="border-t border-outline-variant/60 pt-8 sm:pt-10">
        <ProductReviews
          productName={product.name}
          reviews={reviews}
          totalReviews={totalReviews}
          averageRating={averageRating}
        />
      </div>
    </div>
  );
}
