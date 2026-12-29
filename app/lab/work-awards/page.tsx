import Work from "@/components/work";
import Achievements from "@/components/achievements";
import Footer from "@/components/footer";

export const metadata = { title: "Lab: work-awards", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main>
      <Work />
      <Achievements />
      <Footer />
    </main>
  );
}
