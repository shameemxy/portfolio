import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false, agentFeedback: false },
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: __dirname },
  images: {
    formats: ["image/webp"],
    qualities: [75, 88],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 2000],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Links into the previous version of the site.
  async redirects() {
    return [
      { source: "/achievements", destination: "/#awards", permanent: true },
      { source: "/work", destination: "/#work", permanent: true },
      { source: "/work/pulsesafe", destination: "/work/pulsetrack", permanent: true },
      { source: "/resume/Shameem_Muhammed_Resume.pdf", destination: "/Shameem_Muhammed_Resume.pdf", permanent: true },
    ];
  },
  async rewrites() {
    // Locally the Python function runs on its own port; on Vercel it is served from /api directly.
    return process.env.VERCEL
      ? []
      : [{ source: "/api/pixel_art", destination: "http://127.0.0.1:5317/api/pixel_art" }];
  },
};

export default nextConfig;
