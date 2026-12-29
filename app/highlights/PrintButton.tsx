"use client";

import { Button } from "@/components/ui/Button";

export default function PrintButton({ className }: { className?: string }) {
  return (
    <Button className={className} onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}
