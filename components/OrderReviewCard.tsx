"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Star, MessageSquare, CheckCircle2, AlertCircle, Loader2, Edit3, ImagePlus } from "lucide-react";
import { formatDate } from "@/lib/utils";
import {
  REVIEW_COMMENT_MAX,
  REVIEW_COMMENT_MIN,
  validateReviewInput,
} from "@/lib/validations";

interface ExistingReview {
  id: string;
  rating: number;
  comment?: string | null;
  imageUrl?: string | null;
  createdAt: string | Date;
  updatedAt?: string | Date;
}

interface Props {
  orderId: string;
  orderNumber: string;
  productName: string;
  orderStatus: string;
  existingReview?: ExistingReview | null;
  onSuccess?: (review: ExistingReview) => void;
}

const RATING_LABELS: Record<number, { text: string; color: string }> = {
  1: { text: "Sangat Kecewa", color: "text-red-600" },
  2: { text: "Kurang Puas", color: "text-amber-700" },
  3: { text: "Cukup / Standar", color: "text-amber-600" },
  4: { text: "Puas / Kualitas Bagus", color: "text-emerald-700" },
  5: { text: "Sangat Puas / Istimewa!", color: "text-emerald-800" },
};

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function Feedback({ type, message }: { type: "success" | "error"; message: string }) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
        type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {type === "success" ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
      )}
      <span>{message}</span>
    </div>
  );
}

export default function OrderReviewCard({
  orderId,
  orderNumber,
  productName,
  orderStatus,
  existingReview: initialReview,
  onSuccess,
}: Props) {
  const router = useRouter();
  const [review, setReview] = useState<ExistingReview | null>(initialReview || null);
  const [isEditing, setIsEditing] = useState<boolean>(!initialReview);
  const [rating, setRating] = useState<number>(initialReview?.rating || 0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>(initialReview?.comment || "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(initialReview?.imageUrl || null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(initialReview === undefined);
  const [errors, setErrors] = useState<{ rating?: string; comment?: string; image?: string }>({});
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!imageFile) return;
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  function applyReview(next: ExistingReview) {
    setReview(next);
    setRating(next.rating);
    setComment(next.comment || "");
    setImagePreview(next.imageUrl || null);
    setImageFile(null);
    setIsEditing(false);
  }

  // Ambil ulasan dari server jika tidak dikirim lewat props.
  useEffect(() => {
    if (initialReview !== undefined || orderStatus !== "COMPLETED") {
      setLoadingInitial(false);
      return;
    }
    fetch(`/api/orders/${orderId}/review`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.review) applyReview(data.review);
      })
      .catch((err) => console.warn("[OrderReviewCard] Gagal memuat ulasan:", err))
      .finally(() => setLoadingInitial(false));
  }, [orderId, orderStatus, initialReview]);

  if (orderStatus !== "COMPLETED") return null;

  if (loadingInitial) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-3xl border border-outline-variant bg-surface-container-lowest p-6 text-xs text-on-surface-variant shadow-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Memuat data ulasan...</span>
      </div>
    );
  }

  const activeStarCount = hoverRating || rating;
  const trimmedLength = comment.trim().length;

  function startEdit() {
    setFeedback(null);
    setErrors({});
    setIsEditing(true);
  }

  function cancelEdit() {
    if (review) applyReview(review);
    setErrors({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    // Validasi di sisi client (aturan sama dengan server).
    // Rating & komentar dicek terpisah agar semua pesan error tampil sekaligus.
    const nextErrors: typeof errors = {};
    const ratingCheck = validateReviewInput({ rating, comment: "x".repeat(REVIEW_COMMENT_MIN) });
    if (!ratingCheck.ok) nextErrors.rating = ratingCheck.error;
    const commentCheck = validateReviewInput({ rating: 5, comment });
    if (!commentCheck.ok) nextErrors.comment = commentCheck.error;
    if (imageFile) {
      if (!ALLOWED_IMAGE_TYPES.includes(imageFile.type)) {
        nextErrors.image = "Format foto harus JPG, PNG, atau WEBP.";
      } else if (imageFile.size > 5 * 1024 * 1024) {
        nextErrors.image = "Ukuran foto maksimal 5 MB.";
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("rating", String(rating));
      formData.set("comment", comment.trim());
      if (imageFile) formData.set("image", imageFile);

      const res = await fetch(`/api/orders/${orderId}/review`, {
        method: review ? "PUT" : "POST",
        body: formData,
      });
      const data = await res.json();

      if (res.status === 409 && data.review) {
        // Ulasan sudah ada (mis. dikirim dari tab lain): tampilkan yang tersimpan.
        applyReview(data.review);
        setFeedback({ type: "error", message: data.error });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim ulasan");
      }

      applyReview(data.data);
      setFeedback({ type: "success", message: data.message || "Ulasan berhasil disimpan!" });
      onSuccess?.(data.data);
      router.refresh();
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: err.message || "Terjadi kesalahan saat menyimpan ulasan.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Tampilan ulasan yang sudah tersimpan ──────────────────────────────────
  if (review && !isEditing) {
    return (
      <div className="space-y-4 rounded-3xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-3 border-b border-surface-container-high pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-on-surface">Ulasan Anda untuk Pesanan Ini</h3>
              <p className="text-xs text-on-surface-variant">
                Dikirim pada {formatDate(review.createdAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-semibold text-on-surface transition hover:bg-surface-container sm:self-auto"
          >
            <Edit3 className="h-3.5 w-3.5 text-primary" />
            <span>Ubah Ulasan</span>
          </button>
        </div>

        {feedback && <Feedback {...feedback} />}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1" aria-label={`Rating ${review.rating} dari 5`}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-5 w-5 ${
                    star <= review.rating ? "fill-amber-400 text-amber-400" : "text-outline-variant"
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-bold text-on-surface">{review.rating}/5</span>
            <span className={`text-xs font-semibold ${RATING_LABELS[review.rating]?.color || ""}`}>
              • {RATING_LABELS[review.rating]?.text}
            </span>
          </div>

          {review.comment && (
            <p className="rounded-2xl border border-outline-variant/60 bg-surface-container-low p-3.5 text-xs italic leading-relaxed text-on-surface-variant sm:text-sm">
              &ldquo;{review.comment}&rdquo;
            </p>
          )}
          {review.imageUrl && (
            <img
              src={review.imageUrl}
              alt={`Foto ulasan untuk ${productName}`}
              className="mt-3 max-h-72 w-auto max-w-full rounded-xl border border-outline-variant object-contain"
            />
          )}
        </div>
        <p className="text-xs text-emerald-800">
          Ulasan ini tampil di halaman katalog produk {productName}.
        </p>
      </div>
    );
  }

  // ── Form input / edit ulasan ──────────────────────────────────────────────
  return (
    <div className="space-y-6 rounded-3xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Ulasan Pelanggan
          </span>
          <h2 className="mt-1 text-2xl font-black text-on-surface">
            {review ? "Ubah Ulasan Anda" : "Bagaimana Kualitas Cetakan Anda?"}
          </h2>
          <p className="mt-1 text-xs text-on-surface-variant">
            Berikan nilai dan komentar untuk pesanan <strong>#{orderNumber}</strong> ({productName}).
          </p>
        </div>
      </div>

      {feedback && <Feedback {...feedback} />}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Rating bintang */}
        <fieldset>
          <legend className="mb-2 block text-xs font-semibold text-on-surface">
            Rating <span className="text-red-600">*</span>
          </legend>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-1.5 rounded-2xl border bg-surface-container-low p-2.5 ${
                errors.rating ? "border-red-400" : "border-outline-variant"
              }`}
              onMouseLeave={() => setHoverRating(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeStarCount;
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onClick={() => {
                      setRating(star);
                      setErrors((prev) => ({ ...prev, rating: undefined }));
                    }}
                    className="rounded-lg p-1 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95"
                    aria-label={`Beri ${star} bintang`}
                    aria-pressed={rating === star}
                  >
                    <Star
                      className={`h-7 w-7 transition sm:h-8 sm:w-8 ${
                        filled ? "fill-amber-400 text-amber-400" : "text-outline-variant hover:text-amber-300"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-semibold">
              {activeStarCount > 0 ? (
                <>
                  <span className="mr-1.5 text-sm font-bold text-on-surface">{activeStarCount} / 5</span>
                  <span className={RATING_LABELS[activeStarCount]?.color}>
                    {RATING_LABELS[activeStarCount]?.text}
                  </span>
                </>
              ) : (
                <span className="text-on-surface-variant">Belum dipilih</span>
              )}
            </div>
          </div>
          {errors.rating && <p className="mt-1.5 text-[11px] text-red-600">{errors.rating}</p>}
        </fieldset>

        {/* Komentar */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor={`review-comment-${orderId}`}
              className="flex items-center gap-1.5 text-xs font-semibold text-on-surface"
            >
              <MessageSquare className="h-3.5 w-3.5 text-on-surface-variant" />
              <span>
                Komentar <span className="text-red-600">*</span>
              </span>
            </label>
            <span
              className={`text-[11px] ${
                trimmedLength > 0 && trimmedLength < REVIEW_COMMENT_MIN ? "text-amber-700" : "text-outline"
              }`}
            >
              {comment.length}/{REVIEW_COMMENT_MAX}
            </span>
          </div>
          <textarea
            id={`review-comment-${orderId}`}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              if (errors.comment) setErrors((prev) => ({ ...prev, comment: undefined }));
            }}
            maxLength={REVIEW_COMMENT_MAX}
            rows={4}
            aria-invalid={!!errors.comment}
            placeholder="Ceritakan kepuasan Anda terhadap ketajaman warna, kualitas bahan, kecepatan selesai, atau pelayanan kami..."
            className={`w-full resize-none rounded-2xl border bg-surface-container-lowest p-3.5 text-xs text-on-surface outline-none transition placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm ${
              errors.comment ? "border-red-400" : "border-outline-variant"
            }`}
          />
          {errors.comment ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.comment}</p>
          ) : (
            <p className="mt-1 text-[11px] text-on-surface-variant">
              Minimal {REVIEW_COMMENT_MIN} karakter.
            </p>
          )}
        </div>

        {/* Foto (opsional) */}
        <div>
          <label
            htmlFor={`review-photo-${orderId}`}
            className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-on-surface"
          >
            <ImagePlus className="h-4 w-4 text-on-surface-variant" />
            Foto hasil cetak (Opsional)
          </label>
          <input
            id={`review-photo-${orderId}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              setImageFile(event.target.files?.[0] || null);
              setErrors((prev) => ({ ...prev, image: undefined }));
            }}
            className="block w-full text-xs text-on-surface-variant file:mr-3 file:rounded-lg file:border-0 file:bg-surface-container file:px-3 file:py-2 file:text-xs file:font-semibold file:text-on-surface hover:file:bg-surface-container-high"
          />
          {errors.image ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.image}</p>
          ) : (
            <p className="mt-1 text-[11px] text-on-surface-variant">Format JPG, PNG, atau WEBP. Maksimal 5 MB.</p>
          )}
          {imagePreview && (
            <div className="mt-3">
              <img
                src={imagePreview}
                alt="Pratinjau foto ulasan"
                className="max-h-56 w-auto max-w-full rounded-xl border border-outline-variant object-contain"
              />
              {review?.imageUrl && !imageFile && (
                <p className="mt-1 text-[11px] text-on-surface-variant">
                  Foto tersimpan. Pilih foto lain untuk menggantinya.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-1">
          {review && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-xl border border-outline-variant px-4 py-2.5 text-xs font-semibold text-on-surface transition hover:bg-surface-container"
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-on-primary shadow-sm transition hover:bg-primary/90 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Star className="h-4 w-4" />
                <span>{review ? "Simpan Perubahan Ulasan" : "Kirim Ulasan"}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
