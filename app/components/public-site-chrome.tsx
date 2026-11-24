"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PublicSiteChrome({ header, footer, children }: { header: ReactNode; footer: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const dashboard = /^\/(nl|en)\/(dashboard(?:\/|$)|auth$)/.test(pathname);
  return <>{!dashboard && header}{children}{!dashboard && footer}</>;
}
