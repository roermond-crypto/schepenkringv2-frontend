"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, LogOut, Moon, RefreshCw, Search, Settings, ShieldCheck, UserRound, X, Code2 } from "lucide-react";
import { adminLabel } from "../admin-preview-data";
import { adminDescription, adminGroups, adminHref, mainModules, navLabel, permitted } from "../navigation";
import { localeNames, locales, translator, type Locale } from "../i18n";
import { refreshDashboard } from "./dashboard-refresh";

type Props = {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  adminBase: string;
  scopeQuery: string;
  capabilities: string[];
  accountName?: string;
  accountEmail?: string;
  dark: boolean;
  onTheme: (dark: boolean) => void;
  signingOut: boolean;
  onSignOut: () => void;
};

const focusable = "a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex='-1'])";

/**
 * Mobile sheet for everything that is not a primary destination: search,
 * language, appearance, administration and account. Primary navigation stays
 * in the tab bar so it is never more than one tap away.
 */
export function WorkspaceDrawer({ open, onClose, locale, adminBase, scopeQuery, capabilities, accountName, accountEmail, dark, onTheme, signingOut, onSignOut }: Props) {
  const t = translator(locale);
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [suffix, setSuffix] = useState("");
  const section = pathname.startsWith(adminBase) ? pathname.slice(adminBase.length) : pathname;
  const canAdmin = adminGroups.some(group => group.items.some(item => permitted(capabilities, item)));

  // Close when navigating, so a tapped link never leaves the sheet covering the new page.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    if (!open) return;
    setSuffix(window.location.search + window.location.hash);
    const previous = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(focusable)];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); root.style.overflow = overflow; previous?.focus(); };
  }, [open, onClose]);

  const query = search.trim().toLowerCase();
  const results = query ? [
    ...mainModules.filter(item => [item.nl, item.en, item.de].join(" ").toLowerCase().includes(query)).map(item => ({ key: item.path || "/", href: adminBase + item.path + scopeQuery, label: navLabel(item, locale), description: "" })),
    ...adminGroups.flatMap(group => group.items).filter(item => permitted(capabilities, item) && [item.nl, item.en, item.de, adminDescription(item, locale)].join(" ").toLowerCase().includes(query)).map(item => ({ key: item.path, href: adminHref(item.path, locale, scopeQuery), label: navLabel(item, locale), description: adminDescription(item, locale) })),
  ] : [];
  const initials = (accountName ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "·";

  return <div className="ns-drawer" data-open={open} hidden={!open}>
    <div className="ns-drawer-backdrop" onClick={onClose} aria-hidden="true" />
    <div className="ns-drawer-panel" ref={panel} role="dialog" aria-modal="true" aria-labelledby="ns-drawer-title" lang={locale}>
      <header className="ns-drawer-head">
        <span className="ns-drawer-avatar" aria-hidden="true">{initials}</span>
        <div><h2 id="ns-drawer-title">{accountName ?? t({ nl: "Menu", en: "Menu", de: "Menü" })}</h2>{accountEmail && <p>{accountEmail}</p>}</div>
        <button type="button" className="ns-drawer-close" onClick={onClose} aria-label={t({ nl: "Menu sluiten", en: "Close menu", de: "Menü schließen" })} data-autofocus><X size={20} aria-hidden="true" /></button>
      </header>

      <div className="ns-drawer-body">
        <label className="ns-drawer-search"><Search size={18} aria-hidden="true" /><span className="workspace-visually-hidden">{t({ nl: "Zoek een onderdeel", en: "Search modules", de: "Bereich suchen", fr: "Rechercher un module" })}</span>
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t({ nl: "Zoek een onderdeel", en: "Search modules", de: "Bereich suchen", fr: "Rechercher un module" })} /></label>
        {query && <nav className="ns-drawer-group" aria-label={t({ nl: "Zoekresultaten", en: "Search results", de: "Suchergebnisse" })}>
          {results.length ? results.map(item => <Link key={item.key} href={item.href} onClick={onClose}><span><strong>{item.label}</strong>{item.description && <small>{item.description}</small>}</span><ChevronRight size={18} aria-hidden="true" /></Link>)
            : <p className="ns-drawer-note">{t({ nl: "Geen onderdelen gevonden.", en: "No matching sections.", de: "Keine passenden Bereiche." })}</p>}
        </nav>}

        <section className="ns-drawer-group" aria-labelledby="ns-drawer-display">
          <h3 id="ns-drawer-display">{t({ nl: "Weergave", en: "Display", de: "Darstellung" })}</h3>
          <button type="button" role="switch" aria-checked={dark} onClick={() => onTheme(!dark)}><Moon size={19} aria-hidden="true" /><span><strong>{t({ nl: "Donker thema", en: "Dark theme", de: "Dunkles Design" })}</strong></span><i className="ns-switch" aria-hidden="true" /></button>
          <div className="ns-drawer-languages" role="group" aria-label={t({ nl: "Taal kiezen", en: "Choose language", de: "Sprache wählen", fr: "Choisir la langue" })}>
            {locales.map(target => <Link key={target} href={`/${target}/dashboard${section}${suffix}`} hrefLang={target} lang={target} aria-current={target === locale ? "true" : undefined} onClick={onClose}>{localeNames[target]}{target === locale && <Check size={15} aria-hidden="true" />}</Link>)}
          </div>
        </section>

        <section className="ns-drawer-group" aria-labelledby="ns-drawer-workspace">
          <h3 id="ns-drawer-workspace">{t({ nl: "Werkruimte", en: "Workspace", de: "Arbeitsbereich" })}</h3>
          {canAdmin && <Link href={adminBase + "/admin" + scopeQuery} onClick={onClose}><Settings size={19} aria-hidden="true" /><span><strong>{t({ nl: "Beheercentrum", en: "Administration", de: "Verwaltungszentrum" })}</strong></span><ChevronRight size={18} aria-hidden="true" /></Link>}
          <button type="button" onClick={() => { onClose(); refreshDashboard(); }}><RefreshCw size={19} aria-hidden="true" /><span><strong>{t({ nl: "Gegevens vernieuwen", en: "Refresh data", de: "Daten aktualisieren" })}</strong></span></button>
        </section>

        <section className="ns-drawer-group" aria-labelledby="ns-drawer-account">
          <h3 id="ns-drawer-account">Account</h3>
          <Link href={`${adminBase}/account${scopeQuery}`} onClick={onClose}><UserRound size={19} aria-hidden="true" /><span><strong>{adminLabel("account", locale)}</strong></span><ChevronRight size={18} aria-hidden="true" /></Link>
          <Link href={`${adminBase}/account/security${scopeQuery}`} onClick={onClose}><ShieldCheck size={19} aria-hidden="true" /><span><strong>{t({ nl: "Beveiliging", en: "Security", de: "Sicherheit" })}</strong></span><ChevronRight size={18} aria-hidden="true" /></Link>
          {capabilities.includes("integrations.manage") && <a href="/super-admin/api-docs"><Code2 size={19} aria-hidden="true" /><span><strong>{t({ nl: "API-documentatie", en: "API documentation", de: "API-Dokumentation" })}</strong></span><ChevronRight size={18} aria-hidden="true" /></a>}
        </section>

        <button type="button" className="ns-drawer-signout" onClick={onSignOut} disabled={signingOut}><LogOut size={19} aria-hidden="true" />{t({ nl: "Uitloggen", en: "Sign out", de: "Abmelden" })}</button>
      </div>
    </div>
  </div>;
}
