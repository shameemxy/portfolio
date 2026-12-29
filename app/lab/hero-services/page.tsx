import Nav from "@/components/nav";
import Hero from "@/components/hero";
import Services from "@/components/services";
import Footer from "@/components/footer";

export const metadata = { title: "Lab: hero-services", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Services />
        {/* Stand-ins for the project tints, to check the bar over them. */}
        <div style={{ background: "#fbefc4", height: 600 }} />
        <div style={{ background: "#e8e4fa", height: 600 }} />
      </main>
      <Footer />
    </>
  );
}
