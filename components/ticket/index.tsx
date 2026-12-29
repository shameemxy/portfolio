import { Section } from "@/components/ui/Section";
import TicketDesk from "./TicketDesk";
import styles from "./ticket.module.css";

export default function VisitorTicket() {
  return (
    <Section id="ticket" aria-labelledby="ticket-title" className={styles.section}>
      <h2 id="ticket-title" className="sr-only">
        Your visitor ticket
      </h2>
      <TicketDesk />
    </Section>
  );
}
