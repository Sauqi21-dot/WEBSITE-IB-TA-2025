export const GALLERY_CATEGORIES = [
  "Dokumentasi Kuliah",
  "Praktikum dan Tugas",
  "Kegiatan Kelas",
  "Momen Santai",
  "Lomba dan Prestasi",
  "Acara Kampus",
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export const DEFAULT_GALLERY_CATEGORY: GalleryCategory = "Dokumentasi Kuliah";

const LEGACY_CATEGORY_MAP: Record<string, GalleryCategory> = {
  Akademik: "Dokumentasi Kuliah",
  Kebersamaan: "Momen Santai",
  "Kegiatan Kampus": "Acara Kampus",
  "Lomba & Proyek": "Lomba dan Prestasi",
  "Praktikum & Tugas": "Praktikum dan Tugas",
  "Lomba & Prestasi": "Lomba dan Prestasi",
  "Prestasi & Acara": "Acara Kampus",
  Lainnya: "Momen Santai",
};

/**
 * Memetakan kategori lama (di kode atau data historis) ke kategori standar
 * untuk tampilan dan filter tanpa mengubah isi database.
 */
export function normalizeGalleryCategory(rawCategory?: string | null): string {
  const trimmed = (rawCategory || "").trim();
  if (!trimmed) return DEFAULT_GALLERY_CATEGORY;
  if ((GALLERY_CATEGORIES as readonly string[]).includes(trimmed)) {
    return trimmed;
  }
  return LEGACY_CATEGORY_MAP[trimmed] || trimmed;
}
