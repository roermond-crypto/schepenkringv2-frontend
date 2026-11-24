import type { NextConfig } from "next";

const config: NextConfig = {
  typescript: {tsconfigPath: process.env.NAUTICSECURE_TSCONFIG ?? "tsconfig.json"},
  ...(process.env.NAUTICSECURE_NEXT_DIST ? {
    distDir: process.env.NAUTICSECURE_NEXT_DIST,
    experimental: { turbopackFileSystemCacheForDev: false },
  } : {}),
  env: { NEXT_PUBLIC_PLATFORM_BRAND: process.env.PLATFORM_BRAND ?? "nauticsecure" },
  agentRules: false,
  devIndicators: false,
  turbopack: {},
  webpack(config) {
    if (process.env.NAUTICSECURE_NEXT_DIST === ".next-task11") config.cache = false;
    return config;
  },
  async redirects() {
    const aliases = [
      ["/login", "/nl/auth"], ["/account/security", "/nl/dashboard/account/security"],
      ...["content","media","forms","forms/reviews","contracts","finance","roles-permissions","workflows","workflows/reviews","email-templates"].map(section=>["/admin/"+section,"/nl/dashboard/admin?section="+section]),
      ["/:locale(en|nl)/dashboard/admin/yachts/:path*", "/:locale/dashboard/yachts/:path*"],
      ["/:locale(en|nl)/dashboard/admin/biddings", "/:locale/dashboard/sales/bids"],
      ["/:locale(en|nl)/dashboard/admin/tasks", "/:locale/dashboard/planning/tasks"],
      ["/:locale(en|nl)/dashboard/admin/schedule", "/:locale/dashboard/planning"],
      ["/:locale(en|nl)/dashboard/admin/harbors", "/:locale/dashboard/yachts/harbors"],
      ["/:locale(en|nl)/dashboard/chat", "/:locale/dashboard/messages"],
    ].map(([source, destination]) => ({source, destination, permanent:false}));
    return [...aliases, {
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
