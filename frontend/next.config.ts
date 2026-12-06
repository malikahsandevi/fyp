import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // Tree-shake the big icon/animation libraries per-icon/per-module so
  // page chunks stay small and navigation stays snappy.
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
};
export default nextConfig;
