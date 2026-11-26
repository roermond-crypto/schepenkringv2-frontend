"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { PublicBootstrap } from "../api-client";

const PublicBrand = createContext<PublicBootstrap | undefined>(undefined);
export const usePublicBrand = () => useContext(PublicBrand);

export function PublicSiteChrome({ header, footer, children, bootstrap }: { header: ReactNode; footer: ReactNode; children: ReactNode; bootstrap?: PublicBootstrap }) {
  const pathname = usePathname();
  const dashboard = /^\/(nl|en|de)\/(dashboard(?:\/|$)|auth(?:\/|$)|signup(?:\/|$)|login(?:\/|$)|forgot-password(?:\/|$)|reset-password(?:\/|$)|verify-email(?:\/|$)|invitations(?:\/|$)|account\/security(?:\/|$))/.test(pathname);
  useEffect(() => { document.documentElement.lang = pathname.match(/^\/(nl|en|de)(?:\/|$)/)?.[1] ?? "nl"; }, [pathname]);
  return <PublicBrand.Provider value={bootstrap}>{!dashboard && header}{children}{!dashboard && footer}</PublicBrand.Provider>;
}
