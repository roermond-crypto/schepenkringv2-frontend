"use client";

import { Select } from "./ui-select";
import { useEffect, useState } from "react";
import { api } from "../api-client";
import { videoLanguages, type VideoLocale } from "../video-studio";

const copy = {
  nl: { section: "Jachtvideo", title: "Bekijk dit jacht", language: "Videotaal", failed: "De video is tijdelijk niet beschikbaar.", available: "Deze video is beschikbaar in", disclosure: "AI-gegenereerde stem; gecontroleerde advertentiegegevens." },
  en: { section: "Yacht video", title: "Explore this yacht", language: "Video language", failed: "The video is temporarily unavailable.", available: "This video is available in", disclosure: "" },
  de: { section: "Yachtvideo", title: "Diese Yacht entdecken", language: "Videosprache", failed: "Das Video ist vorübergehend nicht verfügbar.", available: "Dieses Video ist verfügbar auf", disclosure: "" },
  fr: { section: "Vidéo du yacht", title: "Découvrez ce yacht", language: "Langue de la vidéo", failed: "La vidéo est temporairement indisponible.", available: "Cette vidéo est disponible en", disclosure: "" },
};

type Manifest = {selected_locale: VideoLocale; fallback_used: boolean; available_locales: VideoLocale[]; narration_disclosure: string; variants: {id: string; locale: VideoLocale; aspect: string; url: string; vtt_url: string}[]};
export function YachtVideoPlayer({slug, locale = "nl"}: {slug: string; locale?: VideoLocale}) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [language, setLanguage] = useState<VideoLocale>(locale);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<Manifest | null>(`/public/listings/${encodeURIComponent(slug)}/videos?locale=${locale}`, {signal: controller.signal}).then(({data}) => {if (!controller.signal.aborted) {setManifest(data); if (data) setLanguage(data.selected_locale);}}).catch(() => {if (!controller.signal.aborted) setManifest(null);});
    return () => controller.abort();
  }, [slug, locale]);
  const variant = manifest?.variants.find(item => item.locale === language && item.aspect === "16:9") ?? manifest?.variants.find(item => item.locale === language);
  // Media URLs must remain inside this listing's public, authenticated-by-publication delivery boundary.
  const safePath = (value: string) => {
    try {const url = new URL(value, "https://local.invalid"); const prefix = `/api/v1/public/listings/${encodeURIComponent(slug)}/videos/`; return url.pathname.startsWith(prefix) && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(url.pathname.slice(prefix.length)) ? url.pathname + url.search : undefined;} catch {return undefined;}
  };
  if (!manifest || !variant || !safePath(variant.url)) return null;
  const text = copy[locale] ?? copy.en;
  return <section className="ym-section ym-video" aria-label={text.section}>
    <div className="ym-video-head"><p className="ym-section-kicker">{text.title}</p><label>{text.language} <Select value={language} onChange={event => {setLanguage(event.target.value as VideoLocale); setFailed(false);}}>{manifest.available_locales.map(code => <option key={code} value={code}>{videoLanguages[code]}</option>)}</Select></label></div>
    <video key={variant.id} controls preload="none" src={safePath(variant.url)} onError={() => setFailed(true)}>
      {safePath(variant.vtt_url) && <track key={language} kind="subtitles" src={safePath(variant.vtt_url)} srcLang={language} label={videoLanguages[language]} default/>}
    </video>
    {failed && <p role="alert">{text.failed}</p>}
    {manifest.fallback_used && language === manifest.selected_locale && <p className="ym-hint">{text.available} {videoLanguages[language]}.</p>}
    <p className="ym-hint">{text.disclosure || manifest.narration_disclosure}</p>
  </section>;
}
