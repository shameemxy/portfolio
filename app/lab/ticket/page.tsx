import Resources from "@/components/resources";
import VisitorTicket from "@/components/ticket";

export const metadata = { title: "Lab: ticket", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main>
      <Resources />
      <VisitorTicket />
    </main>
  );
}
