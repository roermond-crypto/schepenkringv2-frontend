"use client";

import { Anchor, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, FileText, Gavel, Globe2, LayoutDashboard, LayoutGrid, LogOut, Menu, MessageSquare, Moon, Settings, ShieldCheck, ShipWheel, Sun, TrendingUp, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { adminLabel, sidebarViews, type AdminViewKey } from "../admin-preview-data";
import { BrandLogo } from "./brand-logo";
import "../admin-preview.css";

const icons = [LayoutDashboard, ClipboardList, CalendarDays, Users, Gavel, Anchor, TrendingUp, ShipWheel, MessageSquare, Settings];
const moduleGroups = [
  { en: "Operations", nl: "Werkzaamheden", views: ["admin", "office", "admin/tasks", "admin/schedule", "admin/biddings", "admin/contracts", "admin/yachts", "admin/harbors"] },
  { en: "People and messages", nl: "Gebruikers en berichten", views: ["admin/users", "admin/roles-permissions", "chat", "admin/forms", "admin/forms/reviews", "admin/workflows", "admin/workflows/reviews", "admin/email-templates"] },
  { en: "Content and marketing", nl: "Inhoud en marketing", views: ["admin/marketing", "admin/keywords", "admin/social", "admin/translations", "admin/legal-pages"] },
  { en: "Platform", nl: "Platform", views: ["admin/ops", "admin/ai", "admin/integrations", "admin/observability", "admin/errors", "admin/audit", "admin/timeline-settings", "account"] },
] as const satisfies readonly { en: string; nl: string; views: readonly AdminViewKey[] }[];

type Popover = "modules" | "language" | "notifications" | "account";
const themeKey = "nauticsecure.admin.theme";

type Props = {
  children: ReactNode;
  locale: "en" | "nl";
  signingOut: boolean;
  onSignOut: () => void;
  notifications: ReactNode;
  capabilities: string[];
  logo?: string;
};

export function AdminShell({ children, locale, signingOut, onSignOut, notifications, capabilities, logo }: Props) {
  const pathname = usePathname();
  const adminBase = `/${locale}/dashboard`;
  const adminHome = `${adminBase}/admin`;
  const nl = locale === "nl";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [openPopover, setOpenPopover] = useState<Popover | null>(null);
  const [languageSuffix, setLanguageSuffix] = useState("");
  const tools = useRef<HTMLDivElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try { setDark(localStorage.getItem(themeKey) === "dark"); } catch { /* Storage can be disabled. */ }
  }, []);

  useEffect(() => {
    if (!openPopover && !mobileOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!tools.current?.contains(event.target)) setOpenPopover(null);
      if (!sidebar.current?.contains(event.target) && !mobileTrigger.current?.contains(event.target)) setMobileOpen(false);
    };
    const closeMobile = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
        mobileTrigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeMobile);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeMobile);
    };
  }, [openPopover, mobileOpen]);

  function changeTheme(value: boolean) {
    setDark(value);
    try { localStorage.setItem(themeKey, value ? "dark" : "light"); } catch { /* Storage can be disabled. */ }
  }

  function togglePopover(panel: Popover) {
    if (panel === "language") setLanguageSuffix(window.location.search + window.location.hash);
    setMobileOpen(false);
    setOpenPopover(current => current === panel ? null : panel);
  }

  const canOpen = (key: AdminViewKey) => {
    if (key === "admin/finance") return capabilities.includes("invoices.view");
    if (key === "admin/contracts") return capabilities.includes("contracts.view") || capabilities.includes("contracts.template_manage");
    if (key === "admin/ops" || key === "admin/ai") return capabilities.includes("integrations.manage");
    if (key === "admin/roles-permissions") return capabilities.includes("roles.view");
    if (key === "admin/users") return capabilities.includes("users.view");
    if (key === "admin/yachts") return capabilities.includes("yachts.view");
    if (key === "admin/forms") return capabilities.includes("forms.manage");
    if (key === "admin/workflows") return capabilities.includes("workflows.view");
    if (key === "admin/email-templates") return capabilities.includes("email_templates.manage");
    if (key === "admin/workflows/reviews") return capabilities.includes("workflow_instances.approve");
    if (key === "admin/forms/reviews") return capabilities.includes("kyc.review");
    return true;
  };
  const dashboardSection = pathname === adminBase || pathname.startsWith(adminBase + "/")
    ? pathname.slice(adminBase.length)
    : pathname.startsWith("/admin/") ? pathname : "/admin";
  const links = [
    ...sidebarViews.map((key, index) => ({
      key, Icon: icons[index],
    })),
    { key: "admin/forms", Icon: FileText },
    { key: "admin/contracts", Icon: FileText },
    { key: "admin/finance", Icon: FileText },
    { key: "admin/workflows", Icon: ClipboardList },
    { key: "admin/email-templates", Icon: FileText },
    { key: "admin/workflows/reviews", Icon: ShieldCheck },
    { key: "admin/forms/reviews", Icon: ShieldCheck },
    { key: "admin/roles-permissions", Icon: ShieldCheck },
    { key: "office", Icon: ClipboardList },
    { key: "admin/ops", Icon: ShieldCheck },
    { key: "admin/ai", Icon: Settings },
  ] as const;
  const headerItems = [
    { panel: "modules", label: "Modules", Icon: LayoutGrid },
    { panel: "language", label: nl ? "Taal kiezen" : "Choose language", Icon: Globe2 },
    { panel: "notifications", label: nl ? "Meldingen" : "Notifications", Icon: Bell },
    { panel: "account", label: "Account", Icon: UserRound },
  ] as const;
  const currentSection = dashboardSection === "" ? "/admin" : dashboardSection;
  const editorialLinks = [
    { href: "/admin/content", capability: "pages.view", label: nl ? "Inhoud" : "Content", Icon: FileText },
    { href: "/admin/media", capability: "media.view", label: "Media Studio", Icon: LayoutGrid },
  ].filter(item => capabilities.includes(item.capability));

  return (
    <div className="admin-shell" lang={locale} data-theme={dark ? "dark" : "light"} data-collapsed={collapsed}>
      <a className="skip-link" href="#admin-main">{nl ? "Naar inhoud" : "Skip to content"}</a>
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <button ref={mobileTrigger} className="admin-icon-button admin-mobile-toggle" type="button"
            aria-label={nl ? (mobileOpen ? "Navigatie sluiten" : "Navigatie openen") : (mobileOpen ? "Close navigation" : "Open navigation")}
            aria-controls="admin-navigation" aria-expanded={mobileOpen}
            onClick={() => { setOpenPopover(null); setMobileOpen(!mobileOpen); }}>
            {mobileOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
          <Link href={adminHome} aria-label={nl ? "NauticSecure beheeroverzicht" : "NauticSecure admin overview"} onClick={() => setMobileOpen(false)}>
            <BrandLogo url={logo} width={124} height={42} />
          </Link>
        </div>
        <div className="admin-topbar-tools" ref={tools}>
          <div className="admin-theme" role="group" aria-label={nl ? "Kleurthema" : "Color theme"}>
            <button type="button" aria-label={nl ? "Licht thema" : "Light theme"} aria-pressed={!dark} onClick={() => changeTheme(false)}><Sun size={17} aria-hidden="true" /></button>
            <button type="button" aria-label={nl ? "Donker thema" : "Dark theme"} aria-pressed={dark} onClick={() => changeTheme(true)}><Moon size={17} aria-hidden="true" /></button>
          </div>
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
                {panel === "modules" && <span className="admin-header-trigger-label">Modules <ChevronDown size={14} aria-hidden="true" /></span>}
                {panel === "language" && <span className="admin-header-trigger-label">{locale.toUpperCase()} <ChevronDown size={14} aria-hidden="true" /></span>}
              </button>
              <div className="admin-header-panel" id={`admin-header-${panel}`} hidden={!open}>
                {panel === "modules" && <nav className="admin-module-menu" aria-label="Modules">
                  {moduleGroups.map(group => <div key={group.en}>
                    <strong>{group[locale]}</strong>
                    <ul>{group.views.filter(canOpen).map(key => <li key={key}>
                      <Link href={`${adminBase}/${key}`} aria-current={currentSection === "/" + key ? "page" : undefined}
                        onClick={() => setOpenPopover(null)}>{adminLabel(key, locale)}</Link>
                    </li>)}</ul>
                  </div>)}
                </nav>}
                {panel === "language" && <div className="admin-header-actions">
                  {([["nl", "Nederlands"], ["en", "English"]] as const).map(([target, name]) => <Link key={target}
                    href={`/${target}/dashboard${dashboardSection}${languageSuffix}`} hrefLang={target} lang={target}
                    aria-current={target === locale ? "true" : undefined} onClick={() => setOpenPopover(null)}>
                    {name}{target === locale && <Check size={16} aria-hidden="true" />}
                  </Link>)}
                </div>}
                {isAccount && <div className="admin-header-actions">
                  <Link href={`${adminBase}/account`} onClick={() => setOpenPopover(null)}><UserRound size={16} aria-hidden="true" />{adminLabel("account", locale)}</Link>
                  <button type="button" onClick={onSignOut} disabled={signingOut}><LogOut size={16} aria-hidden="true" />{nl ? "Uitloggen" : "Sign out"}</button>
                </div>}
                {panel === "notifications" && open && <>
                  <strong>{label}</strong>
                  {notifications}
                  <Link className="admin-inline-link" href={`${adminBase}/chat`} onClick={() => setOpenPopover(null)}>{nl ? "Berichten openen" : "Open messages"}</Link>
                </>}
              </div>
            </div>;
          })}
        </div>
      </header>
      <div className="admin-layout">
        <aside className="admin-sidebar" ref={sidebar} data-open={mobileOpen} id="admin-navigation">
          <div className="admin-sidebar-heading">
            <strong>{nl ? "Beheer" : "Admin Terminal"}</strong>
            <button type="button" aria-label={nl ? (collapsed ? "Zijbalk uitklappen" : "Zijbalk inklappen") : (collapsed ? "Expand sidebar" : "Collapse sidebar")}
              aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>
          </div>
          <nav aria-label={nl ? "Beheernavigatie" : "Admin terminal"}>
            {links.filter(({ key }) => canOpen(key)).map(({ key, Icon }) => {
              const href = `${adminBase}/${key}`;
              const label = adminLabel(key, locale);
              return (
                <Link key={href} href={href} title={label} aria-label={label} aria-current={currentSection === "/" + key ? "page" : undefined} onClick={() => setMobileOpen(false)}>
                  <Icon size={17} aria-hidden="true" /><span>{label}</span>
                </Link>
              );
            })}
            {editorialLinks.map(({href, label, Icon}) => <Link key={href} href={href} title={label} aria-label={label}
              aria-current={pathname === href ? "page" : undefined} onClick={() => setMobileOpen(false)}>
              <Icon size={17} aria-hidden="true" /><span>{label}</span>
            </Link>)}
          </nav>
        </aside>
        <main id="admin-main" className="admin-main"><div className="workspace admin-workspace">{children}</div></main>
      </div>
    </div>
  );
}
