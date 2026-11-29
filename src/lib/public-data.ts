import { createClient } from "@supabase/supabase-js";
import { PublicStudent } from "@/types/database";
import { INITIAL_SCHEDULES } from "../../scripts/courses-and-schedules-data";
import { INITIAL_GALLERY_ITEMS, INITIAL_CLASS_HISTORY } from "../../scripts/gallery-and-history-data";
import { STUDENTS_SEED_DATA } from "../../scripts/students-data";

/**
 * Klien anon murni tanpa cookies() agar halaman publik kompatibel penuh
 * dengan Next.js ISR (revalidate = 3600) dan on-demand revalidatePath.
 */
function createPublicAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return null;
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface PublicScheduleItem {
  id: string;
  course_name: string;
  lecturer_name: string;
  semester: number;
  day: "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat";
  start_time: string;
  end_time: string;
  room: string;
  notes: string | null;
  changed_at: string | null;
}

export interface PublicGalleryItem {
  id: string;
  title: string;
  caption: string;
  image_path: string;
  semester: number;
  category: string;
  taken_on: string;
  is_featured?: boolean;
  uploaded_by?: string | null;
  uploader?: {
    id: string;
    full_name: string;
    nickname: string | null;
  } | null;
  archived?: boolean;
}

export interface PublicClassHistoryItem {
  id: string;
  semester: number;
  class_name: string;
  period: string;
  summary: string;
  highlights?: string[];
}

export async function getPublicSchedulesData(): Promise<{
  schedules: PublicScheduleItem[];
  lastUpdated: string | null;
}> {
  let schedules: PublicScheduleItem[] = [];
  let lastUpdated: string | null = null;

  try {
    const supabase = createPublicAnonClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("schedules")
        .select(`
          id,
          semester,
          day,
          start_time,
          end_time,
          room,
          notes,
          changed_at,
          created_at,
          courses (
            id,
            name,
            lecturer_name
          )
        `)
        .eq("archived", false)
        .order("start_time", { ascending: true });

      if (!error && data && data.length > 0) {
        schedules = data.map((item: any) => ({
          id: item.id,
          semester: item.semester,
          day: item.day,
          start_time: item.start_time,
          end_time: item.end_time,
          room: item.room,
          notes: item.notes,
          changed_at: item.changed_at,
          course_name: item.courses?.name || "Mata Kuliah",
          lecturer_name: item.courses?.lecturer_name || "Dosen Pengampu",
        }));

        const latestTime = data.reduce((latest: string | null, curr: any) => {
          const itemTime = curr.changed_at || curr.created_at;
          if (!itemTime) return latest;
          return !latest || new Date(itemTime) > new Date(latest) ? itemTime : latest;
        }, null);
        if (latestTime) lastUpdated = latestTime;
      }
    }
  } catch {
    // Fallback ke seed hanya bila DB tidak tersambung
  }

  if (schedules.length === 0) {
    schedules = INITIAL_SCHEDULES as PublicScheduleItem[];
  }

  return { schedules, lastUpdated };
}

export async function getPublicStudentsData(): Promise<PublicStudent[]> {
  let students: PublicStudent[] = [];

  try {
    const supabase = createPublicAnonClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("public_students")
        .select(
          "id, full_name, nickname, photo_path, photo_public, bio, social_link, position, birthday_day, birthday_month, birthday_public, instagram_url, linkedin_url, website_url"
        )
        .order("full_name", { ascending: true });

      if (!error && data && data.length > 0) {
        students = data as PublicStudent[];
      }
    }
  } catch {
    // Fallback ke seed hanya bila DB tidak tersambung
  }

  if (students.length === 0) {
    students = STUDENTS_SEED_DATA.map((s) => ({
      id: `student-${s.no}`,
      full_name: s.full_name,
      nickname: s.nickname,
      photo_path: s.photo_path,
      photo_public: true,
      bio: s.bio,
      social_link: null,
      position: s.position,
      birthday_day: s.birthday_day,
      birthday_month: s.birthday_month,
      birthday_public: true,
      instagram_url: null,
      linkedin_url: null,
      website_url: null,
    }));
  }

  // Sanitasi ketat agar tidak pernah ada NIM di payload publik
  return students.map((s: any) => {
    const safe = { ...s };
    delete safe.nim;
    return safe;
  });
}

export async function getPublicGalleryAndHistoryData(): Promise<{
  gallery: PublicGalleryItem[];
  history: PublicClassHistoryItem[];
  featuredPhoto: PublicGalleryItem | null;
}> {
  let gallery: PublicGalleryItem[] = [];
  let history: PublicClassHistoryItem[] = [];
  let dbConnected = false;

  try {
    const supabase = createPublicAnonClient();
    if (supabase) {
      const { data: gData, error: gError } = await supabase
        .from("gallery_items")
        .select(`
          id, title, caption, image_path, semester, category, taken_on, is_featured, archived, uploaded_by,
          uploader:profiles!gallery_items_uploaded_by_fkey(id, full_name, nickname)
        `)
        .eq("archived", false)
        .order("taken_on", { ascending: false })
        .order("created_at", { ascending: false });

      if (!gError && gData) {
        gallery = gData as unknown as PublicGalleryItem[];
        dbConnected = true;
      } else if (gError) {
        // Fallback tanpa join profiles jika RLS membatasi join untuk anon
        const { data: gPlainData, error: gPlainErr } = await supabase
          .from("gallery_items")
          .select("id, title, caption, image_path, semester, category, taken_on, is_featured, archived, uploaded_by")
          .eq("archived", false)
          .order("taken_on", { ascending: false })
          .order("created_at", { ascending: false });

        if (!gPlainErr && gPlainData) {
          gallery = gPlainData as PublicGalleryItem[];
          dbConnected = true;
        }
      }

      const { data: hData, error: hError } = await supabase
        .from("class_history")
        .select("*")
        .order("semester", { ascending: true });

      if (!hError && hData && hData.length > 0) {
        history = hData as PublicClassHistoryItem[];
      }
    }
  } catch {
    // Abaikan jika DB tidak tersambung
  }

  if (!dbConnected && gallery.length === 0) {
    gallery = INITIAL_GALLERY_ITEMS as PublicGalleryItem[];
  }

  if (history.length === 0) {
    history = INITIAL_CLASS_HISTORY as PublicClassHistoryItem[];
  }

  const featuredPhoto =
    gallery.find((g) => g.is_featured === true && g.archived !== true) || null;

  return { gallery, history, featuredPhoto };
}
