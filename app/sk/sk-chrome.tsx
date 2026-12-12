"use client";

import { Anchor, ArrowRight, ArrowUp, ArrowUpRight, ChevronDown, Clock, FileText, Handshake, LayoutDashboard, Mail, MapPin, Menu, Phone, Sailboat, Scale, Search, Shield, Ship, Truck, Upload, User, Waves, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "../i18n";
import { LanguagePicker } from "../components/language-picker";
import { usePublicBrand, usePublicSession } from "../components/public-site-chrome";
import { skNav, skNavCopy, tr, type NavGroup } from "./sk-nav";
import { avatarSrc, photoSrcSet, skBrand, skLocations, skFooterCopy, skLogo, telHref } from "./sk-data";
import "./sk.css";

// Only fetched when the brand has the assistant switched on; it is a floating widget, never part of the first paint.
const PublicAssistant = dynamic(() => import("../components/public-assistant").then(module => module.PublicAssistant), { ssr: false });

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
  return <svg className="sk-mini-nl" viewBox="0 0 200 230" role="img" aria-label={skLocations.map(item => item.short).join(", ")}>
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
  // Pages that open with a rounded photo hero: the header floats transparently on top of it.
  // One header style everywhere: the white bar sits above the hero, never on top of the photo.
  const [open, setOpen] = useState<string>();
  const [closed, setClosed] = useState<string>();
  const [drawer, setDrawer] = useState(false);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 80);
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
  // Exactly one menu item is active: the section whose own path matches, else the first group listing the page.
  const activeGroup = isActive("/vestigingen") || isActive("/yachts") || isActive("/contact") ? undefined
    : (groups.find(group => isActive(group.href)) ?? groups.find(group => group.links.some(link => isActive(link.href))))?.key;
  const item = (group: NavGroup) => <div key={group.key} className={`sk-nav-item${open === group.key ? " is-open" : ""}${closed === group.key ? " is-closed" : ""}${activeGroup === group.key ? " is-active" : ""}`}
    onMouseLeave={() => setClosed(undefined)}>
    <button type="button" className="sk-nav-trigger" aria-expanded={open === group.key} onClick={() => { setClosed(undefined); setOpen(open === group.key ? undefined : group.key); }}>{tr(locale, group.short ?? group.label)}<ChevronDown size={15} aria-hidden="true" /></button>
    <Mega group={group} locale={locale} close={() => closeMenu(group.key)} />
  </div>;
  return <>
    <a className="skip-link" href="#inhoud">{t.skip}</a>
    <header className={`sk sk-header${scrolled ? " is-scrolled" : ""}`} id="boven">
      <div className="sk-header-bar">
        <Link className="sk-logo" href={`/${locale}`} aria-label={`${skBrand.name}, ${t.home}`}><img className="sk-logo-dark" src={skLogo.dark.src} srcSet={skLogo.dark.srcSet} sizes="(max-width: 720px) 98px, 178px" alt={skBrand.name} width={233} height={110} /></Link>
        <nav className="sk-nav" aria-label={tr(locale, { nl: "Hoofdmenu", en: "Main menu", de: "Hauptmenü", fr: "Menu principal" })} ref={nav}>
          <Link href={local("/yachts")} aria-current={isActive("/yachts") ? "page" : undefined}>{t.offer}</Link>
          {groups.map(item)}
          <div className={`sk-nav-item${open === "locations" ? " is-open" : ""}${closed === "locations" ? " is-closed" : ""}${isActive("/vestigingen") ? " is-active" : ""}`} onMouseLeave={() => setClosed(undefined)}>
            <button type="button" className="sk-nav-trigger" aria-expanded={open === "locations"} onClick={() => { setClosed(undefined); setOpen(open === "locations" ? undefined : "locations"); }}>{t.locations}<ChevronDown size={15} aria-hidden="true" /></button>
            <LocationsMega locale={locale} close={() => closeMenu("locations")} />
          </div>
          <Link href={local("/contact")} aria-current={isActive("/contact") ? "page" : undefined}>{t.contact}</Link>
        </nav>
        <div className="sk-header-actions">
          <div className="sk-header-lang"><LanguagePicker /></div>
          {!loading && <div className={`sk-nav-item sk-account${open === "account" ? " is-open" : ""}${closed === "account" ? " is-closed" : ""}`} onMouseLeave={() => setClosed(undefined)}>
            <button type="button" className="sk-account-trigger" aria-label={t.account} aria-expanded={open === "account"} onClick={() => { setClosed(undefined); setOpen(open === "account" ? undefined : "account"); }}>{account ? <LayoutDashboard size={18} aria-hidden="true" /> : <User size={18} aria-hidden="true" />}</button>
            <div className="sk-mega sk-account-menu" role="menu">
              <strong>{t.account}</strong><span>{t.accountText}</span>
              {account ? <Link role="menuitem" className="sk-btn sk-btn-navy sk-btn-sm" href={local("/dashboard")} onClick={() => closeMenu("account")}>{t.toDashboard}<ArrowUpRight size={15} aria-hidden="true" /></Link>
                : <><Link role="menuitem" className="sk-btn sk-btn-navy sk-btn-sm" href={local("/auth")} onClick={() => closeMenu("account")}>{t.login}<ArrowUpRight size={15} aria-hidden="true" /></Link>
                  <small>{t.newHere}</small>
                  <Link role="menuitem" className="sk-btn sk-btn-outline sk-btn-sm" href={local("/signup")} onClick={() => closeMenu("account")}>{t.signup}<ArrowUpRight size={15} aria-hidden="true" /></Link></>}
            </div>
          </div>}
          <Link className="sk-header-cta" href={local("/boot-verkopen/verkoop-uw-boot")}>{t.sell}</Link>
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
        <Link href={account ? local("/dashboard") : local("/auth")}>{account ? t.toDashboard : t.login}<ArrowRight size={18} aria-hidden="true" /></Link>
        {!account && <Link href={local("/signup")}>{t.signup}<ArrowRight size={18} aria-hidden="true" /></Link>}
      </nav>
      <Link className="sk-btn sk-btn-red" href={local("/boot-verkopen/verkoop-uw-boot")}>{t.sell}<ArrowRight size={17} aria-hidden="true" /></Link>
      <div style={{ marginTop: 20 }}><LanguagePicker /></div>
    </div>}
  </>;
}

const closingCopy = {
  nl: { title: "Begin vandaag aan de koop of verkoop van uw boot.", text: "Zeven verkoophavens, ervaren makelaars en een platform dat het hele traject veilig vastlegt.", browse: "Bekijk het aanbod", sell: "Verkoop uw boot", call: "Bel ons", mail: "E-mail", hours: "Openingstijden", follow: "Volg ons", company: "Schepenkring", about: "Over de vereniging", news: "Nieuws" },
  en: { title: "Start buying or selling your boat today.", text: "Seven sales harbours, experienced brokers and a platform that records every step safely.", browse: "View boats for sale", sell: "Sell your boat", call: "Call us", mail: "Email", hours: "Opening hours", follow: "Follow us", company: "Schepenkring", about: "About the association", news: "News" },
  de: { title: "Beginnen Sie heute mit dem Kauf oder Verkauf Ihres Bootes.", text: "Sieben Verkaufshäfen, erfahrene Makler und eine Plattform, die jeden Schritt sicher festhält.", browse: "Angebot ansehen", sell: "Boot verkaufen", call: "Rufen Sie an", mail: "E-Mail", hours: "Öffnungszeiten", follow: "Folgen Sie uns", company: "Schepenkring", about: "Über den Verbund", news: "News" },
  fr: { title: "Commencez dès aujourd’hui l’achat ou la vente de votre bateau.", text: "Sept ports de vente, des courtiers expérimentés et une plateforme qui sécurise chaque étape.", browse: "Voir les bateaux", sell: "Vendre mon bateau", call: "Appelez-nous", mail: "E-mail", hours: "Horaires", follow: "Suivez-nous", company: "Schepenkring", about: "À propos de l’association", news: "Actualités" },
} as const;

export function SkFooter() {
  const locale = useLocale();
  const bootstrap = usePublicBrand();
  const t = skNavCopy[locale];
  const f = skFooterCopy[locale];
  const c = closingCopy[locale];
  const local = (href: string) => `/${locale}${href}`;
  const pathname = usePathname() ?? "";
  const platformPage = /\/(dashboard|auth|login|signup|verkopen\/start)(\/|$)/.test(pathname);
  // Head-office phone/e-mail and legal name come from the brand bootstrap when configured; the reviewed values are the fallback.
  const contact = bootstrap?.brand.contact;
  const phone = contact?.phone || skBrand.phone, email = contact?.email || skBrand.email;
  const legalName = bootstrap?.brand.legal_name || skBrand.name;
  return <footer className="sk sk-footer">
    {!platformPage && <section className="sk-closing" aria-labelledby="sk-closing-title">
      <div className="sk-wrap sk-closing-inner">
        <div className="sk-avatars" aria-hidden="true">{skLocations.slice(0, 3).map(item => item.card && <img key={item.slug} src={avatarSrc(item.card)} alt="" width={52} height={52} loading="lazy" fetchPriority="low" decoding="async" />)}<span>{skLocations.length}</span></div>
        <h2 id="sk-closing-title" className="sk-h2">{c.title}</h2>
        <p>{c.text}</p>
        <div className="sk-actions">
          <Link className="sk-btn sk-btn-light" href={local("/yachts")}>{c.browse}<ArrowUpRight size={16} aria-hidden="true" /></Link>
          <Link className="sk-btn sk-btn-ghost" href={local("/boot-verkopen/verkoop-uw-boot")}>{c.sell}<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="sk-closing-media"><img src="/sk/cta-yacht-960.webp" srcSet={photoSrcSet("/sk/cta-yacht-960.webp")} sizes="(max-width: 720px) 100vw, 50vw" alt="" loading="lazy" fetchPriority="low" decoding="async" /></div>
    </section>}
    <div className="sk-wrap">
      <div className="sk-footer-grid">
        <div className="sk-footer-cell">
          <h2>{c.call}</h2>
          <a className="sk-footer-big" href={telHref(phone)}>{phone}</a>
          <h2>{c.mail}</h2>
          <a className="sk-footer-big" href={`mailto:${email}`}>{email}</a>
          <Link className="sk-footer-more" href={local("/contact/openingstijden")}>{c.hours}<ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
        <div className="sk-footer-cell sk-footer-brand">
          <Link className="sk-footer-logo" href={`/${locale}`}><img src={skLogo.light.src} srcSet={skLogo.light.srcSet} sizes="136px" alt={skBrand.name} width={233} height={110} loading="lazy" fetchPriority="low" decoding="async" /></Link>
          <p>{f.about}</p>
          <div className="sk-memberships" aria-label={f.members}><span>HISWA</span><span>NBMS</span></div>
          {(skBrand.facebook || skBrand.youtube) && <div className="sk-social"><span>{c.follow}</span>{skBrand.facebook && <a href={skBrand.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>}{skBrand.youtube && <a href={skBrand.youtube} target="_blank" rel="noopener noreferrer">YouTube</a>}</div>}
        </div>
        <div className="sk-footer-cell sk-footer-links">
          <nav aria-label={tr(locale, skNav.services.label)}>
            <h2>{tr(locale, skNav.services.label)}</h2>
            {skNav.services.links.map(link => <Link key={link.href} href={local(link.href)}>{tr(locale, link.label)}</Link>)}
          </nav>
          <nav aria-label={c.company}>
            <h2>{c.company}</h2>
            <Link href={local("/yachts")}>{t.offer}</Link>
            <Link href={local("/boot-kopen")}>{tr(locale, skNav.buy.label)}</Link>
            <Link href={local("/boot-verkopen")}>{tr(locale, skNav.sell.label)}</Link>
            <Link href={local("/actie")}>{t.action}</Link>
            <Link href={local("/vestigingen/vereniging-schepenkring")}>{c.about}</Link>
            <Link href={local("/contact")}>{t.contact}</Link>
            <Link href={local("/auth")}>{t.login}</Link>
          </nav>
        </div>
        <nav className="sk-footer-cell sk-footer-places" aria-label={t.locations}>
          <h2>{t.locations}</h2>
          <div>{skLocations.map(item => <Link key={item.slug} href={local(`/vestigingen/${item.slug}`)}>{item.short}{item.phone && <small>{item.phone}</small>}</Link>)}</div>
        </nav>
      </div>
      <div className="sk-footer-bottom">
        <nav aria-label={f.legal}><Link href={local("/privacy-cookies")}>{f.privacy}</Link><Link href={local("/cookie-policy-eu")}>{f.cookies}</Link></nav>
        <small>© {new Date().getFullYear()} {legalName} · {f.rights}</small>
        <nav aria-label={f.legal}><Link href={local("/legal/terms-of-service")}>{f.terms}</Link><a href="#boven">{t.top} <ArrowUp size={13} aria-hidden="true" style={{ verticalAlign: "-2px" }} /></a></nav>
      </div>
    </div>
    {bootstrap?.features?.includes("public_assistant") && <PublicAssistant locale={locale === "de" || locale === "fr" ? "en" : locale} />}
  </footer>;
}
