"use client";

import { Anchor, ArrowRight, ArrowUp, ChevronDown, Clock, FileText, Handshake, LayoutDashboard, Mail, MapPin, Menu, Phone, Sailboat, Scale, Search, Shield, Ship, Truck, Upload, User, Waves, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "../i18n";
import { LanguagePicker } from "../components/language-picker";
import { usePublicBrand, usePublicSession } from "../components/public-site-chrome";
import { PublicAssistant } from "../components/public-assistant";
import { skNav, skNavCopy, tr, type NavGroup } from "./sk-nav";
import { skBrand, skLocations, skFooterCopy } from "./sk-data";
import "./sk.css";

const icons = { search: Search, anchor: Anchor, shield: Shield, file: FileText, handshake: Handshake, ship: Ship, sail: Sailboat, scale: Scale, upload: Upload, truck: Truck, waves: Waves } as const;
const Icon = ({ name }: { name?: string }) => { const C = icons[(name ?? "anchor") as keyof typeof icons] ?? Anchor; return <C size={19} aria-hidden="true" />; };

function useLocale(): Locale {
  const segment = usePathname()?.split("/")[1];
  return segment === "en" || segment === "de" || segment === "fr" ? segment : "nl";
}

/** Small schematic map of the Netherlands with the branch dots (no external tiles in the menu). */
export function MiniNetherlands({ active }: { active?: string }) {
  // Rough bounding box of the Netherlands; coordinates come from the branch data.
  const x = (lng: number) => ((lng - 3.3) / (7.3 - 3.3)) * 200;
  const y = (lat: number) => ((53.6 - lat) / (53.6 - 50.7)) * 230;
  return <svg className="sk-mini-nl" viewBox="0 0 200 230" role="img" aria-label="Kaart">
    <path d="M60 205l-18-8-14-22 6-18-20-14 4-22 22-6 8-26 16-14 6-24 22-10 8-20 30-8 30 6 22 14-2 22 8 18-12 14 10 18-14 14 4 24-18 6-10 20 6 18-14 16 4 24-16 10-14-8-6-20-20-4z" fill="#e6f0f8" stroke="#bcd3e8" strokeWidth="1.5" />
    {skLocations.filter(item => item.lat && item.lng).map(item => <g key={item.slug}>
      <circle cx={x(item.lng!)} cy={y(item.lat!)} r={item.slug === active ? 7 : 5} fill={item.slug === active ? "#e0332d" : "#0e2240"} stroke="#fff" strokeWidth="2" />
    </g>)}
  </svg>;
}

function Mega({ group, locale, close }: { group: NavGroup; locale: Locale; close: () => void }) {
  const t = skNavCopy[locale];
  const wide = group.key === "services";
  return <div className={`sk-mega${wide ? " sk-mega-wide" : ""}`} role="menu">
    <div className="sk-mega-grid">
      {group.links.map(link => <Link key={link.href} role="menuitem" className="sk-mega-link" href={`/${locale}${link.href}`} onClick={close}>
        <span className="sk-mega-icon"><Icon name={link.icon} /></span>
        <span><strong>{tr(locale, link.label)}</strong>{link.text && <span>{tr(locale, link.text)}</span>}</span>
      </Link>)}
      {wide && <Link className="sk-mega-feature" href={`/${locale}/actie`} onClick={close} style={{ backgroundImage: "url(/sk/actie-ligplaats.jpg)" }}>
        <em>{t.action}</em><strong>{t.actionTitle}</strong><span>{t.actionText}</span>
      </Link>}
    </div>
  </div>;
}

function LocationsMega({ locale, close }: { locale: Locale; close: () => void }) {
  const t = skNavCopy[locale];
  const [active, setActive] = useState<string>();
  return <div className="sk-mega sk-mega-wide" role="menu">
    <div className="sk-mega-grid" style={{ gridTemplateColumns: "1fr 210px" }}>
      <div className="sk-mega-places">
        {skLocations.map(item => <Link key={item.slug} role="menuitem" href={`/${locale}/vestigingen/${item.slug}`} onClick={close} onMouseEnter={() => setActive(item.slug)} onFocus={() => setActive(item.slug)}>
          <i aria-hidden="true" /><span>{item.short}<small>{item.city}</small></span>
        </Link>)}
      </div>
      <MiniNetherlands active={active} />
    </div>
    <div className="sk-mega-footer"><span>{skLocations.length} {t.locations.toLowerCase()}</span><Link className="sk-link" href={`/${locale}/vestigingen`} onClick={close}>{t.allLocations}<ArrowRight size={16} aria-hidden="true" /></Link></div>
  </div>;
}

export function SkHeader() {
  const locale = useLocale();
  const pathname = usePathname() ?? "";
  const { account, loading } = usePublicSession();
  const t = skNavCopy[locale];
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<string>();
  const [closed, setClosed] = useState<string>();
  const [drawer, setDrawer] = useState(false);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    update(); window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => { setOpen(undefined); setDrawer(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (!nav.current?.contains(event.target as Node)) setOpen(undefined); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(undefined); };
    document.addEventListener("click", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("click", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  useEffect(() => { document.body.style.overflow = drawer ? "hidden" : ""; }, [drawer]);
  // After a click in a mega menu, keep it shut while the pointer is still over it.
  const closeMenu = (key: string) => { setOpen(undefined); setClosed(key); };
  const local = (href: string) => `/${locale}${href}`;
  const isActive = (href: string) => pathname === local(href) || pathname.startsWith(local(href) + "/");
  const groups: NavGroup[] = [skNav.buy, skNav.sell, skNav.services];
  const item = (group: NavGroup) => <div key={group.key} className={`sk-nav-item${open === group.key ? " is-open" : ""}${closed === group.key ? " is-closed" : ""}${isActive(group.href) || group.links.some(link => isActive(link.href)) ? " is-active" : ""}`}
    onMouseLeave={() => setClosed(undefined)}>
    <button type="button" className="sk-nav-trigger" aria-expanded={open === group.key} onClick={() => { setClosed(undefined); setOpen(open === group.key ? undefined : group.key); }}>{tr(locale, group.short ?? group.label)}<ChevronDown size={15} aria-hidden="true" /></button>
    <Mega group={group} locale={locale} close={() => closeMenu(group.key)} />
  </div>;
  return <>
    <a className="skip-link" href="#inhoud">{t.skip}</a>
    <div className="sk sk-topbar">
      <div className="sk-wrap">
        <div className="sk-topbar-left">
          <a href={`tel:${skBrand.phone.replace(/[^+\d]/g, "")}`}><Phone size={14} aria-hidden="true" />{skBrand.phone}</a>
          <a href={`mailto:${skBrand.email}`}><Mail size={14} aria-hidden="true" />{skBrand.email}</a>
          <span className="sk-topbar-hours"><Clock size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />{tr(locale, skBrand.hours)}</span>
        </div>
        <div className="sk-topbar-right">
          <Link className="sk-topbar-action" href={local("/actie")}>{t.actionTitle}</Link>
          <Link href={local("/contact/openingstijden")}>{t.hours}</Link>
          {!loading && <Link href={account ? local("/dashboard") : local("/auth")}>{account ? <LayoutDashboard size={14} aria-hidden="true" /> : <User size={14} aria-hidden="true" />}{account ? t.dashboard : t.login}</Link>}
          <LanguagePicker />
        </div>
      </div>
    </div>
    <header className={`sk sk-header${scrolled ? " is-scrolled" : ""}`} id="boven">
      <div className="sk-wrap sk-header-inner">
        <Link className="sk-logo" href={`/${locale}`} aria-label={`${skBrand.name}, ${t.home}`}><img src="/sk/logo.png" alt={skBrand.name} width={180} height={112} /></Link>
        <nav className="sk-nav" aria-label="Hoofdmenu" ref={nav}>
          <Link href={local("/yachts")} aria-current={isActive("/yachts") ? "page" : undefined}>{t.offer}</Link>
          {groups.map(item)}
          <div className={`sk-nav-item${open === "locations" ? " is-open" : ""}${closed === "locations" ? " is-closed" : ""}${isActive("/vestigingen") ? " is-active" : ""}`} onMouseLeave={() => setClosed(undefined)}>
            <button type="button" className="sk-nav-trigger" aria-expanded={open === "locations"} onClick={() => { setClosed(undefined); setOpen(open === "locations" ? undefined : "locations"); }}>{t.locations}<ChevronDown size={15} aria-hidden="true" /></button>
            <LocationsMega locale={locale} close={() => closeMenu("locations")} />
          </div>
          <Link href={local("/contact")} aria-current={isActive("/contact") ? "page" : undefined}>{t.contact}</Link>
        </nav>
        <div className="sk-header-actions">
          <Link className="sk-btn sk-btn-red sk-btn-sm" href={local("/boot-verkopen/verkoop-uw-boot")}>{t.sell}<ArrowRight size={16} aria-hidden="true" /></Link>
          <button type="button" className="sk-burger" aria-label={t.menu} aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={22} aria-hidden="true" /></button>
        </div>
      </div>
    </header>
    {drawer && <div className="sk sk-drawer" role="dialog" aria-modal="true" aria-label={t.menu}>
      <div className="sk-drawer-head">
        <img src="/sk/logo.png" alt={skBrand.name} height={44} style={{ height: 44, width: "auto" }} />
        <button type="button" className="sk-burger" style={{ display: "grid" }} aria-label={t.close} onClick={() => setDrawer(false)}><X size={22} aria-hidden="true" /></button>
      </div>
      <nav aria-label={t.menu}>
        <Link href={local("/yachts")}>{t.offer}<ArrowRight size={18} aria-hidden="true" /></Link>
        {groups.map(group => <details key={group.key}><summary>{tr(locale, group.label)}<ChevronDown size={18} aria-hidden="true" /></summary>
          <div><Link href={local(group.href)}>{tr(locale, group.label)}</Link>{group.links.map(link => <Link key={link.href} href={local(link.href)}>{tr(locale, link.label)}</Link>)}</div>
        </details>)}
        <details><summary>{t.locations}<ChevronDown size={18} aria-hidden="true" /></summary>
          <div><Link href={local("/vestigingen")}>{t.allLocations}</Link>{skLocations.map(item => <Link key={item.slug} href={local(`/vestigingen/${item.slug}`)}>{item.short}</Link>)}</div>
        </details>
        <Link href={local("/actie")}>{t.action}<ArrowRight size={18} aria-hidden="true" /></Link>
        <Link href={local("/contact")}>{t.contact}<ArrowRight size={18} aria-hidden="true" /></Link>
        <Link href={account ? local("/dashboard") : local("/auth")}>{account ? t.dashboard : t.login}<ArrowRight size={18} aria-hidden="true" /></Link>
      </nav>
      <Link className="sk-btn sk-btn-red" href={local("/boot-verkopen/verkoop-uw-boot")}>{t.sell}<ArrowRight size={17} aria-hidden="true" /></Link>
      <div style={{ marginTop: 20 }}><LanguagePicker /></div>
    </div>}
  </>;
}

export function SkFooter() {
  const locale = useLocale();
  const bootstrap = usePublicBrand();
  const t = skNavCopy[locale];
  const f = skFooterCopy[locale];
  const local = (href: string) => `/${locale}${href}`;
  return <footer className="sk sk-footer">
    <div className="sk-wrap sk-footer-motto">
      <p>{tr(locale, skBrand.taglines[2])}.</p>
      <Link className="sk-btn sk-btn-ghost" href={local("/contact")}>{t.contact}<ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
    <div className="sk-wrap sk-footer-top">
      <div className="sk-footer-about">
        <Link className="sk-footer-logo" href={`/${locale}`}><img src="/sk/logo.png" alt={skBrand.name} width={150} height={94} /></Link>
        <p>{f.about}</p>
        <div className="sk-footer-contact">
          <a href={`tel:${skBrand.phone.replace(/[^+\d]/g, "")}`}><Phone size={15} aria-hidden="true" />{skBrand.phone}</a>
          <a href={`mailto:${skBrand.email}`}><Mail size={15} aria-hidden="true" />{skBrand.email}</a>
        </div>
        <div className="sk-memberships" aria-label={f.members}><span>HISWA</span><span>NBMS</span></div>
      </div>
      <nav aria-label={tr(locale, skNav.buy.label)}>
        <h2>{tr(locale, skNav.buy.label)}</h2>
        <Link href={local("/yachts")}>{t.offer}</Link>
        {skNav.buy.links.slice(1).map(link => <Link key={link.href} href={local(link.href)}>{tr(locale, link.label)}</Link>)}
        <h2 style={{ marginTop: 18 }}>{tr(locale, skNav.sell.label)}</h2>
        {skNav.sell.links.map(link => <Link key={link.href} href={local(link.href)}>{tr(locale, link.label)}</Link>)}
      </nav>
      <nav aria-label="Services">
        <h2>Services</h2>
        {skNav.services.links.map(link => <Link key={link.href} href={local(link.href)}>{tr(locale, link.label)}</Link>)}
        <Link href={local("/actie")}>{t.action}</Link>
        <Link href={local("/contact")}>{t.contact}</Link>
      </nav>
      <nav aria-label={t.locations}>
        <h2>{t.locations}</h2>
        <div className="sk-footer-places">
          {skLocations.map(item => <Link key={item.slug} href={local(`/vestigingen/${item.slug}`)}><MapPin size={13} aria-hidden="true" style={{ marginRight: 4, verticalAlign: "-1px" }} />{item.short}{item.phone && <small>{item.phone}</small>}</Link>)}
        </div>
      </nav>
    </div>
    <div className="sk-wrap sk-footer-bottom">
      <small>© {new Date().getFullYear()} {skBrand.name} · {f.rights}</small>
      <nav aria-label={f.legal}>
        <Link href={local("/legal/privacy-policy")}>{f.privacy}</Link>
        <Link href={local("/legal/terms-of-service")}>{f.terms}</Link>
        <Link href={local("/legal/cookie-policy")}>{f.cookies}</Link>
        <a href="#boven">{t.top} <ArrowUp size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /></a>
      </nav>
    </div>
    {bootstrap?.features.includes("public_assistant") && <PublicAssistant locale={locale === "de" || locale === "fr" ? "en" : locale} />}
  </footer>;
}
