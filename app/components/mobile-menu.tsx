"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LanguagePicker } from "./language-picker";
import type { Locale } from "../i18n";
import { footerCopy, tx } from "../public-content";

type Item = { label: string; href: string };

/** Full-screen editorial menu for phones and small tablets. */
export function MobileMenu({ links, accounts = [], locale = "nl" }: {
  links: ReadonlyArray<Item>;
  accounts?: ReadonlyArray<Item>;
  locale?: Locale;
}) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();
  useEffect(() => setReady(true), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.documentElement.classList.toggle("pb-menu-open", open);
    return () => document.documentElement.classList.remove("pb-menu-open");
  }, [open]);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="mobile-menu pb-mobile"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        className="menu-toggle pb-menu-toggle"
        type="button"
        disabled={!ready}
        aria-label={tx(locale, open ? footerCopy.close : footerCopy.open)}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      <nav id="mobile-navigation" className="pb-mobile-panel" aria-label={tx(locale, footerCopy.mobileNav)} hidden={!open}>
        <ol className="pb-mobile-links">
          {links.map(({ label, href }, index) => (
            <li key={href}><Link href={href} onClick={() => setOpen(false)}><span>{String(index + 1).padStart(2, "0")}</span>{label}</Link></li>
          ))}
        </ol>
        <div className="pb-mobile-accounts">
          {accounts.map(({ label, href }, index) => (
            <Link key={href} href={href} className={index === accounts.length - 1 ? "pb-btn pb-btn-light" : "pb-btn pb-btn-glass"} onClick={() => setOpen(false)}>{label}<ArrowUpRight size={16} aria-hidden="true" /></Link>
          ))}
        </div>
        <div className="mobile-language pb-mobile-language"><LanguagePicker /></div>
      </nav>
    </div>
  );
}
