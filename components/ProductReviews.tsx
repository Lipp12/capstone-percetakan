import { BadgeCheck, MessageSquare, Star } from "lucide-react";

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  imageUrl: string | null;
  createdAt: Date;
  customerName?: string | null;
}

interface Props {
  productName: string;
  reviews: Review[];
  totalReviews: number;
  averageRating: number | null;
}

/** "Budi Santoso" -> "Budi S." agar nama pelanggan tampil tanpa membuka data lengkap. */
function displayCustomerName(name?: string | null): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Pelanggan";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export default function ProductReviews({
  productName,
  reviews,
  totalReviews,
  averageRating,
}: Props) {
  return (
    <section className="space-y-5" aria-labelledby="product-reviews-heading">
      <header className="flex flex-col justify-between gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-800">
            <BadgeCheck className="h-3.5 w-3.5" />
            Pengalaman &amp; ulasan terverifikasi
          </span>
          <h2 id="product-reviews-heading" className="mt-2 text-xl font-bold text-on-surface sm:text-2xl">
            Ulasan Pelanggan {productName}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
            Pendapat pelanggan yang telah menyelesaikan pesanan produk ini.
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-outline-variant/60 bg-surface-container-low p-4 sm:min-w-64">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-extrabold text-on-surface">
                {averageRating === null ? "—" : averageRating.toFixed(1)}
              </span>
              <span className="text-xs text-on-surface-variant">/ 5</span>
            </div>
            <div className="mt-1 flex items-center gap-0.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3.5 w-3.5 ${
                    averageRating !== null && star <= Math.round(averageRating)
                      ? "fill-amber-400 text-amber-400"
                      : "text-outline-variant"
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="h-10 w-px bg-outline-variant/70" />
          <div>
            <p className="text-sm font-bold text-on-surface">
              {totalReviews} ulasan
            </p>
            <p className="mt-0.5 text-[10px] text-on-surface-variant">
              dari pesanan selesai
            </p>
          </div>
        </div>
      </header>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
          <MessageSquare className="mx-auto h-6 w-6 text-outline" />
          <p className="mt-2 text-sm font-semibold text-on-surface">
            Belum ada ulasan untuk produk ini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="flex flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className="flex items-center gap-0.5"
                  aria-label={`Rating ${review.rating} dari 5`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-4 w-4 ${
                        star <= review.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-outline-variant"
                      }`}
                    />
                  ))}
                </div>
                <time className="text-[9px] font-semibold uppercase text-on-surface-variant">
                  {new Date(review.createdAt).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </time>
              </div>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-on-surface-variant">
                {review.comment ? `“${review.comment}”` : "Pelanggan memberikan penilaian untuk produk ini."}
              </p>
              {review.imageUrl && (
                <img
                  src={review.imageUrl}
                  alt={`Foto ulasan pelanggan untuk ${productName}`}
                  loading="lazy"
                  className="mt-3 max-h-72 w-auto max-w-full rounded-xl border border-outline-variant object-contain"
                />
              )}
              <div className="mt-4 flex items-center gap-2 border-t border-outline-variant/60 pt-3">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-on-surface"
                  aria-hidden="true"
                >
                  {displayCustomerName(review.customerName).charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-on-surface">
                    {displayCustomerName(review.customerName)}
                  </p>
                  <p className="flex items-center gap-1 text-[10px] text-emerald-800">
                    <BadgeCheck className="h-3 w-3" />
                    Pembeli terverifikasi
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {totalReviews > reviews.length && (
        <p className="text-center text-xs text-on-surface-variant">
          Menampilkan {reviews.length} ulasan terbaru dari {totalReviews} ulasan.
        </p>
      )}
    </section>
  );
}
