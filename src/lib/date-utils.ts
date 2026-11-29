export const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function getMaxDaysInMonth(month?: number | string | null): number {
  const m = typeof month === "string" ? parseInt(month, 10) : month;
  if (!m || isNaN(m)) return 31;
  if (m === 2) return 29;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
}

/**
 * Format tanggal lahir tanpa tahun dalam bahasa Indonesia: "12 Desember".
 */
export function formatTanggalLahir(day?: number | null, month?: number | null): string {
  if (!day || !month) return "";
  if (month < 1 || month > 12 || day < 1 || day > getMaxDaysInMonth(month)) {
    return "";
  }
  return `${day} ${MONTH_NAMES_ID[month - 1]}`;
}

const WEEKDAY_EN_TO_ID: Record<string, string> = {
  Sun: "Minggu",
  Mon: "Senin",
  Tue: "Selasa",
  Wed: "Rabu",
  Thu: "Kamis",
  Fri: "Jumat",
  Sat: "Sabtu",
};

export interface WibDateInfo {
  year: number;
  month: number;
  day: number;
  dayName: string;
}

/**
 * Mengambil tanggal dan nama hari saat ini di zona waktu WIB (Asia/Jakarta).
 */
export function getTodayWibInfo(date: Date = new Date()): WibDateInfo {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  return {
    year: parseInt(map.year, 10),
    month: parseInt(map.month, 10),
    day: parseInt(map.day, 10),
    dayName: WEEKDAY_EN_TO_ID[map.weekday] || "Senin",
  };
}
