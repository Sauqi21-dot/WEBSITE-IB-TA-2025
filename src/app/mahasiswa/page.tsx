import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MahasiswaClient from "@/components/MahasiswaClient";
import { getPublicStudentsData } from "@/lib/public-data";

export const revalidate = 3600;

export default async function MahasiswaPage() {
  const students = await getPublicStudentsData();

  return (
    <>
      <Navbar />
      <MahasiswaClient initialStudents={students} />
      <Footer />
    </>
  );
}
