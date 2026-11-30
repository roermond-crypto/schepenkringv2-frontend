"use client";
import { useRef, useState } from "react";
import { imageProps, labelFor, type PublicImage } from "../marketplace";

export function MarketplaceGallery({ images, title }: { images: PublicImage[]; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(0);
  const approved = images.filter(image => imageProps(image, title).src);
  if (!approved.length) return <p className="market-state">Foto’s worden binnenkort toegevoegd.</p>;
  const currentIndex = Math.min(selected, approved.length - 1);
  const active = approved[currentIndex];
  return <>
    <div className="yacht-market-gallery">{approved.slice(0, 3).map((image, index) => <figure key={image.asset_id}>
      <button className="market-gallery-open" type="button" onClick={() => { setSelected(index); dialog.current?.showModal(); }} aria-label={`Bekijk foto ${index + 1} van ${approved.length}`}>
        <img {...imageProps(image, `${title} — foto ${index + 1}`)} loading={index ? "lazy" : "eager"} sizes={index ? "(max-width: 680px) 100vw, 33vw" : "(max-width: 680px) 100vw, 66vw"} />
        {index === 2 && approved.length > 3 && <span>Alle {approved.length} foto’s bekijken</span>}
      </button>{labelFor(image.caption_i18n, "nl", "") && <figcaption>{labelFor(image.caption_i18n, "nl", "")}</figcaption>}
    </figure>)}</div>
    <dialog ref={dialog} className="market-lightbox" aria-label={`Foto’s van ${title}`} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <button type="button" className="button button-outline" autoFocus onClick={() => dialog.current?.close()}>Sluiten</button>
      <img {...imageProps(active, `${title} — foto ${currentIndex + 1}`)} />
      <div className="yacht-market-actions"><button type="button" className="button button-outline" disabled={currentIndex === 0} onClick={() => setSelected(currentIndex - 1)}>Vorige foto</button><p aria-live="polite">{currentIndex + 1} / {approved.length}</p><button type="button" className="button button-outline" disabled={currentIndex === approved.length - 1} onClick={() => setSelected(currentIndex + 1)}>Volgende foto</button></div>
    </dialog>
  </>;
}
