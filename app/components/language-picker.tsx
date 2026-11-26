"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { languageHref } from "../public-navigation";
import type { CmsLocale } from "../cms";

export function LanguagePicker() {
  const pathname = usePathname();
  const locale = pathname.match(/^\/(nl|en|de)(?:\/|$)/)?.[1] ?? "nl";
  const names = {nl: "Nederlands", en: "English", de: "Deutsch"};
  const labels = locale === "de" ? {choose: "Sprache wählen. Aktuelle Sprache: ", languages: "Sprachen", current: "Aktuelle Sprache"} : locale === "en" ? {choose: "Choose language. Current language: ", languages: "Languages", current: "Current language"} : {choose: "Taal kiezen. Huidige taal: ", languages: "Talen", current: "Huidige taal"};
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      className="language-picker"
      ref={picker}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        type="button"
        className="language-toggle"
        ref={trigger}
        aria-label={labels.choose + names[locale as keyof typeof names]}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {locale === "nl" ? <Image src="/brand/netherlands.png" width={20} height={20} alt="" unoptimized /> : <span>{locale.toUpperCase()}</span>}
      </button>
      <ul id={panelId} className="language-panel" aria-label={labels.languages} hidden={!open}>
        {Object.entries(names).map(([key, name]) => <li key={key} className={key === locale ? "language-current" : undefined}>
          {key === locale ? <><span lang={key}>{name}</span><Check size={17} aria-label={labels.current} /></> : <Link href={languageHref(pathname, key as CmsLocale)} hrefLang={key} onClick={() => setOpen(false)}><span lang={key}>{name}</span></Link>}
        </li>)}
      </ul>
    </div>
  );
}
