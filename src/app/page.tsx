import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HomeSidebarClient from "@/components/HomeSidebarClient";
import { getTodayWibInfo } from "@/lib/date-utils";
import {
  getPublicGalleryAndHistoryData,
  getPublicSchedulesData,
  getPublicStudentsData,
} from "@/lib/public-data";

export const revalidate = 3600;

export default async function HomePage() {
  const [{ schedules }, { featuredPhoto }, students] = await Promise.all([
    getPublicSchedulesData(),
    getPublicGalleryAndHistoryData(),
    getPublicStudentsData(),
  ]);

  const initialDayName = getTodayWibInfo().dayName;
  const birthdaySources = students.map((s) => ({
    id: s.id,
    full_name: s.full_name,
    nickname: s.nickname,
    photo_path: s.photo_path,
    photo_public: s.photo_public,
    birthday_day: s.birthday_day,
    birthday_month: s.birthday_month,
    birthday_public: s.birthday_public,
  }));

  return (
    <>
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 space-y-10">
        {/* Editorial Masthead / Header Section */}
        <section className="border-b border-ib-border pb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="font-serif text-4xl md:text-6xl font-bold text-ib-dark tracking-tight mt-1">
                IB 2025
              </h1>
              <p className="font-serif italic text-lg md:text-xl text-ib-text/80 mt-1">
                &ldquo;IB JOSJIS&rdquo; &mdash; Wadah kebersamaan dan arsip perjalanan 24 mahasiswa dari semester 1 hingga kelulusan.
              </p>
            </div>
            <div className="text-xs md:text-right text-ib-text/70 border-t md:border-t-0 md:border-l border-ib-border pt-3 md:pt-0 md:pl-6 flex-shrink-0">
              <p className="font-semibold text-ib-dark">D3 Manajemen Informatika</p>
              <p>Politeknik Negeri Sriwijaya</p>
              <p className="mt-1 text-ib-accent font-semibold">Semester 3 &middot; Tahun Akademik 2026/2027</p>
            </div>
          </div>
        </section>

        {/* Highlight Berita & Pengurus Kelas */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Kolom Utama (8 cols) */}
          <div className="md:col-span-8 space-y-6">
            {/* Foto Pilihan Kelas (Hanya tampil jika ada is_featured di database, tanpa placeholder) */}
            <div className="bg-white border border-ib-border rounded overflow-hidden shadow-sm">
              {featuredPhoto && (
                <div className="aspect-[21/9] bg-ib-dark/10 relative overflow-hidden flex items-center justify-center border-b border-ib-border">
                  <img
                    src={featuredPhoto.image_path}
                    alt={featuredPhoto.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-3 left-3 bg-black/70 text-white text-xs px-3 py-1 rounded backdrop-blur-sm">
                    {featuredPhoto.title}
                  </div>
                </div>
              )}
              <div className="p-6">
                <h2 className="font-serif text-2xl font-bold text-ib-dark leading-snug">
                  Kenapa website ini ada
                </h2>
                <p className="text-sm text-ib-text/85 mt-3 leading-relaxed">
                  Jadwal sering tenggelam di grup chat, foto kenangan tersebar di galeri masing-masing. Jadi kami kumpulkan di sini. Jadwal, mahasiswa, galeri, dan ulang tahun bisa dilihat siapa saja. Login dipakai untuk profil.
                </p>
                <div className="mt-5 pt-4 border-t border-ib-border flex flex-wrap items-center gap-3 text-xs">
                  <Link href="/jadwal" className="btn-secondary py-1.5 px-3">
                    Buka Jadwal Kuliah &rarr;
                  </Link>
                  <Link href="/mahasiswa" className="btn-secondary py-1.5 px-3">
                    Lihat 24 Rekan Kelas &rarr;
                  </Link>
                  <Link href="/galeri" className="btn-secondary py-1.5 px-3">
                    Buka Galeri Foto &rarr;
                  </Link>
                </div>
              </div>
            </div>

            {/* Struktur Organisasi Inti */}
            <div className="bg-[#FCFAF5] border border-ib-border p-6 rounded">
              <div className="border-b border-ib-border pb-2 mb-4">
                <span className="text-xs uppercase tracking-wider font-semibold text-ib-dark">
                  Profil Kelas &amp; Struktur Organisasi
                </span>
                <h3 className="font-serif text-xl font-bold text-ib-dark mt-0.5">
                  Pengurus Kelas 3IB
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-ib-border rounded space-y-1">
                  <span className="text-[11px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                    Ketua Kelas (Admin)
                  </span>
                  <p className="font-semibold text-ib-dark text-sm mt-1">M. Zidal Muttaqin</p>
                  <p className="text-xs text-ib-text/75 leading-relaxed">
                    Koordinator kelas dan mengaktifkan akun.
                  </p>
                </div>

                <div className="p-4 bg-white border border-ib-border rounded space-y-1">
                  <span className="text-[11px] uppercase font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
                    Wakil Ketua (Super Admin)
                  </span>
                  <p className="font-semibold text-ib-dark text-sm mt-1">Ahmad Sauqi Efriansyah</p>
                  <p className="text-xs text-ib-text/75 leading-relaxed">
                    Mengurus jadwal dan konten website.
                  </p>
                </div>

                <div className="p-4 bg-white border border-ib-border rounded space-y-1">
                  <span className="text-[11px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                    Sekretaris (Admin)
                  </span>
                  <p className="font-semibold text-ib-dark text-sm mt-1">Putri Alika Sari</p>
                  <p className="text-xs text-ib-text/75 leading-relaxed">
                    Mengurus galeri foto dan riwayat kelas.
                  </p>
                </div>

                <div className="p-4 bg-white border border-ib-border rounded space-y-1">
                  <span className="text-[11px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                    Bendahara (Admin)
                  </span>
                  <p className="font-semibold text-ib-dark text-sm mt-1">Salsabila Julia Mecca</p>
                  <p className="text-xs text-ib-text/75 leading-relaxed">
                    Pengurus administrasi dan keuangan kelas.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Samping / Sidebar Editorial (4 cols) */}
          <HomeSidebarClient
            schedules={schedules}
            birthdaySources={birthdaySources}
            initialDayName={initialDayName}
          />
        </section>
      </main>
      <Footer />
    </>
  );
}
