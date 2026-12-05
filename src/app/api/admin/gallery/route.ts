import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClientServer } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_GALLERY_CATEGORY } from "@/lib/gallery-categories";

export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/webp", "image/jpeg", "image/png"];

export async function GET() {
  try {
    const supabase = createClientServer();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Belum login." }, { status: 401, headers: noStoreHeaders });
    }

    const { data: caller } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "super_admin")) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403, headers: noStoreHeaders });
    }

    // Ambil semua item galeri
    const { data: items, error } = await supabase
      .from("gallery_items")
      .select(`
        id, title, caption, image_path, semester, category, taken_on,
        is_featured, archived, created_at, uploaded_by,
        uploader:profiles!gallery_items_uploaded_by_fkey(full_name, nickname)
      `)
      .order("taken_on", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers: noStoreHeaders });
    }

    return NextResponse.json({ items: items || [] }, { headers: noStoreHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: noStoreHeaders });
  }
}

// POST: Upload Foto Baru atau Update Foto Eksisting (Ganti Gambar / Edit)
export async function POST(request: Request) {
  try {
    const supabase = createClientServer();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Belum login." }, { status: 401 });
    }

    const { data: caller } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "super_admin")) {
      return NextResponse.json({ error: "Akses ditolak: Hanya Admin yang dapat mengelola foto galeri." }, { status: 403 });
    }

    const formData = await request.formData();
    const existingId = formData.get("id") as string | null; // Jika ada, ini adalah mode EDIT
    const file = formData.get("file") as File | null;
    const title = formData.get("title") as string;
    const caption = (formData.get("caption") as string) || "";
    const semesterStr = formData.get("semester") as string;
    const category = (formData.get("category") as string) || DEFAULT_GALLERY_CATEGORY;
    const takenOn = (formData.get("taken_on") as string) || new Date().toISOString().split("T")[0];
    const isFeatured = formData.get("is_featured") === "true";

    const semester = parseInt(semesterStr, 10) || 3;
    const adminSupabase = createAdminClient();

    // 1. Jika ada file foto baru yang diunggah
    let publicUrl: string | null = null;
    if (file && file.size > 0) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: "Format berkas tidak didukung. Harap gunakan format WebP, JPG, atau PNG." },
          { status: 400 }
        );
      }

      if (file.size > MAX_BYTES) {
        return NextResponse.json({ error: "Ukuran berkas melebihi batas 5 MB." }, { status: 400 });
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      try {
        await adminSupabase.storage.createBucket("gallery", {
          public: true,
          fileSizeLimit: MAX_BYTES,
          allowedMimeTypes: ALLOWED_TYPES,
        });
      } catch {
        // Bucket sudah ada
      }

      const fileExt = file.type === "image/webp" ? "webp" : file.type.split("/")[1] || "webp";
      const filePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

      const { error: uploadError } = await adminSupabase.storage
        .from("gallery")
        .upload(filePath, buffer, {
          contentType: file.type,
          upsert: true,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: `Gagal upload gambar ke storage: ${uploadError.message}` },
          { status: 500 }
        );
      }

      const urlData = adminSupabase.storage.from("gallery").getPublicUrl(filePath);
      publicUrl = urlData.data.publicUrl;
    }

    // 2. Mode EDIT item yang sudah ada
    if (existingId) {
      const updatePayload: Record<string, any> = {};
      if (title) updatePayload.title = title.trim();
      if (caption !== undefined) updatePayload.caption = caption.trim() || null;
      if (semester) updatePayload.semester = semester;
      if (category) updatePayload.category = category.trim();
      if (takenOn) updatePayload.taken_on = takenOn;
      if (publicUrl) updatePayload.image_path = publicUrl;

      const { data: updated, error: updateError } = await adminSupabase
        .from("gallery_items")
        .update(updatePayload)
        .eq("id", existingId)
        .select()
        .single();

      if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 500 });
      }

      // Log aktivitas
      await adminSupabase.from("activity_logs").insert({
        user_id: user.id,
        action: "UPDATE_GALLERY_ITEM",
        target_table: "gallery_items",
        target_id: existingId,
        details: {
          title: updated.title,
          image_changed: Boolean(publicUrl),
          by: caller.full_name,
        },
      });

      // On-demand revalidation galeri dan beranda
      revalidatePath("/galeri");
      revalidatePath("/");

      return NextResponse.json({
        success: true,
        message: publicUrl
          ? "Gambar foto dan informasi galeri berhasil diperbarui."
          : "Informasi foto galeri berhasil diperbarui.",
        item: updated,
      });
    }

    // 3. Mode INSERT foto baru
    if (!publicUrl) {
      return NextResponse.json({ error: "Berkas foto wajib diunggah untuk foto baru." }, { status: 400 });
    }

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Judul foto wajib diisi." }, { status: 400 });
    }

    // Jika dijadikan Foto Pilihan Beranda, lepas foto pilihan lama terlebih dahulu
    if (isFeatured) {
      const { error: resetErr } = await adminSupabase
        .from("gallery_items")
        .update({ is_featured: false })
        .eq("is_featured", true);
      if (resetErr) {
        return NextResponse.json({ error: `Gagal melepas foto pilihan lama: ${resetErr.message}` }, { status: 500 });
      }
    }

    const { data: inserted, error: insertError } = await adminSupabase
      .from("gallery_items")
      .insert({
        title: title.trim(),
        caption: caption.trim() || null,
        image_path: publicUrl,
        semester,
        category: category.trim(),
        taken_on: takenOn,
        uploaded_by: user.id,
        is_featured: isFeatured,
        archived: false,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    // Log aktivitas
    await adminSupabase.from("activity_logs").insert({
      user_id: user.id,
      action: "UPLOAD_GALLERY_ITEM",
      target_table: "gallery_items",
      target_id: inserted.id,
      details: {
        title: title.trim(),
        semester,
        by: caller.full_name,
      },
    });

    // On-demand revalidation galeri dan beranda
    revalidatePath("/galeri");
    revalidatePath("/");

    return NextResponse.json({
      success: true,
      message: "Foto galeri berhasil diunggah (Format WebP tanpa EXIF).",
      item: inserted,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT: Archive / toggle status
export async function PUT(request: Request) {
  try {
    const supabase = createClientServer();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Belum login." }, { status: 401 });
    }

    const { data: caller } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "super_admin")) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const body = await request.json();
    const { id, archived, title, caption, is_featured } = body;

    if (!id) {
      return NextResponse.json({ error: "ID galeri wajib diisi." }, { status: 400 });
    }

    const updatePayload: Record<string, any> = {};
    if (typeof archived === "boolean") {
      updatePayload.archived = archived;
      if (archived) {
        updatePayload.is_featured = false;
      }
    }
    if (typeof is_featured === "boolean") updatePayload.is_featured = is_featured;
    if (title !== undefined) updatePayload.title = title.trim();
    if (caption !== undefined) updatePayload.caption = caption.trim() || null;

    const adminSupabase = createAdminClient();

    // Satu foto pilihan aktif: lepas foto lama secara otomatis jika mengaktifkan yang baru
    if (is_featured === true) {
      const { error: resetErr } = await adminSupabase
        .from("gallery_items")
        .update({ is_featured: false })
        .eq("is_featured", true)
        .neq("id", id);

      if (resetErr) {
        return NextResponse.json(
          { error: `Gagal melepas foto pilihan beranda sebelumnya: ${resetErr.message}` },
          { status: 500, headers: noStoreHeaders }
        );
      }
    }

    const { data: updated, error } = await adminSupabase
      .from("gallery_items")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers: noStoreHeaders });
    }

    // On-demand revalidation galeri dan beranda
    revalidatePath("/galeri");
    revalidatePath("/");

    return NextResponse.json(
      {
        success: true,
        message: "Status galeri berhasil diperbarui.",
        item: updated,
      },
      { headers: noStoreHeaders }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: noStoreHeaders });
  }
}

function extractGalleryStoragePath(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  const marker = "/storage/v1/object/public/gallery/";
  const idx = imagePath.indexOf(marker);
  if (idx === -1) return null;
  const raw = imagePath.slice(idx + marker.length).split("?")[0];
  return raw ? decodeURIComponent(raw) : null;
}

// DELETE: Hapus foto permanen beserta berkas Storage (khusus Admin / Super Admin)
export async function DELETE(request: Request) {
  try {
    const supabase = createClientServer();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Belum login." }, { status: 401, headers: noStoreHeaders });
    }

    const { data: caller } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (!caller || (caller.role !== "admin" && caller.role !== "super_admin")) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403, headers: noStoreHeaders });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID galeri wajib diisi." }, { status: 400, headers: noStoreHeaders });
    }

    const adminSupabase = createAdminClient();
    const { data: item, error: findErr } = await adminSupabase
      .from("gallery_items")
      .select("id, title, image_path")
      .eq("id", id)
      .single();

    if (findErr || !item) {
      return NextResponse.json(
        { error: findErr?.message || "Foto galeri tidak ditemukan." },
        { status: 404, headers: noStoreHeaders }
      );
    }

    const storagePath = extractGalleryStoragePath(item.image_path);
    if (storagePath) {
      const { error: removeStorageErr } = await adminSupabase.storage
        .from("gallery")
        .remove([storagePath]);

      if (removeStorageErr) {
        return NextResponse.json(
          {
            error: `Gagal menghapus berkas Storage (${storagePath}): ${removeStorageErr.message}. Penyebab: kebijakan RLS Storage atau service role tidak mengizinkan penghapusan objek tersebut; baris database tidak dihapus agar tidak terjadi data yatim.`,
          },
          { status: 500, headers: noStoreHeaders }
        );
      }
    }

    const { error: deleteDbErr } = await adminSupabase
      .from("gallery_items")
      .delete()
      .eq("id", id);

    if (deleteDbErr) {
      return NextResponse.json(
        { error: `Gagal menghapus baris galeri dari database: ${deleteDbErr.message}` },
        { status: 500, headers: noStoreHeaders }
      );
    }

    await adminSupabase.from("activity_logs").insert({
      user_id: user.id,
      action: "DELETE_GALLERY_ITEM",
      target_table: "gallery_items",
      target_id: id,
      details: {
        title: item.title,
        storage_path: storagePath,
        by: caller.full_name,
      },
    });

    revalidatePath("/galeri");
    revalidatePath("/");

    return NextResponse.json(
      {
        success: true,
        message: "Foto dan berkas penyimpanan berhasil dihapus permanen.",
      },
      { headers: noStoreHeaders }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: noStoreHeaders });
  }
}
