"use client";

import { Bell, Check, ChevronDown, Globe2, LogOut, Moon, Search, Settings, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { adminLabel } from "../admin-preview-data";
import { pwaBrandName } from "../navigation-brand";
import { BrandLogo } from "./brand-logo";
import "../admin-preview.css";
import "../dashboard-modern.css";
import "../navigation-template.css";
import "../template-pages.css";
import "../template-layout.css";
import "../responsive-layout.css";
import { LegacyPageBreadcrumbs } from "./workspace-page-heading";
import { mainModules, adminGroups, permitted, adminDescription, adminHref } from "../navigation";
import { DashboardLoadingIndicator, RefreshButton } from "./dashboard-refresh";

type Popover = "language" | "notifications" | "account" | "search";
const themeKey = "nauticsecure.admin.theme";

type Props = {
  children: ReactNode;
  locale: "en" | "nl";
  signingOut: boolean;
  onSignOut: () => void;
  notifications: ReactNode;
  capabilities: string[];
  logo?: string;
  portalNavigation?: ReactNode;
  scopeQuery?: string;
};

export function AdminShell({ children, locale, signingOut, onSignOut, notifications, capabilities, logo, portalNavigation, scopeQuery="" }: Props) {
  const pathname = usePathname();
  const adminBase = `/${locale}/dashboard`;
  const adminHome = adminBase + scopeQuery;
  const nl = locale === "nl";
  const [dark, setDark] = useState(false);
  const [openPopover, setOpenPopover] = useState<Popover | null>(null);
  const [languageSuffix, setLanguageSuffix] = useState("");
  const [search, setSearch] = useState("");
  const tools = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { setDark(localStorage.getItem(themeKey) === "dark"); } catch { /* Storage can be disabled. */ }
  }, []);

  useEffect(() => {
    if (!openPopover) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !tools.current?.contains(event.target)) setOpenPopover(null);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [openPopover]);

  function changeTheme(value: boolean) {
    setDark(value);
    try { localStorage.setItem(themeKey, value ? "dark" : "light"); } catch { /* Storage can be disabled. */ }
  }

  function togglePopover(panel: Popover) {
    if (panel === "language") setLanguageSuffix(window.location.search + window.location.hash);
    setOpenPopover(current => current === panel ? null : panel);
  }

  const dashboardSection = pathname.startsWith(adminBase) ? pathname.slice(adminBase.length) : pathname;
  const canAdmin = adminGroups.some(group => group.items.some(item => permitted(capabilities, item)));
  const headerItems = [
    { panel: "search", label: nl ? "Onderdelen zoeken" : "Search modules", Icon: Search },
    { panel: "language", label: nl ? "Taal kiezen" : "Choose language", Icon: Globe2 },
    { panel: "notifications", label: nl ? "Meldingen" : "Notifications", Icon: Bell },
    { panel: "account", label: "Account", Icon: UserRound },
  ] as const;

  return (
    <div className="admin-shell ns-template" lang={locale} data-theme={dark ? "dark" : "light"}>
      <a className="skip-link" href="#admin-main">{nl ? "Naar inhoud" : "Skip to content"}</a>
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <Link href={adminHome} aria-label={pwaBrandName + (nl ? " overzicht" : " overview")}>
            <BrandLogo url={logo} width={124} height={42} />
          </Link>
        </div>
        <nav className="ns-main-nav" aria-label={nl ? "Hoofdnavigatie" : "Main navigation"}>
          {portalNavigation ?? mainModules.map(item => <Link key={item.path} href={adminBase + item.path + scopeQuery}
            aria-current={(item.path ? pathname.startsWith(adminBase + item.path) : pathname === adminBase) ? "page" : undefined}>
            {nl ? item.nl : item.en}
          </Link>)}
        </nav>
        <div className="admin-topbar-tools" ref={tools}>
          {canAdmin && <Link className="admin-icon-button" href={adminBase + "/admin" + scopeQuery} aria-label={nl ? "Beheercentrum" : "Administration"}><Settings size={19} /></Link>}
          <RefreshButton locale={locale} iconOnly />
          <button type="button" className="admin-icon-button admin-theme-compact" aria-pressed={dark}
            aria-label={nl ? "Donker thema" : "Dark theme"} onClick={() => changeTheme(!dark)}>
            {dark ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
          </button>
          {headerItems.map(({ panel, label, Icon }) => {
            const isAccount = panel === "account";
            const open = openPopover === panel;
            return <div className="admin-header-popover" data-panel={panel} key={panel}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setOpenPopover(current => current === panel ? null : current);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && open) {
                  event.currentTarget.querySelector("button")?.focus();
                  setOpenPopover(null);
                }
              }}>
              <button type="button" className={`admin-icon-button${isAccount ? " admin-account-link" : ""}`}
                aria-label={label} aria-expanded={open} aria-controls={`admin-header-${panel}`}
                onClick={() => togglePopover(panel)}>
                <Icon size={18} aria-hidden="true" />
                {panel === "language" && <span className="admin-header-trigger-label">{locale.toUpperCase()} <ChevronDown size={14} aria-hidden="true" /></span>}
              </button>
              <div className="admin-header-panel" id={`admin-header-${panel}`} hidden={!open}>
                {panel === "search" && open && <div className="ns-header-search">
                  <label>{nl ? "Zoek een onderdeel" : "Search modules"}<input autoFocus type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
                  <nav aria-label={nl ? "Zoekresultaten" : "Search results"} className="admin-header-actions">
                    {mainModules.filter(item => [item.nl,item.en].join(" ").toLowerCase().includes(search.toLowerCase())).map(item => <Link key={item.path} href={adminBase + item.path + scopeQuery} onClick={() => setOpenPopover(null)}>{nl ? item.nl : item.en}</Link>)}
                    {adminGroups.flatMap(group => group.items).filter(item => permitted(capabilities,item) && [item.nl,item.en,adminDescription(item,locale)].join(" ").toLowerCase().includes(search.toLowerCase())).map(item => <Link key={item.path} href={adminHref(item.path,locale,scopeQuery)} onClick={() => setOpenPopover(null)}>{nl ? item.nl : item.en}</Link>)}
                  </nav>
                </div>}
                {panel === "language" && <div className="admin-header-actions">
                  {([["nl", "Nederlands"], ["en", "English"]] as const).map(([target, name]) => <Link key={target}
                    href={`/${target}/dashboard${dashboardSection}${languageSuffix}`} hrefLang={target} lang={target}
                    aria-current={target === locale ? "true" : undefined} onClick={() => setOpenPopover(null)}>
                    {name}{target === locale && <Check size={16} aria-hidden="true" />}
                  </Link>)}
                </div>}
                {isAccount && <div className="admin-header-actions">
                  {capabilities.includes("integrations.manage") && <a href="/super-admin/api-docs">API</a>}
                  <Link href={`${adminBase}/account${scopeQuery}`} onClick={() => setOpenPopover(null)}><UserRound size={16} aria-hidden="true" />{adminLabel("account", locale)}</Link>
                  <Link href={`${adminBase}/account/security${scopeQuery}`}>{nl ? "Beveiliging" : "Security"}</Link>
                  <button type="button" onClick={onSignOut} disabled={signingOut}><LogOut size={16} aria-hidden="true" />{nl ? "Uitloggen" : "Sign out"}</button>
                </div>}
                {panel === "notifications" && open && <>
                  <strong>{label}</strong>
                  {notifications}
                  <Link className="admin-inline-link" href={`${adminBase}/messages${scopeQuery}`} onClick={() => setOpenPopover(null)}>{nl ? "Berichten openen" : "Open messages"}</Link>
                </>}
              </div>
            </div>;
          })}
        </div>
      </header>
      <DashboardLoadingIndicator locale={locale} />
      <div className="admin-layout">
        <main id="admin-main" className="admin-main"><div className="workspace admin-workspace"><LegacyPageBreadcrumbs locale={locale}/>{children}</div></main>
      </div>
    </div>
  );
}
