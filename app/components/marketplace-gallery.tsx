"use client";
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { translator, type Locale } from "../i18n";
import { imageProps, labelFor, type PublicImage } from "../marketplace";

export function MarketplaceGallery({ images, title }: { images: PublicImage[]; title: string }) {
  const segment = usePathname()?.split("/")[1];
  const locale: Locale = segment === "en" || segment === "de" ? segment : "nl";
  const t = translator(locale);
  const photo = t({ nl: "foto", en: "photo", de: "Foto" });
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(0);
  const approved = images.filter(image => imageProps(image, title).src);
  if (!approved.length) return <p className="market-state">{t({ nl: "Foto’s worden binnenkort toegevoegd.", en: "Photos will be added soon.", de: "Fotos werden in Kürze hinzugefügt." })}</p>;
  const currentIndex = Math.min(selected, approved.length - 1);
  const active = approved[currentIndex];
  return <>
    <div className="yacht-market-gallery">{approved.slice(0, 3).map((image, index) => <figure key={image.asset_id}>
      <button className="market-gallery-open" type="button" onClick={() => { setSelected(index); dialog.current?.showModal(); }} aria-label={t({ nl: `Bekijk foto ${index + 1} van ${approved.length}`, en: `View photo ${index + 1} of ${approved.length}`, de: `Foto ${index + 1} von ${approved.length} ansehen` })}>
        <img {...imageProps(image, `${title} — ${photo} ${index + 1}`)} loading={index ? "lazy" : "eager"} sizes={index ? "(max-width: 680px) 100vw, 33vw" : "(max-width: 680px) 100vw, 66vw"} />
        {index === 2 && approved.length > 3 && <span>{t({ nl: `Alle ${approved.length} foto’s bekijken`, en: `View all ${approved.length} photos`, de: `Alle ${approved.length} Fotos ansehen` })}</span>}
      </button>{labelFor(image.caption_i18n, locale, "") && <figcaption>{labelFor(image.caption_i18n, locale, "")}</figcaption>}
    </figure>)}</div>
    <dialog ref={dialog} className="market-lightbox" aria-label={t({ nl: `Foto’s van ${title}`, en: `Photos of ${title}`, de: `Fotos von ${title}` })} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <button type="button" className="button button-outline" autoFocus onClick={() => dialog.current?.close()}>{t({ nl: "Sluiten", en: "Close", de: "Schließen" })}</button>
      <img {...imageProps(active, `${title} — ${photo} ${currentIndex + 1}`)} />
      <div className="yacht-market-actions"><button type="button" className="button button-outline" disabled={currentIndex === 0} onClick={() => setSelected(currentIndex - 1)}>{t({ nl: "Vorige foto", en: "Previous photo", de: "Vorheriges Foto" })}</button><p aria-live="polite">{currentIndex + 1} / {approved.length}</p><button type="button" className="button button-outline" disabled={currentIndex === approved.length - 1} onClick={() => setSelected(currentIndex + 1)}>{t({ nl: "Volgende foto", en: "Next photo", de: "Nächstes Foto" })}</button></div>
    </dialog>
  </>;
}
