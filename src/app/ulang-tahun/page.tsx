import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import UlangTahunClient from "@/components/UlangTahunClient";
import { getPublicStudentsData } from "@/lib/public-data";

export const revalidate = 3600;

export default async function UlangTahunPage() {
  const students = await getPublicStudentsData();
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
      <UlangTahunClient birthdaySources={birthdaySources} />
      <Footer />
    </>
  );
}
