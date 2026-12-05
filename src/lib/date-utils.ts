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

export interface BirthdaySourceItem {
  id: string;
  full_name: string;
  nickname: string | null;
  photo_path: string | null;
  photo_public?: boolean;
  birthday_day: number | null;
  birthday_month: number | null;
  birthday_public?: boolean;
}

export interface BirthdayPersonComputed {
  id: string;
  full_name: string;
  nickname: string | null;
  photo_path: string | null;
  birthday_day: number;
  birthday_month: number;
  effectiveDay: number;
  effectiveMonth: number;
  daysUntil: number;
  isToday: boolean;
  isNext7Days: boolean;
}

export interface BirthdayMonthGroup {
  month: number;
  monthName: string;
  count: number;
  members: BirthdayPersonComputed[];
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Menghitung ulang tahun hari ini, 7 hari ke depan, dan kalender 12 bulan
 * berdasarkan zona waktu WIB (Asia/Jakarta).
 */
export function computeBirthdayData(
  items: BirthdaySourceItem[],
  now: Date = new Date()
): {
  wib: WibDateInfo;
  today: BirthdayPersonComputed[];
  next7Days: BirthdayPersonComputed[];
  calendar: BirthdayMonthGroup[];
} {
  const wib = getTodayWibInfo(now);
  const currentYear = wib.year;
  const currentMonth = wib.month;
  const currentDay = wib.day;
  const isCurrentYearLeap = isLeapYear(currentYear);
  const todayUtcMs = Date.UTC(currentYear, currentMonth - 1, currentDay);

  const publicList = items.filter(
    (item) =>
      item.birthday_public !== false &&
      typeof item.birthday_day === "number" &&
      typeof item.birthday_month === "number" &&
      item.birthday_day >= 1 &&
      item.birthday_month >= 1 &&
      item.birthday_month <= 12
  );

  const processed: BirthdayPersonComputed[] = publicList.map((item) => {
    const bDay = item.birthday_day as number;
    const bMonth = item.birthday_month as number;

    let effectiveDay = bDay;
    const effectiveMonth = bMonth;
    if (bMonth === 2 && bDay === 29 && !isCurrentYearLeap) {
      effectiveDay = 28;
    }

    const thisYearUtcMs = Date.UTC(currentYear, effectiveMonth - 1, effectiveDay);
    let diffDays = Math.round((thisYearUtcMs - todayUtcMs) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const nextYear = currentYear + 1;
      const isNextYearLeap = isLeapYear(nextYear);
      let nextEffectiveDay = bDay;
      if (bMonth === 2 && bDay === 29 && !isNextYearLeap) {
        nextEffectiveDay = 28;
      }
      const nextYearUtcMs = Date.UTC(nextYear, bMonth - 1, nextEffectiveDay);
      diffDays = Math.round((nextYearUtcMs - todayUtcMs) / (1000 * 60 * 60 * 24));
    }

    const isToday = effectiveMonth === currentMonth && effectiveDay === currentDay;
    const isNext7Days = diffDays > 0 && diffDays <= 7;

    return {
      id: item.id,
      full_name: item.full_name,
      nickname: item.nickname,
      photo_path: item.photo_public === false ? null : item.photo_path,
      birthday_day: bDay,
      birthday_month: bMonth,
      effectiveDay,
      effectiveMonth,
      daysUntil: diffDays,
      isToday,
      isNext7Days,
    };
  });

  const today = processed.filter((p) => p.isToday);
  const next7Days = processed
    .filter((p) => p.isNext7Days)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  const calendar: BirthdayMonthGroup[] = MONTH_NAMES_ID.map((name, index) => {
    const monthNum = index + 1;
    const members = processed
      .filter((p) => p.birthday_month === monthNum)
      .sort((a, b) => a.birthday_day - b.birthday_day);
    return {
      month: monthNum,
      monthName: name,
      count: members.length,
      members,
    };
  });

  return { wib, today, next7Days, calendar };
}
