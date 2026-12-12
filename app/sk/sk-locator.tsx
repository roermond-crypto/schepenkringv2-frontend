"use client";

import { ArrowUpRight, Navigation, Phone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SkMap } from "./sk-map";
import { telHref } from "./sk-data";

export type LocatorItem = { slug: string; name: string; short: string; place: string; address: string; phone: string | null; hours: string; image: string | null; lat: number; lng: number; href: string; route: string };

/** Numbered branch list next to a large map; choosing a branch highlights its pin and vice versa. */
export function SkLocator({ items, labels }: { items: LocatorItem[]; labels: { map: string; route: string; details: string } }) {
  const [active, setActive] = useState<string>();
  return <div className="sk-locs">
    <ol className="sk-loc-list">
      {items.map((item, index) => <li key={item.slug} id={`loc-${item.slug}`}>
        <div role="button" tabIndex={0} className={`sk-loc${active === item.slug ? " is-active" : ""}`} onMouseEnter={() => setActive(item.slug)} onFocus={() => setActive(item.slug)} onClick={() => setActive(item.slug)}
          onKeyDown={event => { if (event.key === "Enter") window.location.assign(item.href); }}>
          <span className="sk-loc-no">{String(index + 1).padStart(2, "0")}</span>
          <span className="sk-loc-thumb">{item.image && <img src={item.image} alt="" loading="lazy" fetchPriority="low" decoding="async" />}</span>
          <span>
            <strong>{item.name}</strong>
            <small>{item.address}</small>
            {item.hours && <small>{item.hours}</small>}
            <span className="sk-loc-links">
              <Link href={item.href}>{labels.details}<ArrowUpRight size={14} aria-hidden="true" /></Link>
              {item.phone && <a href={telHref(item.phone)}><Phone size={13} aria-hidden="true" />{item.phone}</a>}
              <a href={item.route} target="_blank" rel="noopener noreferrer"><Navigation size={13} aria-hidden="true" />{labels.route}</a>
            </span>
          </span>
        </div>
      </li>)}
    </ol>
    <div className="sk-map-wrap"><SkMap label={labels.map} active={active} onSelect={slug => { setActive(slug); document.getElementById(`loc-${slug}`)?.scrollIntoView({ block: "nearest" }); }}
      points={items.map(item => ({ slug: item.slug, name: item.name, place: item.short, lat: item.lat, lng: item.lng, href: item.href }))} /></div>
  </div>;
}
