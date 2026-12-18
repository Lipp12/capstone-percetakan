export const ACCEPTED_FILE_TYPES = ["pdf", "ai", "psd", "png", "jpg", "jpeg", "webp", "svg", "zip", "eps"];
export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB (sesuai route upload-design)

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "application/postscript", // AI/EPS
  "application/illustrator",
  "application/x-photoshop",
  "application/zip",
  "application/x-zip-compressed",
];

export function fileExtension(filename: string): string {
  const parts = (filename || "").toLowerCase().split(".");
  return parts.length > 1 ? parts.pop()! : "";
}

export const isValidEmail = (value = "") =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value.trim());

export const isValidPhone = (value = "") => {
  const digits = value.replace(/[^\d+]/g, "");
  const normalized = digits.startsWith("+62") ? digits.slice(1) : digits;
  return /^(62|0)\d{8,14}$/.test(normalized);
};

export function validateFile(file: File | null | undefined): string {
  if (!file) return "Berkas desain wajib diunggah.";
  const ext = fileExtension(file.name);
  if (!ACCEPTED_FILE_TYPES.includes(ext)) {
    return "Format berkas harus PDF, AI, PSD, PNG, JPG, atau JPEG.";
  }
  if (file.size > MAX_FILE_SIZE) {
    return "Ukuran berkas maksimal 25 MB.";
  }
  return "";
}

export function validateCustomerField(name: string, value: string): string {
  switch (name) {
    case "name":
      if (!value.trim()) return "Nama lengkap wajib diisi.";
      if (value.trim().length < 3) return "Nama minimal 3 karakter.";
      if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(value.trim()))
        return "Nama Lengkap harus terdiri dari huruf";
      return "";
    case "email":
      if (!value.trim()) return "Email wajib diisi.";
      if (!isValidEmail(value)) return "Format email belum benar (contoh: nama@email.com).";
      return "";
    case "phone":
      if (!value.trim()) return "Nomor telepon wajib diisi.";
      if (!isValidPhone(value)) return "Nomor telepon tidak valid (contoh: 0812 3456 7890).";
      return "";
    case "address":
      if (!value.trim()) return "Alamat wajib diisi.";
      if (value.trim().length < 10) return "Alamat terlalu singkat, mohon lengkapi.";
      return "";
    default:
      return "";
  }
}

export function validateQuantity(value: string | number, minOrder = 1): string {
  const quantity = Number(value);
  if (value === "" || value === null || value === undefined || Number.isNaN(quantity))
    return "Kuantitas wajib diisi.";
  if (!Number.isInteger(quantity)) return "Kuantitas harus bilangan bulat.";
  if (quantity < minOrder) return `Minimal pemesanan ${minOrder} pcs untuk produk ini.`;
  return "";
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(size >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}
// ─── Ulasan (review) ────────────────────────────────────────────────────────
// Dipakai bersama oleh form ulasan (client) dan API /api/orders/[id]/review.
export const REVIEW_COMMENT_MIN = 10;
export const REVIEW_COMMENT_MAX = 1000;

export type ReviewInput = { rating: number; comment: string };

export function validateReviewInput(input: {
  rating?: unknown;
  comment?: unknown;
}): { ok: true; data: ReviewInput } | { ok: false; error: string } {
  const rawRating = input.rating;
  if (rawRating === undefined || rawRating === null || rawRating === "" || rawRating === 0 || rawRating === "0") {
    return { ok: false, error: "Rating wajib diisi. Pilih 1 sampai 5 bintang." };
  }
  const rating = Number(rawRating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Rating harus berupa angka bulat 1 sampai 5." };
  }

  const comment = typeof input.comment === "string" ? input.comment.trim() : "";
  if (comment.length === 0) {
    return { ok: false, error: "Komentar ulasan wajib diisi." };
  }
  if (comment.length < REVIEW_COMMENT_MIN) {
    return { ok: false, error: `Komentar minimal ${REVIEW_COMMENT_MIN} karakter.` };
  }
  if (comment.length > REVIEW_COMMENT_MAX) {
    return { ok: false, error: `Komentar maksimal ${REVIEW_COMMENT_MAX} karakter.` };
  }
  if (!/[\p{L}\p{N}]/u.test(comment)) {
    return { ok: false, error: "Komentar harus berisi huruf atau angka." };
  }

  return { ok: true, data: { rating, comment } };
}
