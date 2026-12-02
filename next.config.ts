import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    qualities: [75, 95],
    // Allow local shop images as well as external image links added from the admin console.
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  async redirects() {
    // Every old address for this page goes straight to /about (no redirect chains).
    return [
      {
        source: "/how-it-works",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/farm-structure",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/the-process",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/process",
        destination: "/about",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
