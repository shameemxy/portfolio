import Link from "next/link";
import { Mark } from "@/components/brand/Mark";
import { site } from "@/lib/site";

export default function Nav() {
  return (
    <header className="px-5 py-4">
      <nav aria-label="Main">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2">
          <Mark size={24} />
          {site.name}
        </Link>
      </nav>
    </header>
  );
}
