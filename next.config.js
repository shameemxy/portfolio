/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  // PulseSafe was renamed to PulseTrack; keep old shared links working.
  async redirects() {
    return [
      { source: '/work/pulsesafe', destination: '/work/pulsetrack', permanent: true },
      { source: '/projects/pulsesafe/:path*', destination: '/projects/pulsetrack/:path*', permanent: true },
    ];
  },
};

module.exports = nextConfig;
