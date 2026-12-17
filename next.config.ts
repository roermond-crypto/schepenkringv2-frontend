import type { NextConfig } from "next";

const config: NextConfig = {
  typescript: {tsconfigPath: process.env.NAUTICSECURE_TSCONFIG ?? "tsconfig.json"},
  ...(process.env.NAUTICSECURE_NEXT_DIST ? {
    distDir: process.env.NAUTICSECURE_NEXT_DIST,
  } : {}),
  experimental: {
    // Inline the CSS into the HTML so first paint does not wait for render-blocking stylesheet requests (Lighthouse mobile LCP).
    inlineCss: true,
    // AI drafting and first-time brochure rendering can take longer than the 30 s proxy default.
    proxyTimeout: Number(process.env.NS_PROXY_TIMEOUT_MS ?? 180_000),
    ...(process.env.NAUTICSECURE_NEXT_DIST ? { turbopackFileSystemCacheForDev: false, ...((process.env.NAUTICSECURE_NEXT_DIST.startsWith(".next-foundation-") || [".next-analytics", ".next-cms-gaps", ".next-task05", ".next-task12", ".next-task14", ".next-seller-intake", ".next-forms", ".next-forms-sk"].includes(process.env.NAUTICSECURE_NEXT_DIST)) ? {cpus: 1} : {}) } : {}),
  },
  env: { NEXT_PUBLIC_PLATFORM_BRAND: process.env.PLATFORM_BRAND ?? "schepenkring" },
  agentRules: false,
  devIndicators: false,
  turbopack: {},
  webpack(config) {
    if (process.env.NAUTICSECURE_NEXT_DIST === ".next-navigation-redesign") { config.cache = false; config.devtool = false; }
    if (process.env.NAUTICSECURE_NEXT_DIST === ".next-authentication") { config.cache = false; config.devtool = false; }
    if (process.env.NAUTICSECURE_NEXT_DIST === ".next-task15-live") { config.cache = false; config.devtool = false; }
    if (process.env.NAUTICSECURE_NEXT_DIST === ".next-analytics") { config.cache = false; config.devtool = false; }
    if (process.env.NAUTICSECURE_NEXT_DIST?.startsWith(".next-foundation-")) { config.cache = false; config.devtool = false; }
    if ([".next-task11", ".next-cms-gaps", ".next-task05", ".next-task12", ".next-task14", ".next-seller-intake", ".next-forms", ".next-forms-sk"].includes(process.env.NAUTICSECURE_NEXT_DIST ?? "")) config.cache = false;
    return config;
  },
  async redirects() {
    const aliases = [
      ["/login", "/nl/login"],
      ["/forgot-password", "/nl/forgot-password"],
      ["/reset-password", "/nl/reset-password"],
      ["/verify-email", "/nl/verify-email"],
      ["/invitations/accept", "/nl/invitations/accept"],
      ...["content","media","forms","forms/reviews","contracts","finance","roles-permissions","workflows","workflows/reviews","email-templates"].map(section=>["/admin/"+section,"/nl/dashboard/admin?section="+section]),
      ["/:locale(en|nl|de|fr)/dashboard/admin/yachts/:path*", "/:locale/dashboard/yachts/:path*"],
      ["/:locale(en|nl|de|fr)/dashboard/admin/biddings/:path*", "/:locale/dashboard/sales/bids/:path*"],
      ["/:locale(en|nl|de|fr)/dashboard/admin/tasks/:path*", "/:locale/dashboard/planning/tasks/:path*"],
      ["/:locale(en|nl|de|fr)/dashboard/admin/schedule", "/:locale/dashboard/planning"],
      ["/:locale(en|nl|de|fr)/dashboard/admin/schedule/:path+", "/:locale/dashboard/planning/appointments/:path+"],
      ["/:locale(en|nl|de|fr)/dashboard/admin/harbors", "/:locale/dashboard/yachts/harbors"],
      ["/:locale(en|nl|de|fr)/dashboard/chat", "/:locale/dashboard/messages"],
    ].map(([source, destination]) => ({source, destination, permanent:false}));
    // Old schepenkring.nl (WordPress) URLs keep their search ranking: 301 to the same page on the new site.
    const legacy = [
      // Individual historical adverts (/aanbod-boten/{...}) resolve in proxy.ts through the Laravel legacy redirect map
      // (301 to the yacht page, 410 when withdrawn); only the old overview itself goes to the catalogue here.
      ["/aanbod-boten", "/nl/yachts"],
      ["/jachtmakelaardij-heeg", "/nl/vestigingen/jachtmakelaardij-heeg"],
      ["/services-hiswa-vereniging", "/nl/services/hiswa-vereniging"],
      ["/vaarberichten", "/nl/services/vaarberichten"],
      ["/services/taxatie", "/nl/taxatie"],
      ["/boot-verkopen-deze-vijf-tips-gaan-je-helpen", "/nl/nieuws/boot-verkopen-deze-vijf-tips-gaan-je-helpen"],
      ["/category/nieuws", "/nl/nieuws"],
      ["/category/blog", "/nl/blog"],
      // Old boat categories open the overview with the matching boat type selected (the catalogue's vessel_type[] filter).
      ...Object.entries({
        "ex-beroepsschepen-motor": "barge", "klassieke-motorboten": "motor_yacht", "motorjachten-en-motorkruisers": "motor_yacht",
        "motorsailers": "sailing_yacht", "platbodems-zeil": "barge", "sloepen": "sloop", "speedboten-en-sportboten": "rib",
        "woonboten-en-houseboats": "other", "zeiljachten": "sailing_yacht",
      }).map(([category, type]) => [`/categorie/${category}/:rest*`, `/nl/yachts?vessel_type%5B%5D=${type}`]),
      ["/categorie/:category/:rest*", "/nl/yachts"],
      ["/:page(boot-kopen|boot-verkopen|gebruikte-boot-verkopen|motorboot-verkopen|zeiljacht-verkopen|taxatie|actie|gratis-ligplaats|services|vestigingen|contact|verkochte-boten|nieuws|blog|privacy-cookies|cookie-policy-eu|thankyou_contact|thankyou_verkoop|thank_you_boatform)/:rest*", "/nl/:page/:rest*"],
      ["/:locale(en|nl|de|fr)/services/taxatie", "/:locale/taxatie"],
    ].map(([source, destination]) => ({ source, destination, statusCode: 301 as const }));
    // The platform's generic page names map onto the Schepenkring structure.
    const structure = [
      ["/:locale(en|nl|de|fr)/aankopen", "/:locale/boot-kopen"],
      ["/:locale(en|nl|de|fr)/verkopen", "/:locale/boot-verkopen"],
      ["/:locale(en|nl|de|fr)/harbors", "/:locale/vestigingen"],
    ].map(([source, destination]) => ({ source, destination, permanent: false }));
    return [...aliases, ...legacy, ...structure, {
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
          { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; connect-src 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      { source: "/pwa-version.js", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Content-Type-Options", value: "nosniff" }] },
      { source: "/:locale(en|nl|de|fr)/login", headers: [
        { key: "Link", value: '</brand/dashboard-yacht-720.webp>; rel=preload; as=image; media="(max-width: 820px)"; fetchpriority=high' },
      ] },
      { source: "/admin/:path*", headers: privatePage },
      ...["/login/:path*", "/account/security/:path*"].map(source => ({ source, headers: [...privatePage, { key: "Referrer-Policy", value: "no-referrer" }] })),
      { source: "/payments/:path*", headers: privatePage },
      { source: "/workflow-instances/:path*", headers: privatePage },
      { source: "/:locale(en|nl|de|fr)/dashboard/:path*", headers: privatePage },
      { source: "/:locale(en|nl|de|fr)/auth/:path*", headers: privatePage },
      ...["signup", "login", "forgot-password", "reset-password", "verify-email", "invitations", "account/security", "yachts/drafts"].map(path => ({ source: `/:locale(en|nl|de|fr)/${path}/:path*`, headers: [...privatePage, { key: "Referrer-Policy", value: "no-referrer" }] })),
      { source: "/dashboard/intakes/:path*", headers: [...privatePage, { key: "Referrer-Policy", value: "no-referrer" }] },
      ...["/m", "/verkopen/aanmelding/:path*", "/mijn/zaken/:path*", "/inbox/zaken/:path*", "/embed/seller"].map(source => ({ source, headers: [...privatePage, { key: "Referrer-Policy", value: "no-referrer" }] })),
      { source: "/nl/verkopen/:path*", headers: [...privatePage, { key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  async rewrites() {
    const backend = process.env.NAUTICSECURE_API_ORIGIN ??
      (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
    if (!backend) return [];
    return [
      { source: "/api/v1/:path*", destination: new URL("/api/v1/:path*", backend).href },
      { source: "/super-admin/api-docs/:path*", destination: new URL("/super-admin/api-docs/:path*", backend).href },
    ];
  },
};

export default config;
