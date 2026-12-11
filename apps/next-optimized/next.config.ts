import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  compress: false, // compression belongs to the proxy/CDN, same as TanStack
  poweredByHeader: false,
  cacheComponents: true, // Cache Components + Partial Prerendering
  partialPrefetching: true,
};

export default nextConfig;
