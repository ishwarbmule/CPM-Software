import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Vercel-ready: no output:"standalone" (Vercel ignores/builds it differently). */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // The Next.js dev-tools overlay ships its own react-dom copy whose body-level
  // delegation interferes with dispatched events in this sandboxed browser.
  // It is dev-only UI; disabling it changes nothing in production builds.
  devIndicators: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
};

export default nextConfig;
