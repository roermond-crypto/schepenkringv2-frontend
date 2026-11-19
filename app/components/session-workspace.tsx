"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Fragment, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError, errorMessage, type Account, type Role } from "../api-client";
import { calendarHref, calendarReturn } from "../calendar";
import { paymentLoginReturn } from "../finance";
import { mediaPath } from "../cms";
import type { ScopeRecord } from "../identity-types";
import { AdminShell } from "./admin-shell";
import { AdminNotificationList } from "./admin-inbox";
import { LoadingRows, WorkspaceLoading } from "./workspace-loading";

const Session = createContext<{ account: Account; platformAdmin: boolean; activeRole?: Role; refresh: () => void; revision: number; scopeQuery: string } | null>(null);
const roleId = ({ key, scope_type, scope_id }: Role) => [key, scope_type, scope_id].join(":");

export function useSession() {
  const session = useContext(Session);
  if (!session) throw new Error("An authenticated workspace is required.");
  return session;
}

export function SessionWorkspace({ children, locale = "en" }: { children: ReactNode; locale?: "en" | "nl" }) {
  const router = useRouter();
  const pathname = usePathname();
  const [request, setRequest] = useState(0);
  const [revision, setRevision] = useState(0);
  const [account, setAccount] = useState<Account>();
  const [logo, setLogo] = useState<string>();
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [selection, setSelection] = useState("");
  const [locations, setLocations] = useState<ScopeRecord[]>([]);
  const [context, setContext] = useState(() => {
    if (typeof window === "undefined" || !["/admin/content", "/admin/media"].includes(window.location.pathname)) return "";
    const params = new URLSearchParams(window.location.search);
    const scope = new URLSearchParams();
    for (const key of ["organization_id", "location_id"]) {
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
  const nl = locale === "nl";
  const home = "/" + locale + "/dashboard";
  const auth = "/" + locale + "/auth";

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
    loadLogo();
    window.addEventListener("nauticsecure.brand.updated", loadLogo);
    return () => {current?.abort(); window.removeEventListener("nauticsecure.brand.updated", loadLogo);};
  }, [pathname]);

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
      setError("");
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiError && failure.status === 401) {
        setAccount(undefined);
        const next = window.location.pathname === calendarHref(locale) ? calendarReturn(window.location.search) : window.location.pathname === "/payments/return" ? paymentLoginReturn(window.location.search) : "";
        router.replace(auth + next);
      } else if (context && failure instanceof ApiError && [403, 404].includes(failure.status)) {
        setSelection(""); setContext(""); setRevision((value) => value + 1);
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
    const reload = () => { if (document.visibilityState === "visible") setRequest((value) => value + 1); };
    const lock = () => {
      sessionRequest.current?.abort();
      last.current = undefined;
      setAccount(undefined);
      setLocations([]);
    };
    const offline = () => {
      lock();
      setError(nl ? "Je bent offline. Maak opnieuw verbinding om je werkruimte te openen." :
        "You are offline. Reconnect to open your workspace.");
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        lock();
        reload();
      }
    };
    const timer = window.setInterval(reload, 60_000);
    window.addEventListener("focus", reload);
    window.addEventListener("offline", offline);
    window.addEventListener("online", reload);
    window.addEventListener("pageshow", restore);
    const updates = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("nauticsecure.session") : null;
    channel.current = updates;
    const onSessionUpdate = (event: MessageEvent) => {
      if (event.data === "signed-out") lock();
      setRequest((value) => value + 1);
    };
    updates?.addEventListener("message", onSessionUpdate);
    return () => {
      window.clearInterval(timer); window.removeEventListener("focus", reload);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", reload);
      window.removeEventListener("pageshow", restore);
      updates?.close(); channel.current = null;
    };
  }, [nl]);

  const hasLocationRoles = Boolean(account?.roles.some(({ scope_type }) => scope_type === "location"));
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
    channel.current?.postMessage("signed-out");
    last.current = undefined;
    setAccount(undefined);
    setLocations([]);
    window.location.replace(auth);
  }

  if (!account && !error) return <WorkspaceLoading overview={pathname === home + "/admin"} locale={locale} />;
  if (!account) return <main className="workspace" lang={locale}><section className="workspace-panel">
    <p role="alert">{error}</p>
    <button type="button" onClick={() => { setError(""); setRequest(value => value + 1); }}>{nl ? "Opnieuw proberen" : "Try again"}</button>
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
    <label>{nl ? "Actieve rol" : "Active role"} <select value={activeRole ? roleId(activeRole) : ""} disabled={switching}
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
        if (pathname !== home && !cmsWorkspace) router.push(home);
      }}>
      {!activeRole && <option value="">{nl ? "Kies een rol" : "Choose a role"}</option>}
      {account.roles.map((role) => {
        const location = locations.find(({ id }) => id === role.scope_id);
        return <option key={roleId(role)} value={roleId(role)} disabled={role.scope_type === "location" && !location?.organization_id}>
          {role.key.replaceAll("_", " ")}{role.scope_id ? " · " + (location?.name ?? role.scope_id) : ""}
        </option>;
      })}
    </select></label>
  ) : null;
  const content = switching || signingOut ? <LoadingRows /> : <Fragment key={activeRole ? roleId(activeRole) : "no-role"}>{children}</Fragment>;

  return (
    <Session.Provider value={{ account, activeRole, platformAdmin, revision, scopeQuery: context, refresh: () => {
      refreshData.current = true; setRequest((value) => value + 1);
      channel.current?.postMessage("refresh");
    } }}>
      {platformAdmin ? <AdminShell locale={locale} signingOut={signingOut} onSignOut={signOut}
        logo={logo} capabilities={account.capabilities} notifications={can("conversations.read") ? <AdminNotificationList locale={locale} /> : null}>
        {roleSwitcher && (!pathname.startsWith("/admin/") || cmsWorkspace) && <div className="workspace-actions">{roleSwitcher}</div>}
        {error && <p role="alert">{error}</p>}
        {content}
      </AdminShell> : <main className="workspace" lang={locale}>
        <header className="workspace-header">
          <Link href={home}>NauticSecure</Link>
          <nav aria-label={nl ? "Werkruimte" : "Workspace"}>
            <Link href={home}>{nl ? "Overzicht" : "Overview"}</Link>
            {hasKyc && <Link href={home + "/kyc"}>KYC</Link>}
            {canUsePortal && can("conversations.read") && <Link href={home + "/chat"}>{nl ? "Berichten" : "Messages"}</Link>}
            {canUsePortal && can("cases.view") && <Link href={home + "/admin/biddings"}>{nl ? "Dossiers en biedingen" : "Cases and offers"}</Link>}
            {can("appointments.view") && <Link href={home + "/admin/schedule"}>{nl ? "Kalender" : "Calendar"}</Link>}
            {can("resources.view") && <Link href={home + "/admin/harbors"}>{nl ? "Havenplanning" : "Harbour planning"}</Link>}
            {can("operational_tasks.view") && <Link href={home + "/admin/tasks"}>{nl ? "Haventaken" : "Harbour tasks"}</Link>}
            {activeRole?.key !== "buyer" && can("yachts.view") && <Link href={home + "/admin/yachts"}>{activeRole?.key === "seller" ? (nl ? "Mijn jachten" : "My yachts") : (nl ? "Jachten" : "Yachts")}</Link>}
            {activeRole?.key === "buyer" && <Link href="/nl/yachts">{nl ? "Jachtaanbod" : "Yacht marketplace"}</Link>}
            {!hasKyc && can("forms.manage") && <Link href={home + "/admin/forms"}>{nl ? "Formulieren" : "Forms"}</Link>}
            {!hasKyc && can("kyc.review") && <Link href={home + "/admin/forms/reviews"}>{nl ? "KYC-beoordelingen" : "KYC reviews"}</Link>}
            {can("office.view") && <Link href={home + "/office" + context}>{nl ? "AI-kantoor" : "AI Office"}</Link>}
            {!hasKyc && can("pages.view") && <Link href={"/admin/content" + context}>{nl ? "Inhoud" : "Content"}</Link>}
            {!hasKyc && can("media.view") && <Link href={"/admin/media" + context}>Media Studio</Link>}
            <Link href={home + "/account"}>Account</Link>
            {can("contracts.view") && <Link href={home + "/documents"}>{nl ? "Mijn documenten" : "My documents"}</Link>}
            {can("invoices.view") && <Link href={home + "/invoices"}>{nl ? "Mijn facturen en betalingen" : "My invoices & payments"}</Link>}
            {can("contracts.draft") && <Link href={home + "/admin/contracts"}>Contract Studio</Link>}
          </nav>
          {roleSwitcher}
          <button type="button" onClick={signOut} disabled={signingOut}>{nl ? "Uitloggen" : "Sign out"}</button>
        </header>
        {error && <p role="alert">{error}</p>}
        {content}
      </main>}
    </Session.Provider>
  );
}

export function AccountDetails({ locale = "en", heading: Heading = "h1" }: { locale?: "en" | "nl"; heading?: "h1" | "h2" }) {
  const { account } = useSession();
  const nl = locale === "nl";
  return <section className="workspace-panel">
    <Heading>{account.display_name}</Heading>
    <dl>
      <dt>{nl ? "E-mail" : "Email"}</dt><dd>{account.email}</dd>
      <dt>Status</dt><dd>{account.status}</dd>
      <dt>{nl ? "Rollen" : "Roles"}</dt>
      <dd>{account.roles.map(({ key }) => key.replaceAll("_", " ")).join(", ") || "–"}</dd>
    </dl>
    <Link href={"/" + locale + "/auth"}>{nl ? "Uitnodiging accepteren of e-mail verifiëren" : "Accept an invitation or verify email"}</Link>
  </section>;
}

export function Authenticator() {
  const { refresh } = useSession();
  const [enrolling, setEnrolling] = useState(false);
  const [enrollment, setEnrollment] = useState<{ secret: string; otpauth_uri: string }>();
  const [recovery, setRecovery] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const code = String(new FormData(form).get("code")).trim();
    setPending(true);
    setError("");
    try {
      const { data } = await api<{ recovery_codes?: string[] }>(enrollment ? "/auth/mfa/confirm" : "/auth/mfa/verify", { method: "POST", body: { code } });
      setRecovery(data.recovery_codes ?? []);
      setEnrollment(undefined);
      setEnrolling(false);
      setStatus("Authenticator verified.");
      form.reset();
      if (!data.recovery_codes?.length) refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  async function setup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError("");
    try {
      const { data } = await api<{ secret: string; otpauth_uri: string }>("/auth/mfa/setup", { method: "POST", body: { password: new FormData(form).get("password") } });
      setEnrollment(data);
      setStatus("");
      form.reset();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return <section className="workspace-panel">
    <h2>Authenticator</h2>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    {recovery.length > 0 && <div><p>Save these one-time recovery codes somewhere secure.</p>
      <ul>{recovery.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
      <button type="button" onClick={() => { setRecovery([]); refresh(); }}>I saved these codes</button>
    </div>}
    {enrolling && !enrollment ? <form className="workspace-fields" onSubmit={setup}>
      <label>Current password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={pending}>Set up authenticator</button>
    </form> : <>
      {enrollment && <p>Enter this key in your authenticator: <code>{enrollment.secret}</code></p>}
      <form className="workspace-fields" onSubmit={verify}>
        <label>{enrollment ? "Authenticator code" : "Authenticator or recovery code"}
          <input name="code" autoComplete="one-time-code" required maxLength={64} />
        </label>
        <button disabled={pending}>{enrollment ? "Confirm setup" : "Verify"}</button>
      </form>
    </>}
    {!enrollment && <button type="button" disabled={pending} onClick={() => { setEnrolling(!enrolling); setError(""); }}>{enrolling ? "Use an existing authenticator" : "Set up an authenticator"}</button>}
  </section>;
}
