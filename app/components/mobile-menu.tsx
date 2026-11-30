"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LanguagePicker } from "./language-picker";
import type { Locale } from "../i18n";

export function MobileMenu({ links, locale = "nl" }: {
  links: ReadonlyArray<{ label: string; href: string }>;
  locale?: Locale;
}) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="mobile-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        className="menu-toggle"
        type="button"
        disabled={!ready}
        aria-label={locale === "de" ? (open ? "Menü schließen" : "Menü öffnen") : locale === "en" ? (open ? "Close menu" : "Open menu") : (open ? "Menu sluiten" : "Menu openen")}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      <nav id="mobile-navigation" aria-label="Mobiele navigatie" hidden={!open}>
        {links.map(({ label, href }) => (
          <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>
        ))}
        <div className="mobile-language"><LanguagePicker /></div>
      </nav>
    </div>
  );
}
