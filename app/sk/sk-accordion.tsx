"use client";

import { ArrowUpRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/** Service list with round "+" toggles; one item open at a time, the first open by default. */
export function SkAccordion({ items, more }: { items: { title: string; text: string; href: string; image?: string }[]; more: string }) {
  const [open, setOpen] = useState(0);
  return <ul className="sk-accordion">
    {items.map((item, i) => <li key={item.href} className={open === i ? "is-open" : undefined}>
      <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
        <span>{item.title}</span><span className="sk-plus" aria-hidden="true"><Plus size={16} /></span>
      </button>
      <div className="sk-accordion-body" hidden={open !== i}>
        <p>{item.text}</p>
        <Link className="sk-link" href={item.href}>{more}<ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    </li>)}
  </ul>;
}
