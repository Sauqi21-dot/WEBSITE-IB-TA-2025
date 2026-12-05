import { NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PublicStudent } from "@/types/database";

export async function GET() {
  try {
    let students: PublicStudent[] = [];

    // 1. Coba ambil dari Supabase VIEW public_students
    try {
      const supabase = createClientServer();
      const { data, error } = await supabase
        .from("public_students")
        .select(
          "id, full_name, nickname, photo_path, photo_public, bio, social_link, position, birthday_day, birthday_month, birthday_public, instagram_url, linkedin_url, website_url"
        )
        .order("full_name", { ascending: true });

      if (!error && data && data.length > 0) {
        students = data;
      }
    } catch {
      // Abaikan jika database belum tersambung
    }

    // 2. Jika anon terblokir RLS view, gunakan admin client untuk membaca view publik aman (tanpa NIM)
    if (students.length === 0) {
      try {
        const adminSupabase = createAdminClient();
        const { data, error } = await adminSupabase
          .from("public_students")
          .select(
            "id, full_name, nickname, photo_path, photo_public, bio, social_link, position, birthday_day, birthday_month, birthday_public, instagram_url, linkedin_url, website_url"
          )
          .order("full_name", { ascending: true });

        if (!error && data && data.length > 0) {
          students = data;
        }
      } catch {
        // Abaikan jika service role key belum diset
      }
    }

    // Pastikan tidak ada satupun field nim dalam respons
    const sanitizedStudents = students.map((s: any) => {
      const safeData = { ...s };
      delete safeData.nim;
      return safeData;
    });

    return NextResponse.json({
      success: true,
      count: sanitizedStudents.length,
      data: sanitizedStudents,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memuat data mahasiswa." },
      { status: 500 }
    );
  }
}
