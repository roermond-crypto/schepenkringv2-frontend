"use client";

import { useEffect, useState } from "react";
import { api } from "../api-client";
import { videoLanguages, type VideoLocale } from "../video-studio";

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
  return <section aria-label={locale === "nl" ? "Jachtvideo" : "Yacht video"} style={{margin: "28px 0", padding: 20, border: "1px solid #d3dfed", borderRadius: 12, background: "#f4f8fd"}}>
    <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 16}}><h2 style={{margin: 0}}>{locale === "nl" ? "Bekijk dit jacht" : "Explore this yacht"}</h2><label>{locale === "nl" ? "Videotaal" : "Video language"} <select value={language} onChange={event => {setLanguage(event.target.value as VideoLocale); setFailed(false);}}>{manifest.available_locales.map(code => <option key={code} value={code}>{videoLanguages[code]}</option>)}</select></label></div>
    <video key={variant.id} controls preload="none" style={{width: "100%", maxHeight: 620, background: "#10233c", borderRadius: 8}} src={safePath(variant.url)} onError={() => setFailed(true)}>
      {safePath(variant.vtt_url) && <track key={language} kind="subtitles" src={safePath(variant.vtt_url)} srcLang={language} label={videoLanguages[language]} default/>}
    </video>
    {failed && <p role="alert">{locale === "nl" ? "De video is tijdelijk niet beschikbaar." : "The video is temporarily unavailable."}</p>}
    {manifest.fallback_used && language === manifest.selected_locale && <p>{locale === "nl" ? "Deze video is beschikbaar in" : "This video is available in"} {videoLanguages[language]}.</p>}
    <p style={{fontSize: 13, color: "#526781"}}>{locale === "nl" ? "AI-gegenereerde stem; gecontroleerde advertentiegegevens." : manifest.narration_disclosure}</p>
  </section>;
}
