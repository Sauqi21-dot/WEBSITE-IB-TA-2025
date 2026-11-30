import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";
import * as readline from "readline";
import { STUDENTS_SEED_DATA } from "./students-data";

// Helper sederhana untuk membaca .env.local jika belum dimuat
function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf-8").split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

function promptLine(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

loadEnv();

const isApplyMode = process.argv.includes("--apply");
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const defaultPassword = process.env.DEFAULT_STUDENT_PASSWORD;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error("❌ ERROR: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local");
  process.exit(1);
}

if (isApplyMode && (!defaultPassword || defaultPassword.length < 8)) {
  console.error("❌ ERROR: DEFAULT_STUDENT_PASSWORD wajib diisi di .env.local (minimal 8 karakter)");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function fetchAllExistingAuthEmails(): Promise<Set<string>> {
  const emails = new Set<string>();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    for (const u of data.users) {
      if (u.email) emails.add(u.email.toLowerCase());
    }
    if (data.users.length < perPage) break;
    page++;
  }

  return emails;
}

async function seed() {
  console.log("==================================================================");
  console.log(
    isApplyMode
      ? "🚀 SEED 24 AKUN MAHASISWA KELAS IB 2025 (MODE: --apply)"
      : "🔍 SEED 24 AKUN MAHASISWA KELAS IB 2025 (MODE: DRY-RUN)"
  );
  console.log(`Target Supabase URL: ${supabaseUrl}`);
  console.log("Kebijakan: HANYA membuat akun baru (insert); akun lama dilewati.");
  console.log("==================================================================\n");

  if (isApplyMode) {
    const typedUrl = await promptLine(
      `Ketik ulang URL Supabase target (${supabaseUrl}) untuk konfirmasi: `
    );
    if (typedUrl !== supabaseUrl) {
      console.error("❌ Konfirmasi URL tidak cocok. Operasi dibatalkan tanpa mengubah data.");
      process.exit(1);
    }
    console.log("");
  }

  const existingAuthEmails = await fetchAllExistingAuthEmails();
  const { data: existingProfiles, error: profilesErr } = await supabase
    .from("profiles")
    .select("nim");
  if (profilesErr) throw profilesErr;

  const existingNims = new Set<string>(
    (existingProfiles || []).map((p: { nim: string }) => p.nim)
  );

  let createdCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  for (const student of STUDENTS_SEED_DATA) {
    const internalEmail = `${student.nim}@3ib.internal`.toLowerCase();
    const hasAuth = existingAuthEmails.has(internalEmail);
    const hasProfile = existingNims.has(student.nim);

    if (hasAuth || hasProfile) {
      skippedCount++;
      console.log(
        `[SKIP] Akun sudah ada (tidak ditimpa): ${student.nim} - ${student.full_name} [auth=${hasAuth}, profile=${hasProfile}]`
      );
      continue;
    }

    if (!isApplyMode) {
      createdCount++;
      console.log(
        `[DRY-RUN] Akan dibuat: ${student.nim} - ${student.full_name} (${student.role})`
      );
      continue;
    }

    try {
      const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
        email: internalEmail,
        password: defaultPassword!,
        email_confirm: true,
        user_metadata: {
          full_name: student.full_name,
          nim: student.nim,
          role: student.role,
        },
      });

      if (createError) throw createError;
      if (!newUser.user) {
        throw new Error(`Gagal mendapatkan id user auth untuk ${student.nim}`);
      }

      const { error: profileError } = await supabase.from("profiles").insert({
        id: newUser.user.id,
        nim: student.nim,
        full_name: student.full_name,
        nickname: student.nickname,
        photo_path: student.photo_path,
        photo_public: true,
        bio: student.bio,
        position: student.position,
        birthday_day: student.birthday_day,
        birthday_month: student.birthday_month,
        birthday_public: true,
        must_change_password: true,
        is_active: false, // NONAKTIF sampai aktivasi sesuai AC-05
        role: student.role,
      });

      if (profileError) throw profileError;

      createdCount++;
      const roleBadge =
        student.role === "super_admin"
          ? "🌟 SUPER ADMIN"
          : student.role === "admin"
          ? `🛡️ ADMIN (${student.position || "Pengurus"})`
          : "👤 Mahasiswa";

      console.log(`[+] Akun baru dibuat: ${student.nim} - ${student.full_name} (${roleBadge})`);
    } catch (err: any) {
      errorCount++;
      console.error(`❌ Gagal memproses ${student.nim} (${student.full_name}):`, err?.message || err);
    }
  }

  console.log("\n==================================================================");
  console.log(isApplyMode ? "✅ SEED SELESAI:" : "✅ DRY-RUN SELESAI (tidak ada perubahan database):");
  console.log(`- ${isApplyMode ? "Berhasil dibuat" : "Akan dibuat"}: ${createdCount}`);
  console.log(`- Dilewati (sudah ada): ${skippedCount}`);
  console.log(`- Gagal: ${errorCount}`);
  console.log(`- Total target mahasiswa: ${STUDENTS_SEED_DATA.length}`);
  if (!isApplyMode) {
    console.log("Jalankan dengan flag --apply jika benar-benar ingin membuat akun baru.");
  }
  console.log("==================================================================");
}

seed().catch((err) => {
  console.error("Fatal error saat seed:", err);
  process.exit(1);
});
