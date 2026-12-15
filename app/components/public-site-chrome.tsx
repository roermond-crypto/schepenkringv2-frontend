"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { api, hasSessionHint, type Account, type PublicBootstrap } from "../api-client";

const PublicBrand = createContext<PublicBootstrap | undefined>(undefined);
export const usePublicBrand = () => useContext(PublicBrand);
const PublicSession = createContext<{account?: Account; loading: boolean; refresh: () => void}>({loading:true, refresh: () => {}});
export const usePublicSession = () => useContext(PublicSession);

export function PublicSiteChrome({ header, footer, children, bootstrap }: { header: ReactNode; footer: ReactNode; children: ReactNode; bootstrap?: PublicBootstrap }) {
  const pathname = usePathname();
  const [account, setAccount] = useState<Account>();
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    // Anonymous visitors (no session hint) are not probed: a 401 from /me would show as a console error on every public page.
    if (!hasSessionHint()) { setAccount(undefined); setLoading(false); return; }
    const controller = new AbortController();
    api<Account>("/me", {signal: controller.signal}).then(({data}) => {
      if (!controller.signal.aborted) setAccount(data);
    }).catch(() => { if (!controller.signal.aborted) setAccount(undefined); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [pathname, revision]);
  useEffect(() => {
    const channel = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel("nauticsecure.session");
    const update = (event: MessageEvent) => {
      if (event.data === "signed-out") { setAccount(undefined); setLoading(true); }
      refresh();
    };
    channel?.addEventListener("message", update);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { channel?.close(); window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); window.clearInterval(timer); };
  }, [refresh]);
  const sellerSignup = /^\/(nl|en|de|fr)\/signup\/seller\/?$/.test(pathname);
  const dashboard = !sellerSignup && /^\/(nl|en|de|fr)\/(dashboard(?:\/|$)|auth(?:\/|$)|signup(?:\/|$)|login(?:\/|$)|forgot-password(?:\/|$)|reset-password(?:\/|$)|verify-email(?:\/|$)|invitations(?:\/|$)|account\/security(?:\/|$))/.test(pathname);
  useEffect(() => { document.documentElement.lang = pathname.match(/^\/(nl|en|de|fr)(?:\/|$)/)?.[1] ?? "nl"; }, [pathname]);
  return <PublicBrand.Provider value={bootstrap}><PublicSession.Provider value={{account, loading, refresh}}>{!dashboard && header}{children}{!dashboard && footer}</PublicSession.Provider></PublicBrand.Provider>;
}
