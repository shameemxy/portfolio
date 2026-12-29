import { GeistSans } from "geist/font/sans";
import { JetBrains_Mono } from "next/font/google";

/** Used only inside the CRT terminal screen, through var(--font-terminal). */
const terminalFont = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
  preload: false,
});

export const fontVariables = `${GeistSans.variable} ${terminalFont.variable}`;
