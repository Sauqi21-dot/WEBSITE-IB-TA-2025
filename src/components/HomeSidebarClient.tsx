"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  BirthdaySourceItem,
  computeBirthdayData,
  formatTanggalLahir,
  getTodayWibInfo,
} from "@/lib/date-utils";
import type { PublicScheduleItem } from "@/lib/public-data";

interface HomeSidebarClientProps {
  schedules: PublicScheduleItem[];
  birthdaySources: BirthdaySourceItem[];
  initialDayName: string;
}

export default function HomeSidebarClient({
  schedules,
  birthdaySources,
  initialDayName,
}: HomeSidebarClientProps) {
  const [todayDayName, setTodayDayName] = useState<string>(initialDayName);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  useEffect(() => {
    const wib = getTodayWibInfo(new Date());
    setTodayDayName(wib.dayName);
    setNowTick(new Date());

    async function checkAuth() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setIsLoggedIn(true);
        }
      } catch {
        // Abaikan jika gagal cek sesi
      }
    }
    checkAuth();
  }, []);

  const todaySchedules = useMemo(
    () => schedules.filter((s) => s.day === todayDayName),
    [schedules, todayDayName]
  );

  const upcomingBirthdays = useMemo(() => {
    const { today, next7Days } = computeBirthdayData(birthdaySources, nowTick);
    return [...today, ...next7Days].slice(0, 3);
  }, [birthdaySources, nowTick]);

  return (
    <aside className="md:col-span-4 space-y-6">
      {/* Pratinjau Jadwal Hari Ini */}
      <div className="bg-white border border-ib-border p-5 rounded shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-ib-border pb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-ib-dark">
            Jadwal Kuliah Hari Ini
          </span>
          <span className="text-xs font-semibold text-ib-accent bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
            {todayDayName}
          </span>
        </div>

        {todaySchedules.length === 0 ? (
          <p className="text-xs text-ib-text/60 italic py-2">
            Tidak ada jadwal kuliah untuk hari {todayDayName}.
          </p>
        ) : (
          <div className="space-y-2.5">
            {todaySchedules.map((s) => (
              <div key={s.id} className="p-3 bg-[#FCFAF5] border border-ib-border rounded text-xs">
                <div className="flex justify-between items-baseline">
                  <span className="font-mono font-bold text-ib-action">
                    {s.start_time} - {s.end_time}
                  </span>
                  <span className="text-[11px] text-ib-text/70">{s.room}</span>
                </div>
                <p className="font-semibold text-ib-dark mt-1">{s.course_name}</p>
                <p className="text-[11px] text-ib-text/60">{s.lecturer_name}</p>
              </div>
            ))}
          </div>
        )}

        <Link
          href="/jadwal"
          className="text-xs text-ib-action font-semibold hover:underline block pt-1"
        >
          Lihat Jadwal Lengkap (Tersedia Offline) &rarr;
        </Link>
      </div>

      {/* Pratinjau Ulang Tahun Terdekat */}
      <div className="bg-white border border-ib-border p-5 rounded shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-ib-border pb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-ib-dark">
            Ulang Tahun Terdekat
          </span>
          <span className="text-xs text-ib-text/60">WIB</span>
        </div>

        {upcomingBirthdays.length === 0 ? (
          <p className="text-xs text-ib-text/60 italic py-2">
            Tidak ada ulang tahun dalam 7 hari ke depan.
          </p>
        ) : (
          <div className="space-y-2">
            {upcomingBirthdays.map((b) => (
              <div
                key={b.id}
                className={`p-2.5 rounded border text-xs flex items-center justify-between ${
                  b.isToday
                    ? "bg-amber-50 border-amber-300 font-semibold"
                    : "bg-[#FCFAF5] border-ib-border"
                }`}
              >
                <div>
                  <p className="text-ib-dark">{b.nickname || b.full_name}</p>
                  <p className="text-[10px] text-ib-text/60">
                    {formatTanggalLahir(b.birthday_day, b.birthday_month)}
                  </p>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                    b.isToday
                      ? "bg-amber-200 text-amber-900"
                      : "bg-emerald-50 text-ib-action border border-emerald-200"
                  }`}
                >
                  {b.isToday ? "Hari Ini!" : `${b.daysUntil} hari lagi`}
                </span>
              </div>
            ))}
          </div>
        )}

        <Link
          href="/ulang-tahun"
          className="text-xs text-ib-action font-semibold hover:underline block pt-1"
        >
          Lihat Kalender Ulang Tahun &rarr;
        </Link>
      </div>

      {/* Sembunyikan blok login selama sesi aktif */}
      {!isLoggedIn && (
        <div className="bg-[#FAF8F2] border border-ib-border p-4 rounded text-xs space-y-2">
          <p className="font-bold text-ib-dark uppercase tracking-wider text-[11px]">
            Akses Mahasiswa
          </p>
          <p className="text-ib-text/80 leading-relaxed">
            Login dengan NPM untuk mengelola profil mahasiswa.
          </p>
          <Link href="/login" className="btn-primary text-xs py-2 w-full block text-center mt-2">
            Masuk dengan NPM &rarr;
          </Link>
        </div>
      )}
    </aside>
  );
}
