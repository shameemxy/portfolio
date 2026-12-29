import Terminal from "@/components/terminal";
import Contact from "@/components/contact";

export const metadata = { title: "Lab: terminal-contact", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main>
      <Terminal />
      <Contact />
    </main>
  );
}
