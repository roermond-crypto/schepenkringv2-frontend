"use client";

import { ArrowRight, ArrowUp, ArrowUpRight, LayoutDashboard, Mail, MapPin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { PublicBootstrap } from "../api-client";
import { pwaBrandName } from "../navigation-brand";
import { PublicAssistant } from "./public-assistant";
import { LanguagePicker } from "./language-picker";
import { MobileMenu } from "./mobile-menu";
import { BrandLogo } from "./brand-logo";
import type { Locale as CmsLocale } from "../i18n";
import { navigationCopy, visibleNavigation } from "../public-navigation";
import { footerCopy, tx } from "../public-content";
import { usePublicSession } from "./public-site-chrome";
import "../public-brand.css";

type Props = {logo?: string; bootstrap?: PublicBootstrap; locale?: CmsLocale};
function links(bootstrap: PublicBootstrap | undefined, placement: string) {
  return (bootstrap?.navigation ?? []).filter(item => item.placement === placement && item.href.startsWith("/") && !item.href.startsWith("//") && !item.href.includes("\\"));
}

function Brand({ logo, locale = "nl" }: Props) {
  return (
    <Link className="brand pb-brand" href={`/${locale}`} aria-label={`${pwaBrandName}, homepage`}>
      <BrandLogo url={logo} />
    </Link>
  );
}

/** Pages that open with a full-bleed photo hero: the header floats transparently on top. */
const overlayPages = /^\/(nl|en|de|fr)(?:\/(?:aankopen|verkopen|contact|harbors|faq))?\/?$/;

export function SiteHeader({ logo, bootstrap, locale = "nl" }: Props) {
  const {account, loading} = usePublicSession();
  const pathname = usePathname();
  const overlay = overlayPages.test(pathname);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);
  const menu = visibleNavigation(bootstrap, "header", locale);
  const t = navigationCopy[locale];
  const accountLinks = account ? [{href:`/${locale}/dashboard`, label:t.dashboard}] : loading ? [] : visibleNavigation(bootstrap, "account", locale);
  const signIn = account ? undefined : accountLinks[0];
  const cta = account ? accountLinks[0] : { href: `/${locale}/verkopen/start`, label: t.start };
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  return (
    <>
      <a className="skip-link" href="#inhoud">{t.skip}</a>
      <header className={`site-header pb-header${overlay ? " pb-header-overlay" : ""}${scrolled || !overlay ? " is-solid" : ""}`} id="boven">
        <div className="pb-header-inner">
          <Brand logo={logo} locale={locale} />
          <nav className="pb-nav" aria-label={t.public}>
            {menu.map(item => <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>{item.label}</Link>)}
          </nav>
          <div className="pb-header-actions">
            <LanguagePicker />
            {signIn && <Link className="pb-header-link" href={signIn.href}>{signIn.label}</Link>}
            {cta && <Link className="pb-btn pb-btn-pill pb-header-cta" href={cta.href}>
              {account && <LayoutDashboard size={15} aria-hidden="true" />}{cta.label}<ArrowRight size={15} aria-hidden="true" />
            </Link>}
            <MobileMenu locale={locale} links={menu} accounts={account ? accountLinks : [...accountLinks, {href: `/${locale}/verkopen/start`, label: t.start}]} />
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ logo, bootstrap, locale = "nl" }: Props) {
  const t = navigationCopy[locale];
  const explore = visibleNavigation(bootstrap, "footer", locale);
  return (
    <footer className="site-footer pb-footer">
      <div className="pb-wrap">
        <div className="pb-footer-top">
          <div className="pb-footer-brand">
            <Brand logo={logo} locale={locale} />
            <p>{tx(locale, footerCopy.tagline)}</p>
            <Link className="pb-btn pb-btn-light" href={`/${locale}/yachts`}>{t.yachts}<ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          <nav aria-label={tx(locale, footerCopy.explore)}>
            <h2>{tx(locale, footerCopy.explore)}</h2>
            {explore.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          </nav>
          <nav aria-label={t.legal}>
            <h2>{t.legal}</h2>
            {visibleNavigation(bootstrap, "legal", locale).map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          </nav>
          <div className="pb-footer-contact">
            <h2>{t.contact}</h2>
            {pwaBrandName === "NauticSecure" && <>
              <p><MapPin size={15} aria-hidden="true" /><span>Hertenerweg 2<br />6049 AA Herten</span></p>
              <p><Mail size={15} aria-hidden="true" /><a href="mailto:info@nauticsecure.nl">info@nauticsecure.nl</a></p>
            </>}
            {links(bootstrap, "cta").map(item => <Link key={item.key} href={item.href}>{item.label ?? item.key}</Link>)}
          </div>
        </div>
        <p className="pb-wordmark" aria-hidden="true">{bootstrap?.brand.name ?? pwaBrandName}</p>
        <div className="pb-footer-bottom">
          <small>© {new Date().getFullYear()} {bootstrap?.brand.name ?? pwaBrandName} · HISWA · NBMS</small>
          <div className="pb-footer-actions">
            <LanguagePicker />
            <a href="#boven">{t.top} <ArrowUp size={15} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
      {bootstrap?.features.includes("public_assistant") && <PublicAssistant locale={locale === "de" || locale === "fr" ? "en" : locale} />}
    </footer>
  );
}
