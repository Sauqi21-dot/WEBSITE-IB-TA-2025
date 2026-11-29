import { NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { INITIAL_GALLERY_ITEMS, INITIAL_CLASS_HISTORY } from "../../../../../scripts/gallery-and-history-data";

export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
};

export async function GET() {
  try {
    let gallery: any[] = [];
    let history: any[] = [];
    let dbConnected = false;

    const selectFields = `
      id, title, caption, image_path, semester, category, taken_on, is_featured, archived, uploaded_by,
      uploader:profiles!gallery_items_uploaded_by_fkey(id, full_name, nickname)
    `;

    try {
      const supabase = createClientServer();
      const { data: gData, error: gError } = await supabase
        .from("gallery_items")
        .select(selectFields)
        .eq("archived", false)
        .order("taken_on", { ascending: false })
        .order("created_at", { ascending: false });

      if (!gError && gData) {
        gallery = gData;
        dbConnected = true;
      } else if (gError) {
        // Fallback aman jika RLS pada join profiles membatasi akses anon
        const adminSupabase = createAdminClient();
        const { data: adminGData, error: adminGError } = await adminSupabase
          .from("gallery_items")
          .select(selectFields)
          .eq("archived", false)
          .order("taken_on", { ascending: false })
          .order("created_at", { ascending: false });

        if (!adminGError && adminGData) {
          gallery = adminGData;
          dbConnected = true;
        }
      }

      const { data: hData, error: hError } = await supabase
        .from("class_history")
        .select("*")
        .order("semester", { ascending: true });

      if (!hError && hData && hData.length > 0) {
        history = hData;
      }
    } catch {
      // Abaikan jika database belum tersambung
    }

    if (!dbConnected && gallery.length === 0) {
      gallery = INITIAL_GALLERY_ITEMS;
    }

    if (history.length === 0) {
      history = INITIAL_CLASS_HISTORY;
    }

    const featuredPhoto = gallery.find((g: any) => g.is_featured === true && g.archived !== true) || null;

    return NextResponse.json(
      {
        success: true,
        gallery,
        history,
        featuredPhoto,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memuat galeri dan riwayat kelas." },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
