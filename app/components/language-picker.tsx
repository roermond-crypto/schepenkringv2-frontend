"use client";

import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { languageHref } from "../public-navigation";
import { isUiLocale, translate, type Locale } from "../i18n";
import { Flag } from "./flags";
import type { LanguageSelect as LanguageSelectType } from "./language-select";

type SelectComponent = typeof LanguageSelectType;
let loaded: SelectComponent | null = null;
let loading: Promise<SelectComponent> | null = null;
const load = () => loading ??= import("./language-select").then(module => (loaded = module.LanguageSelect));

/**
 * Public-site language switcher (shadcn-style select with flags); keeps the same page in the new language.
 *
 * Visitors first get a lightweight trigger with the same markup; the Radix-based select is fetched once the
 * page has loaded (idle) or as soon as the visitor touches/focuses the trigger, so it stays out of the initial bundle.
 */
export function LanguagePicker() {
  const pathname = usePathname() ?? "/nl";
  const segment = pathname.split("/")[1];
  const locale = isUiLocale(segment) ? segment : "nl";
  const [Select, setSelect] = useState<ComponentType<Parameters<SelectComponent>[0]> | null>(() => loaded);
  const wrapper = useRef<HTMLDivElement>(null);
  const reopen = useRef(false);

  useEffect(() => {
    if (Select) return;
    let active = true;
    const start = () => void load().then(component => { if (active) setSelect(() => component); });
    const idle = () => typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(start, { timeout: 3000 }) : setTimeout(start, 1200);
    if (document.readyState === "complete") idle(); else window.addEventListener("load", idle, { once: true });
    return () => { active = false; window.removeEventListener("load", idle); };
  }, [Select]);

  // A visitor who opened the light trigger before the real select arrived gets it opened right away.
  useEffect(() => {
    if (!Select || !reopen.current) return;
    reopen.current = false;
    const trigger = wrapper.current?.querySelector<HTMLButtonElement>(".ui-select-trigger");
    trigger?.focus();
    trigger?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  }, [Select]);

  if (Select) return <div className="language-picker" ref={wrapper}><Select locale={locale} hrefFor={target => languageHref(pathname, target)} /></div>;
  const open = () => { reopen.current = true; void load().then(component => setSelect(() => component)); };
  return <div className="language-picker" ref={wrapper}><LightTrigger locale={locale} onOpen={open} /></div>;
}

function LightTrigger({ locale, onOpen }: { locale: Locale; onOpen: () => void }) {
  return <span className="ui-select ui-select-inline ui-language-select">
    <button type="button" role="combobox" aria-expanded="false" aria-autocomplete="none" className="ui-select-trigger" data-state="closed"
      aria-label={translate(locale, { nl: "Taal kiezen", en: "Choose language", de: "Sprache wählen", fr: "Choisir la langue" })}
      onPointerDown={event => { event.preventDefault(); onOpen(); }} onClick={onOpen}
      onKeyDown={event => { if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); onOpen(); } }}>
      <span className="ui-select-value"><span className="ui-select-flagged"><Flag code={locale} size={18} /><span className="ui-language-code">{locale.toUpperCase()}</span></span></span>
      <span className="ui-select-icon" aria-hidden="true"><ChevronDown size={16} aria-hidden="true" /></span>
    </button>
  </span>;
}
