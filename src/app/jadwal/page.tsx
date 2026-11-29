import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JadwalClient from "@/components/JadwalClient";
import { getTodayWibInfo } from "@/lib/date-utils";
import { getPublicSchedulesData } from "@/lib/public-data";

export const revalidate = 3600;

export default async function JadwalPage() {
  const { schedules, lastUpdated } = await getPublicSchedulesData();
  const initialDayName = getTodayWibInfo().dayName;

  return (
    <>
      <Navbar />
      <JadwalClient
        initialSchedules={schedules}
        initialLastUpdated={lastUpdated}
        initialDayName={initialDayName}
      />
      <Footer />
    </>
  );
}
