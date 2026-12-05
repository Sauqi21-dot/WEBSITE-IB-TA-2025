import { NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
};

export async function GET() {
  try {
    const supabase = createClientServer();

    const { data: gData, error: gError } = await supabase
      .from("gallery_items")
      .select(
        "id, title, caption, image_path, semester, category, taken_on, is_featured, archived, uploaded_by"
      )
      .eq("archived", false)
      .order("taken_on", { ascending: false })
      .order("created_at", { ascending: false });

    if (gError) {
      return NextResponse.json(
        { error: gError.message || "Gagal memuat data galeri." },
        { status: 500, headers: noStoreHeaders }
      );
    }

    const rawGallery = gData || [];
    const uploaderIds = Array.from(
      new Set(rawGallery.map((item: any) => item.uploaded_by).filter(Boolean))
    ) as string[];

    const uploaderMap = new Map<
      string,
      { id: string; full_name: string; nickname: string | null }
    >();

    if (uploaderIds.length > 0) {
      const { data: uploaders } = await supabase
        .from("public_students")
        .select("id, full_name, nickname")
        .in("id", uploaderIds);

      if (uploaders) {
        for (const u of uploaders as any[]) {
          uploaderMap.set(u.id, {
            id: u.id,
            full_name: u.full_name,
            nickname: u.nickname ?? null,
          });
        }
      }
    }

    const gallery = rawGallery.map((item: any) => ({
      ...item,
      uploader: item.uploaded_by ? uploaderMap.get(item.uploaded_by) ?? null : null,
    }));

    const { data: hData, error: hError } = await supabase
      .from("class_history")
      .select("*")
      .order("semester", { ascending: true });

    if (hError) {
      return NextResponse.json(
        { error: hError.message || "Gagal memuat riwayat kelas." },
        { status: 500, headers: noStoreHeaders }
      );
    }

    const history = hData || [];
    const featuredPhoto =
      gallery.find((g: any) => g.is_featured === true && g.archived !== true) ||
      null;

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
