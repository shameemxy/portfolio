import type { Metadata } from 'next';
import { DM_Sans } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { GlobalBeams } from '@/components/GlobalBeams';
import { ThemeProvider } from '@/components/ThemeContext';
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '@/lib/seo';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

// Site-wide defaults. Canonical URLs are set per page, never here.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  icons: {
    icon: '/brand/favicon.svg',
    apple: '/brand/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${dmSans.variable}`}>
      <body className="bg-[#0A0A0A] text-[#F3F3F0] font-sans antialiased min-h-screen flex flex-col justify-between relative overflow-x-hidden">
        <ThemeProvider>
          {/* Global Ambient React Bits Three.js Beams Background */}
          <GlobalBeams />

          {/* Global Floating Wider Header */}
          <Navbar />

          {/* Main Application Flow (Relative layer over Beams) */}
          <main className="flex-grow relative z-10">{children}</main>

          {/* Global Footer (Caps Beams background) */}
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
