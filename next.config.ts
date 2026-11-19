import type { NextConfig } from "next";

const config: NextConfig = {
  typescript: {tsconfigPath: process.env.NAUTICSECURE_TSCONFIG ?? "tsconfig.json"},
  ...(process.env.NAUTICSECURE_NEXT_DIST ? {
    distDir: process.env.NAUTICSECURE_NEXT_DIST,
    experimental: { turbopackFileSystemCacheForDev: false },
  } : {}),
  agentRules: false,
  devIndicators: false,
  turbopack: {},
  webpack(config) {
    if (process.env.NAUTICSECURE_NEXT_DIST === ".next-task11") config.cache = false;
    return config;
  },
  async redirects() {
    return [{
      source: "/admin/listings/:listing/review",
      destination: "/nl/dashboard/admin/yachts?listing=:listing",
      permanent: false,
    }, {
      source: "/documents",
      destination: "/nl/dashboard/documents",
      permanent: false,
    }, {
      source: "/calendar",
      destination: "/nl/dashboard/admin/schedule",
      permanent: false,
    }];
  },
  async headers() {
    const privatePage = [
      { key: "Cache-Control", value: "private, no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
    ];
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Content-Security-Policy", value: "default-src 'none'; connect-src 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      { source: "/admin/:path*", headers: privatePage },
      { source: "/payments/:path*", headers: privatePage },
      { source: "/:locale(en|nl)/dashboard/:path*", headers: privatePage },
      { source: "/:locale(en|nl)/auth/:path*", headers: privatePage },
    ];
  },
  async rewrites() {
    const backend = process.env.NAUTICSECURE_API_ORIGIN ??
      (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
    if (!backend) return [];
    return [{ source: "/api/v1/:path*", destination: new URL("/api/v1/:path*", backend).href }];
  },
};

export default config;
