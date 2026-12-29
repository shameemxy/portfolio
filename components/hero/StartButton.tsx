"use client";

import { Button } from "@/components/ui/Button";
import { openIntake } from "@/lib/intake";

export default function StartButton() {
  return (
    <Button
      href="#contact"
      variant="white"
      arrow
      onClick={(event) => {
        if (!document.getElementById("contact")) return;
        event.preventDefault();
        openIntake();
      }}
    >
      Start a build
    </Button>
  );
}
