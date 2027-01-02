import { Mark } from "@/components/brand/Mark";
import { site } from "@/lib/site";
import "./footer.css";

const links = [
  { label: "GitHub", href: site.github },
  { label: "LinkedIn", href: site.linkedin },
  { label: "Resume", href: site.resume },
];

export default function Footer() {
  return (
    <footer className="foot">
      <Mark size={32} />
      <a className="foot-email" href={`mailto:${site.email}`}>
        {site.email}
      </a>
      <ul>
        {links.map((link) => (
          <li key={link.label}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
      </ul>
      <p>Built by Shameem Muhammed in Mangaluru.</p>
      <p>A cookie remembers your ticket. Your IP address is only kept as a salted hash. Messages you send are emailed to me through EmailJS and saved in my database.</p>
    </footer>
  );
}
