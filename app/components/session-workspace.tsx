"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError, errorMessage, type Account, type Role } from "../api-client";
import { calendarHref, calendarReturn } from "../calendar";
import { paymentLoginReturn } from "../finance";
import { mediaPath } from "../cms";
import type { ScopeRecord } from "../identity-types";
import { AdminShell } from "./admin-shell";
import { PortalNavigation } from "./portal-navigation";
import { usePublicBrand } from "./public-site-chrome";
import { AdminNotificationList } from "./admin-inbox";
import { LoadingRows, WorkspaceLoading } from "./workspace-loading";
import { translator, type Locale } from "../i18n";
import { LocaleProvider } from "./locale-context";
import { clearOfflineStore } from "../offline-store";
import { term } from "../i18n-terms";

const Session = createContext<{ account: Account; platformAdmin: boolean; activeRole?: Role; refresh: () => void; revision: number; scopeQuery: string } | null>(null);
const roleId = ({ key, scope_type, scope_id }: Role) => [key, scope_type, scope_id].join(":");

export function useSession() {
  const session = useContext(Session);
  if (!session) throw new Error("An authenticated workspace is required.");
  return session;
}

export function SessionWorkspace({ children, locale = "en" }: { children: ReactNode; locale?: Locale }) {
  const router = useRouter();
  const pathname = usePathname();
  const publicBrand = usePublicBrand();
  const [request, setRequest] = useState(0);
  const [revision, setRevision] = useState(0);
  const [account, setAccount] = useState<Account>();
  const [calendarOffline, setCalendarOffline] = useState(false);
  const [logo, setLogo] = useState<string>();
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [selection, setSelection] = useState(() => typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("portal_role") ?? "");
  const [locations, setLocations] = useState<ScopeRecord[]>([]);
  const [organizations, setOrganizations] = useState<{ id: string; name: string }[]>([]);
  const [context, setContext] = useState(() => {
    if (typeof window === "undefined") return "";
    const cmsParent=/\/(nl|en|de|fr)\/dashboard\/admin$/.test(window.location.pathname)&&["content","media"].includes(new URLSearchParams(window.location.search).get("section")??"");
    if (!["/admin/content", "/admin/media"].includes(window.location.pathname)&&!cmsParent&&!/^\/(nl|en|de|fr)\/dashboard(?:\/|$)/.test(window.location.pathname)) return "";
    const params = new URLSearchParams(window.location.search);
    const scope = new URLSearchParams();
    for (const key of ["organization_id", "location_id", "case_id"]) {
      const value = params.get(key);
      if (value && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value)) scope.set(key, value);
    }
    return scope.size ? "?" + scope.toString() : "";
  });
  const [switching, setSwitching] = useState(false);
  const last = useRef<Account>(undefined);
  const sessionRequest = useRef<AbortController>(null);
  const channel = useRef<BroadcastChannel>(null);
  const refreshData = useRef(false);
  const t = translator(locale);
  const offlineMessage = t({nl: "Je bent offline. Maak opnieuw verbinding om je werkruimte te openen.", en: "You are offline. Reconnect to open your workspace.", de: "Sie sind offline. Stellen Sie die Verbindung wieder her, um Ihren Arbeitsbereich zu öffnen."});
  const home = "/" + locale + "/dashboard";
  const auth = "/" + locale + "/auth";

  useEffect(() => {
    if (!calendarOffline || pathname === home + "/planning") return;
    sessionRequest.current?.abort();
    last.current = undefined;
    setAccount(undefined); setLocations([]);
    setError(offlineMessage);
  }, [calendarOffline, pathname, home, offlineMessage]);

  useEffect(() => {
    let current: AbortController | undefined;
    function loadLogo() {
      current?.abort();
      const request = new AbortController();
      current = request;
      api<{brand: {logo_url?: string}}>("/bootstrap", {signal:request.signal}).then(({data}) => {
        if (!request.signal.aborted) setLogo(mediaPath(data.brand.logo_url));
      }).catch(() => {});
    }
    if (publicBrand) setLogo(mediaPath(publicBrand.brand.logo_url)); else loadLogo();
    window.addEventListener("nauticsecure.brand.updated", loadLogo);
    return () => {current?.abort(); window.removeEventListener("nauticsecure.brand.updated", loadLogo);};
  }, [publicBrand]);

  useEffect(() => {
    const controller = new AbortController();
    sessionRequest.current = controller;
    api<Account>("/me" + context, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (refreshData.current || (last.current && last.current.permission_version !== data.permission_version)) {
        setRevision((value) => value + 1);
        refreshData.current = false;
      }
      last.current = data;
      setAccount(data);
      setCalendarOffline(false);
      setError("");
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      if (!navigator.onLine && last.current && window.location.pathname === home + "/planning") return;
      if (failure instanceof ApiError && failure.status === 401) {
        setAccount(undefined);
        const next = window.location.pathname === calendarHref(locale) ? calendarReturn(window.location.search) : window.location.pathname === "/payments/return" ? paymentLoginReturn(window.location.search) : "";
        router.replace(auth + next);
      } else if (context && failure instanceof ApiError && [403, 404].includes(failure.status)) {
        setSelection(""); setContext(""); setRevision((value) => value + 1);
        const url = new URL(window.location.href);
        for (const key of ["organization_id", "location_id", "case_id", "portal_role"]) url.searchParams.delete(key);
        router.replace(url.pathname + url.search);
      } else {
        last.current = undefined;
        setError(errorMessage(failure));
        setAccount(undefined);
        setLocations([]);
      }
    }).finally(() => { if (!controller.signal.aborted) setSwitching(false); });
    return () => controller.abort();
  }, [auth, context, locale, request, router]);

  useEffect(() => {
    const reload = () => { if (navigator.onLine && document.visibilityState === "visible") setRequest((value) => value + 1); };
    const lock = () => {
      sessionRequest.current?.abort();
      last.current = undefined;
      setAccount(undefined);
      setLocations([]);
    };
    const offline = () => {
      // Only the already mounted calendar keeps its scoped, in-memory snapshot.
      // Navigation and role changes stay locked until /me succeeds online.
      if (last.current && window.location.pathname === home + "/planning") {
        sessionRequest.current?.abort();
        setCalendarOffline(true);
        return;
      }
      lock();
      setError(offlineMessage);
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        lock();
        reload();
      }
    };
    // Fallback until the API offers an authenticated identity invalidation stream.
    const timer = window.setInterval(reload, 10_000);
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", reload);
    window.addEventListener("offline", offline);
    window.addEventListener("online", reload);
    window.addEventListener("pageshow", restore);
    const updates = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("nauticsecure.session") : null;
    channel.current = updates;
    const onSessionUpdate = (event: MessageEvent) => {
      if (event.data === "signed-out") { clearOfflineStore(); lock(); }
      setRequest((value) => value + 1);
    };
    updates?.addEventListener("message", onSessionUpdate);
    return () => {
      window.clearInterval(timer); window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", reload);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", reload);
      window.removeEventListener("pageshow", restore);
      updates?.close(); channel.current = null;
    };
  }, [offlineMessage]);

  const hasLocationRoles = Boolean(account?.roles.some(({ scope_type }) => scope_type === "location"));
  const hasOrganizationRoles = Boolean(account?.roles.some(({ scope_type }) => scope_type === "organization"));
  const permissionVersion = account?.permission_version;
  useEffect(() => {
    if (!hasLocationRoles) return;
    const controller = new AbortController();
    api<ScopeRecord[]>("/locations", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setLocations(data);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(errorMessage(failure));
    });
    return () => controller.abort();
  }, [hasLocationRoles, permissionVersion]);

  // Company names for organization-scoped roles in the role switcher (the API only returns the user's own companies).
  useEffect(() => {
    if (!hasOrganizationRoles) return;
    const controller = new AbortController();
    api<{ id: string; name: string }[]>("/organizations", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted && Array.isArray(data)) setOrganizations(data);
    }).catch(() => { /* Fall back to the identifier; the role itself still works. */ });
    return () => controller.abort();
  }, [hasOrganizationRoles, permissionVersion]);

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await api<void>("/auth/logout", { method: "POST" });
    } catch (failure) {
      if (!(failure instanceof ApiError && failure.status === 401)) {
        setError(errorMessage(failure));
        setSigningOut(false);
        return;
      }
    }
    sessionRequest.current?.abort();
    clearOfflineStore();
    channel.current?.postMessage("signed-out");
    last.current = undefined;
    setAccount(undefined);
    setLocations([]);
    window.location.replace(auth);
  }

  if (!account && !error) return <WorkspaceLoading overview={pathname === home + "/admin"} locale={locale} logo={logo} />;
  if (!account) return <main className="workspace" lang={locale}><section className="workspace-panel">
    <p role="alert">{error}</p>
    <button type="button" onClick={() => { setError(""); setRequest(value => value + 1); }}>{t({nl: "Opnieuw proberen", en: "Try again", de: "Erneut versuchen"})}</button>
  </section>
  </main>;

  const can = (permission: string) => account.capabilities.includes(permission);
  const activeRole = account.roles.find((role) => roleId(role) === selection)
    ?? account.roles.find(({scope_type, scope_id}) => scope_type !== "platform" && scope_type === account.active_context.scope_type && scope_id === account.active_context.scope_id)
    ?? account.roles.find(({ key, scope_type }) => key === "super_admin" && scope_type === "platform")
    ?? account.roles.find(({ scope_type }) => scope_type === "platform");
  const hasKyc = activeRole?.key === "buyer" || activeRole?.key === "seller";
  const canUsePortal = !hasKyc || account.readiness[activeRole.key]?.mode === "full";
  const platformAdmin = activeRole?.key === "super_admin" && activeRole.scope_type === "platform";
  const cmsWorkspace = pathname === "/admin/content" || pathname === "/admin/media";
  const roleSwitcher = account.roles.length > 1 || account.roles.some(({ scope_type }) => scope_type !== "platform") ? (
    <label>{t({nl: "Actieve rol", en: "Active role", de: "Aktive Rolle"})} <Select value={activeRole ? roleId(activeRole) : ""} disabled={switching || calendarOffline}
      onChange={(event) => {
        const role = account.roles.find((item) => roleId(item) === event.target.value);
        if (!role) return;
        const params = new URLSearchParams();
        if (role.scope_type === "organization" && role.scope_id) params.set("organization_id", role.scope_id);
        if (role.scope_type === "case" && role.scope_id) params.set("case_id", role.scope_id);
        if (role.scope_type === "location" && role.scope_id) {
          const location = locations.find(({ id }) => id === role.scope_id);
          if (!location?.organization_id) return;
          params.set("organization_id", location.organization_id);
          params.set("location_id", role.scope_id);
        }
        const query = params.size ? "?" + params.toString() : "";
        if (query !== context) { setContext(query); setSwitching(true); }
        setSelection(roleId(role));
        setRevision((value) => value + 1);
        const destination = pathname !== home && !cmsWorkspace ? home : pathname;
        const url = new URL(destination, window.location.origin);
        if (cmsWorkspace) url.search = window.location.search;
        for (const key of ["organization_id", "location_id", "case_id", "portal_role"]) url.searchParams.delete(key);
        params.forEach((value, key) => url.searchParams.set(key, value));
        url.searchParams.set("portal_role", roleId(role));
        router.replace(url.pathname + url.search);
      }}>
      {!activeRole && <option value="">{t({nl: "Kies een rol", en: "Choose a role", de: "Rolle wählen"})}</option>}
      {account.roles.map((role) => {
        const location = locations.find(({ id }) => id === role.scope_id);
        return <option key={roleId(role)} value={roleId(role)} disabled={role.scope_type === "location" && !location?.organization_id}>
          {term(locale, "role", role.key)}{role.scope_id ? " · " + (location?.name ?? organizations.find(({ id }) => id === role.scope_id)?.name ?? role.scope_id) : ""}
        </option>;
      })}
    </Select></label>
  ) : null;
  // No context in the address: use the one the server resolved (a staff member's only organisation or location).
  const resolvedScope = new URLSearchParams();
  if (!context && ["organization", "location"].includes(account.active_context.scope_type)) {
    if (account.active_organization?.id) resolvedScope.set("organization_id", account.active_organization.id);
    if (account.active_context.scope_type === "location" && account.active_location?.id) resolvedScope.set("location_id", account.active_location.id);
  }
  const scopeQuery = context || (resolvedScope.size ? "?" + resolvedScope.toString() : "");
  const content = switching || signingOut ? <LoadingRows /> : <Fragment key={activeRole ? roleId(activeRole) : "no-role"}>{children}</Fragment>;

  return (
    <LocaleProvider locale={locale}>
    <Session.Provider value={{ account, activeRole, platformAdmin, revision, scopeQuery, refresh: () => {
      refreshData.current = true; setRequest((value) => value + 1);
      channel.current?.postMessage("refresh");
    } }}>
      {<div onClickCapture={event => { if (calendarOffline && (event.target as HTMLElement).closest("a")) { event.preventDefault(); event.stopPropagation(); } }}><AdminShell locale={locale} signingOut={signingOut} onSignOut={signOut}
        portalNavigation={<PortalNavigation account={account} role={activeRole} locale={locale} scopeQuery={scopeQuery} />}
        scopeQuery={scopeQuery + (activeRole ? (scopeQuery ? "&" : "?") + "portal_role=" + encodeURIComponent(roleId(activeRole)) : "")}
        logo={logo} capabilities={account.capabilities} accountName={account.display_name} accountEmail={account.email} notifications={can("conversations.read") ? <AdminNotificationList locale={locale} /> : null}>
        {roleSwitcher && (!pathname.startsWith("/admin/") || cmsWorkspace) && <div className="workspace-actions">{roleSwitcher}</div>}
        {error && <p role="alert">{error}</p>}
        {content}
      </AdminShell></div>}
    </Session.Provider>
    </LocaleProvider>
  );
}

export function AccountDetails({ locale = "en", heading: Heading = "h1" }: { locale?: Locale; heading?: "h1" | "h2" }) {
  const { account } = useSession();
  const t = translator(locale);
  return <section className="workspace-panel">
    <Heading>{account.display_name}</Heading>
    <dl>
      <dt>{t({nl: "E-mail", en: "Email", de: "E-Mail"})}</dt><dd>{account.email}</dd>
      <dt>Status</dt><dd>{account.status}</dd>
      <dt>{t({nl: "Rollen", en: "Roles", de: "Rollen"})}</dt>
      <dd>{account.roles.map(({ key }) => term(locale, "role", key)).join(", ") || "–"}</dd>
    </dl>
    <Link href={"/" + locale + "/auth"}>{t({nl: "Uitnodiging accepteren of e-mail verifiëren", en: "Accept an invitation or verify email", de: "Einladung annehmen oder E-Mail bestätigen"})}</Link>
  </section>;
}
