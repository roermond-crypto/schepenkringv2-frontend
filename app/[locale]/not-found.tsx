"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { isUiLocale, type Locale } from "../i18n";
import { notFoundCopy, tx } from "../public-content";
import "../public-brand.css";

/** Branded 404 inside the public site chrome, in the language of the requested URL. */
export default function NotFound() {
  const segment = usePathname()?.split("/")[1];
  const locale: Locale = isUiLocale(segment) ? segment : "nl";
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return <main id="inhoud" className="pb-page pb-notfound" lang={locale}>
    <Image src="/images/hero-open-water.webp" alt="" fill sizes="100vw" priority />
    <div className="pb-closing-veil" aria-hidden="true" />
    <div className="pb-wrap pb-notfound-inner" role="status">
      <p className="pb-notfound-code" aria-hidden="true">404</p>
      <h1 className="pb-display">{tx(locale, notFoundCopy.title)} <em>{tx(locale, notFoundCopy.accent)}</em></h1>
      <p className="pb-hero-lead">{tx(locale, notFoundCopy.text)}</p>
      <div className="pb-actions">
        <Link href={`/${locale}/yachts`} className="pb-btn pb-btn-light">{tx(locale, notFoundCopy.browse)}<ArrowRight size={17} aria-hidden="true" /></Link>
        <Link href={`/${locale}`} className="pb-btn pb-btn-glass">{tx(locale, notFoundCopy.home)}</Link>
      </div>
    </div>
  </main>;
}
