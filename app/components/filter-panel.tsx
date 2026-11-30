"use client";

import {useId, useState, type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {ChevronDown, SlidersHorizontal} from "lucide-react";
import "../responsive-filters.css";

/** Collapsing leaves controls mounted so typed and applied filter values are preserved. */
export function FilterPanel({children, locale, title, defaultOpen = true}: {
  children: ReactNode; locale?: string; title?: string; defaultOpen?: boolean;
}) {
  const pathname = usePathname();
  const language = locale ?? (pathname.startsWith("/nl/") ? "nl" : pathname.startsWith("/de/") ? "de" : "en");
  const nl = language === "nl", de = language === "de";
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const label = title ?? (nl ? "Zoeken & filters" : de ? "Suche & Filter" : "Search & filters");
  return <section className="filter-panel" aria-label={label}>
    <header className="filter-panel-heading">
      <div className="filter-panel-title"><SlidersHorizontal size={18} aria-hidden="true"/><span>{label}</span></div>
      <button className="filter-panel-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        {open ? (nl ? "Filters verbergen" : de ? "Filter ausblenden" : "Hide filters") : (nl ? "Filters tonen" : de ? "Filter anzeigen" : "Show filters")}
        <ChevronDown size={16} aria-hidden="true" className={open ? "filter-chevron-open" : undefined}/>
      </button>
    </header>
    {!open && <p className="filter-panel-collapsed">{nl ? "Je huidige filters blijven van toepassing." : de ? "Die aktuellen Filter bleiben aktiv." : "Your current filters still apply."}</p>}
    <div className="filter-panel-body" id={id} hidden={!open}>{children}</div>
  </section>;
}
