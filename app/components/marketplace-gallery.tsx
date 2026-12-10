"use client";
import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { isUiLocale, translator, type Locale } from "../i18n";
import { imageProps, labelFor, type PublicImage } from "../marketplace";
import { trackAnalytics } from "../analytics-tracking";

/** Full-bleed photo header (with overlay content), a swipeable thumbnail strip and a full-screen lightbox for every photo. */
export function MarketplaceGallery({ images, title, children }: { images: PublicImage[]; title: string; children?: ReactNode }) {
  const segment = usePathname()?.split("/")[1];
  const locale: Locale = isUiLocale(segment) ? segment : "nl";
  const t = translator(locale);
  const photo = t({ nl: "foto", en: "photo", de: "Foto", fr: "photo" });
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(0);
  const approved = images.filter(image => imageProps(image, title).src);
  const count = approved.length;
  const currentIndex = Math.min(selected, Math.max(0, count - 1));
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const keys = (event: KeyboardEvent) => {
      if (!node.open) return;
      if (event.key === "ArrowRight") setSelected(index => Math.min(count - 1, index + 1));
      if (event.key === "ArrowLeft") setSelected(index => Math.max(0, index - 1));
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [count]);
  if (!count) return <>{children && <div className="ym-photo-hero ym-photo-hero-empty"><div className="ym-photo-hero-veil">{children}</div></div>}<div className="ym-gallery-empty"><Images size={28} aria-hidden="true" /><p>{t({ nl: "Foto’s worden binnenkort toegevoegd.", en: "Photos will be added soon.", de: "Fotos werden in Kürze hinzugefügt.", fr: "Les photos seront ajoutées prochainement." })}</p></div></>;
  const open = (index: number) => {
    setSelected(index); dialog.current?.showModal();
    const listing = dialog.current?.closest<HTMLElement>("[data-analytics-listing]")?.dataset.analyticsListing;
    trackAnalytics("gallery_opened", listing ? { listing_public_id: listing } : {});
  };
  const active = approved[currentIndex];
  const swipeStart = (event: TouchEvent) => { touch.current = event.touches[0]?.clientX ?? null; };
  const swipeEnd = (event: TouchEvent) => {
    if (touch.current === null) return;
    const delta = (event.changedTouches[0]?.clientX ?? touch.current) - touch.current;
    touch.current = null;
    if (Math.abs(delta) > 40) setSelected(index => delta < 0 ? Math.min(count - 1, index + 1) : Math.max(0, index - 1));
  };
  const viewLabel = (index: number) => t({ nl: `Bekijk foto ${index + 1} van ${count}`, en: `View photo ${index + 1} of ${count}`, de: `Foto ${index + 1} von ${count} ansehen`, fr: `Voir la photo ${index + 1} sur ${count}` });
  const allLabel = t({ nl: `Bekijk alle ${count} foto’s`, en: `View all ${count} photos`, de: `Alle ${count} Fotos ansehen`, fr: `Voir les ${count} photos` });
  return <>
    <div className="ym-photo-hero">
      <button type="button" className="ym-photo-hero-image market-gallery-open" onClick={() => open(0)} aria-label={viewLabel(0)}>
        <img {...imageProps(approved[0], `${title} — ${photo} 1`, locale)} loading="eager" fetchPriority="high" sizes="100vw" />
      </button>
      <div className="ym-photo-hero-veil">{children}
        <button type="button" className="ym-photos-button" onClick={() => open(0)}><Images size={16} aria-hidden="true" />{allLabel}</button>
      </div>
    </div>
    {count > 1 && <div className="ym-strip-wrap"><div className="ym-strip" ref={strip} onScroll={event => { const node = event.currentTarget; const item = node.firstElementChild as HTMLElement | null; setVisible(Math.round(node.scrollLeft / Math.max(1, (item?.offsetWidth ?? node.clientWidth) + 10))); }} aria-label={t({ nl: "Foto’s", en: "Photos", de: "Fotos", fr: "Photos" })}>
      {approved.map((image, index) => <button key={image.asset_id} type="button" className="ym-strip-item" onClick={() => open(index)} aria-label={viewLabel(index)}>
        <img {...imageProps(image, `${title} — ${photo} ${index + 1}`, locale)} loading={index < 4 ? "eager" : "lazy"} sizes="(max-width: 680px) 80vw, 280px" />
      </button>)}
    </div><p className="ym-strip-count" aria-hidden="true">{Math.min(count, visible + 1)} / {count}</p></div>}
    <dialog ref={dialog} className="ym-lightbox market-lightbox" aria-label={t({ nl: `Foto’s van ${title}`, en: `Photos of ${title}`, de: `Fotos von ${title}`, fr: `Photos de ${title}` })} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="ym-lightbox-bar"><p aria-live="polite">{currentIndex + 1} / {count}</p><button type="button" className="ym-icon-button" autoFocus onClick={() => dialog.current?.close()} aria-label={t({ nl: "Sluiten", en: "Close", de: "Schließen", fr: "Fermer" })}><X size={20} aria-hidden="true" /></button></div>
      <div className="ym-lightbox-stage" onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
        <button type="button" className="ym-lightbox-nav" disabled={currentIndex === 0} onClick={() => setSelected(currentIndex - 1)} aria-label={t({ nl: "Vorige foto", en: "Previous photo", de: "Vorheriges Foto", fr: "Photo précédente" })}><ChevronLeft size={24} aria-hidden="true" /></button>
        <figure><img {...imageProps(active, `${title} — ${photo} ${currentIndex + 1}`, locale)} sizes="100vw" />{labelFor(active.caption_i18n, locale, "") && <figcaption>{labelFor(active.caption_i18n, locale, "")}</figcaption>}</figure>
        <button type="button" className="ym-lightbox-nav" disabled={currentIndex === count - 1} onClick={() => setSelected(currentIndex + 1)} aria-label={t({ nl: "Volgende foto", en: "Next photo", de: "Nächstes Foto", fr: "Photo suivante" })}><ChevronRight size={24} aria-hidden="true" /></button>
      </div>
      <div className="ym-lightbox-thumbs">{approved.map((image, index) => <button key={image.asset_id} type="button" aria-current={index === currentIndex ? "true" : undefined} onClick={() => setSelected(index)} aria-label={viewLabel(index)}><img {...imageProps(image, "", locale)} alt="" loading="lazy" sizes="96px" /></button>)}</div>
    </dialog>
  </>;
}
