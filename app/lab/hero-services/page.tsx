import Nav from "@/components/nav";
import Hero from "@/components/hero";
import Services from "@/components/services";

export const metadata = { title: "Lab: hero-services", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main>
      <Nav />
      <Hero />
      <Services />
    </main>
  );
}
