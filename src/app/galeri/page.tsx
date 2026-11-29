import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import GaleriClient from "@/components/GaleriClient";
import { getPublicGalleryAndHistoryData } from "@/lib/public-data";

export const revalidate = 3600;

export default async function GaleriPage() {
  const { gallery, history } = await getPublicGalleryAndHistoryData();

  return (
    <>
      <Navbar />
      <GaleriClient initialGallery={gallery} initialHistory={history} />
      <Footer />
    </>
  );
}
