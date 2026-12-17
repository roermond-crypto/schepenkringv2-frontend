import type { MetadataRoute } from "next";
import { skSiteUrl } from "./sk/sk-seo";

/** Public pages are crawlable; accounts, dashboards, forms in progress and the API are not. Points at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  const privateAreas = ["dashboard", "account", "auth/", "login", "signup", "forgot-password", "reset-password", "verify-email", "invitations/", "verkopen/", "yachts/drafts", "journeys", "saved-searches/", "thankyou_contact", "thankyou_verkoop", "thank_you_boatform"];
  return {
    rules: [{ userAgent: "*", allow: ["/", "/api/v1/public/media/"], disallow: ["/api/", "/admin/", "/m$", "/mijn/", "/inbox/", "/embed/", "/workflow-instances/", "/payments/", "/super-admin/", ...privateAreas.map(area => `/*/${area}`)] }],
    sitemap: `${skSiteUrl}/sitemap.xml`,
    host: skSiteUrl,
  };
}
