"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PublicSiteChrome({ header, footer, children }: { header: ReactNode; footer: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const dashboard = pathname === "/nl/dashboard" || pathname.startsWith("/nl/dashboard/");
  return <>{!dashboard && header}{children}{!dashboard && footer}</>;
}
