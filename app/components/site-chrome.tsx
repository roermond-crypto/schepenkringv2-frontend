"use client";

import { ArrowRight, ArrowUp, LayoutDashboard, LogIn } from "lucide-react";
import Link from "next/link";
import type { PublicBootstrap } from "../api-client";
import { pwaBrandName } from "../navigation-brand";
import { PublicAssistant } from "./public-assistant";
import { LanguagePicker } from "./language-picker";
import { MobileMenu } from "./mobile-menu";
import { BrandLogo } from "./brand-logo";
import type { CmsLocale } from "../cms";
import { navigationCopy, navigationHeadings, visibleNavigation } from "../public-navigation";
import { usePublicSession } from "./public-site-chrome";

type Props = {logo?: string; bootstrap?: PublicBootstrap; locale?: CmsLocale};
function links(bootstrap: PublicBootstrap | undefined, placement: string) {
  return (bootstrap?.navigation ?? []).filter(item => item.placement === placement && item.href.startsWith("/") && !item.href.startsWith("//") && !item.href.includes("\\"));
}

function Brand({ logo, locale = "nl" }: Props) {
  return (
    <Link className="brand" href={`/${locale}`} aria-label={`${pwaBrandName}, homepage`}>
      <BrandLogo url={logo} />
    </Link>
  );
}

export function SiteHeader({ logo, bootstrap, locale = "nl" }: Props) {
  const {account, loading} = usePublicSession();
  const menu = visibleNavigation(bootstrap, "header", locale);
  const t = navigationCopy[locale];
  const accounts = account ? [{href:`/${locale === "de" ? "en" : locale}/dashboard`, label:t.dashboard}] : loading ? [] : visibleNavigation(bootstrap, "account", locale);
  return (
    <>
      <a className="skip-link" href="#inhoud">{t.skip}</a>
      <header className="site-header" id="boven">
        <div className="container header-inner">
          <Brand logo={logo} locale={locale} />
          <nav className="desktop-nav" aria-label={t.public}>
            {menu.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          </nav>
          <div className="header-actions">
            <LanguagePicker />
            {accounts.map(item => <Link key={item.href} className="button header-login" href={item.href}>
              {account ? <LayoutDashboard size={14} aria-hidden="true" /> : <LogIn size={14} aria-hidden="true" />} {item.label} <ArrowRight size={14} aria-hidden="true" />
            </Link>)}
            <MobileMenu locale={locale} links={[...menu, ...accounts]} />
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ logo, bootstrap, locale = "nl" }: Props) {
  const t = navigationCopy[locale];
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div><Brand logo={logo} locale={locale} /><p>{t.guidance}</p></div>
          <nav aria-label={navigationHeadings[locale].quick}>
            <h2>{navigationHeadings[locale].quick}</h2>
            {visibleNavigation(bootstrap, "footer", locale).map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          </nav>
          <nav aria-label={t.legal}>
            <h2>{t.legal}</h2>
            {visibleNavigation(bootstrap, "legal", locale).map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          </nav>
          <div>
            <h2>{t.contact}</h2>
            {pwaBrandName === "NauticSecure" && <><address>Hertenerweg 2<br />6049 AA Herten</address><a href="mailto:info@nauticsecure.nl">info@nauticsecure.nl</a></>}
            {links(bootstrap, "cta").map(item => <div key={item.key}><Link href={item.href}>{item.label ?? item.key}</Link></div>)}
          </div>
        </div>
        <div className="footer-bottom">
          <small>© {new Date().getFullYear()} {bootstrap?.brand.name ?? pwaBrandName}</small>
          <div className="footer-actions">
            <LanguagePicker />
            <a href="#boven">{t.top} <ArrowUp size={15} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
      {bootstrap?.features.includes("public_assistant") && <PublicAssistant locale={locale === "de" ? "en" : locale} />}
    </footer>
  );
}
