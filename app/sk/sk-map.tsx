"use client";

import { useEffect, useRef } from "react";

export type MapPoint = { slug: string; name: string; place: string; lat: number; lng: number; href: string };

/** Tile source is configurable per deployment (e.g. a Google or MapTiler style); OpenStreetMap by default. */
const tiles = process.env.NEXT_PUBLIC_MAP_TILES ?? "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const attribution = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ?? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Large interactive map of all branches. `active` highlights one marker (hover/focus on a card). */
export function SkMap({ points, active, onSelect, label, maxZoom = 9 }: { points: MapPoint[]; active?: string; onSelect?: (slug: string) => void; label: string; maxZoom?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, import("leaflet").Marker>());
  const map = useRef<import("leaflet").Map>(undefined);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    // Leaflet and its tiles load only when the map is close to the viewport (it sits far below the fold on most pages).
    const near = new Promise<void>(resolve => {
      if (!box.current || typeof IntersectionObserver === "undefined") return resolve();
      const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { watch.disconnect(); resolve(); } }, { rootMargin: "600px 0px" });
      watch.observe(box.current);
      cleanup = () => watch.disconnect();
    });
    void near.then(() => cancelled ? undefined : import("./sk-leaflet")).then(module => {
      if (!module) return;
      const L = module.default;
      if (cancelled || !box.current || map.current) return;
      const instance = L.map(box.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
      L.tileLayer(tiles, { attribution, maxZoom: 18 }).addTo(instance);
      const bounds = L.latLngBounds([]);
      for (const point of points) {
        const icon = L.divIcon({ className: "sk-pin", html: `<span class="sk-pin-dot"></span><span class="sk-pin-label">${point.place.replace(/[<>&"]/g, "")}</span>`, iconSize: [18, 18], iconAnchor: [9, 9] });
        const marker = L.marker([point.lat, point.lng], { icon, title: point.name, keyboard: true, riseOnHover: true }).addTo(instance);
        marker.on("click", () => onSelect ? onSelect(point.slug) : /^https?:/.test(point.href) ? window.open(point.href, "_blank", "noopener") : window.location.assign(point.href));
        markers.current.set(point.slug, marker);
        bounds.extend([point.lat, point.lng]);
      }
      if (bounds.isValid()) instance.fitBounds(bounds, { padding: [48, 48], maxZoom });
      instance.on("focus", () => instance.scrollWheelZoom.enable());
      instance.on("blur", () => instance.scrollWheelZoom.disable());
      map.current = instance;
    });
    return () => { cancelled = true; cleanup(); map.current?.remove(); map.current = undefined; markers.current.clear(); };
    // Points are static per render of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    for (const [slug, marker] of markers.current) {
      marker.getElement()?.classList.toggle("is-active", slug === active);
      if (slug === active) marker.setZIndexOffset(1000); else marker.setZIndexOffset(0);
    }
  }, [active]);

  return <div ref={box} className="sk-map" role="region" aria-label={label} />;
}
