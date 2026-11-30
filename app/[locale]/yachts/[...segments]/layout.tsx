import type { ReactNode } from "react";
import { routeLocale } from "../../../locale-route";

// Runs before this segment's loading boundary so other languages get a real 404 status.
export default async function DutchListingLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  await routeLocale(params, ["nl"]);
  return children;
}
