import Achievements from "@/components/achievements";
import Contact from "@/components/contact";
import Footer from "@/components/footer";
import Hero from "@/components/hero";
import Nav from "@/components/nav";
import Resources from "@/components/resources";
import Services from "@/components/services";
import Terminal from "@/components/terminal";
import VisitorTicket from "@/components/ticket";
import Work from "@/components/work";

export default function Page() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Services />
        <Work />
        <Achievements />
        <Resources />
        <VisitorTicket />
        <Terminal />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
