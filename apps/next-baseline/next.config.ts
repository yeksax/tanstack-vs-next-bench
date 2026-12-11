import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  compress: false, // same as TanStack Start (no compression in app server)
  poweredByHeader: false,
};

export default nextConfig;
