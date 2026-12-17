"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState } from "react";
import { api } from "../api-client";
import { rememberVideoPlayback, videoConsentState } from "../analytics-tracking";
import { videoLanguages, type VideoLocale } from "../video-studio";

const copy = {
  nl: { section: "Jachtvideo", title: "Bekijk dit jacht", language: "Videotaal", format: "Beeldformaat", failed: "De video is tijdelijk niet beschikbaar.", available: "Deze video is beschikbaar in", disclosure: "AI-gegenereerde stem; gecontroleerde advertentiegegevens.",
    aspects: { "16:9": "Breedbeeld (16:9)", "9:16": "Staand (9:16)", "1:1": "Vierkant (1:1)", "4:5": "Staand (4:5)" } as Record<string, string> },
  en: { section: "Yacht video", title: "Explore this yacht", language: "Video language", format: "Format", failed: "The video is temporarily unavailable.", available: "This video is available in", disclosure: "",
    aspects: { "16:9": "Widescreen (16:9)", "9:16": "Portrait (9:16)", "1:1": "Square (1:1)", "4:5": "Portrait (4:5)" } as Record<string, string> },
  de: { section: "Yachtvideo", title: "Diese Yacht entdecken", language: "Videosprache", format: "Bildformat", failed: "Das Video ist vorübergehend nicht verfügbar.", available: "Dieses Video ist verfügbar auf", disclosure: "KI-generierte Stimme; geprüfte Inseratsdaten.",
    aspects: { "16:9": "Breitbild (16:9)", "9:16": "Hochformat (9:16)", "1:1": "Quadratisch (1:1)", "4:5": "Hochformat (4:5)" } as Record<string, string> },
  fr: { section: "Vidéo du yacht", title: "Découvrez ce yacht", language: "Langue de la vidéo", format: "Format", failed: "La vidéo est temporairement indisponible.", available: "Cette vidéo est disponible en", disclosure: "Voix générée par IA ; données de l’annonce vérifiées.",
    aspects: { "16:9": "Grand écran (16:9)", "9:16": "Portrait (9:16)", "1:1": "Carré (1:1)", "4:5": "Portrait (4:5)" } as Record<string, string> },
};

type Variant = {id: string; locale: VideoLocale; aspect: string; url: string; vtt_url: string; cloudinary_url?: string | null};
type Manifest = {selected_locale: VideoLocale; fallback_used: boolean; available_locales: VideoLocale[]; narration_disclosure: string; variants: Variant[]};
type Milestone = "start" | "progress25" | "progress50" | "progress75" | "complete";
const milestones: [Milestone, number][] = [["progress25", .25], ["progress50", .5], ["progress75", .75]];

export function YachtVideoPlayer({slug, locale = "nl"}: {slug: string; locale?: VideoLocale}) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [language, setLanguage] = useState<VideoLocale>(locale);
  const [aspect, setAspect] = useState<string>();
  const [failed, setFailed] = useState(false);
  // Cloudinary delivery is preferred when offered; a failed signed download falls back to the local stream once.
  const [localOnly, setLocalOnly] = useState<Record<string, boolean>>({});
  const sent = useRef<Set<string>>(new Set());
  useEffect(() => {
    const controller = new AbortController();
    api<Manifest | null>(`/public/listings/${encodeURIComponent(slug)}/videos?locale=${locale}`, {signal: controller.signal}).then(({data}) => {if (!controller.signal.aborted) {setManifest(data); if (data) setLanguage(data.selected_locale);}}).catch(() => {if (!controller.signal.aborted) setManifest(null);});
    return () => controller.abort();
  }, [slug, locale]);
  const forLanguage = manifest?.variants.filter(item => item.locale === language) ?? [];
  const aspects = [...new Set(forLanguage.map(item => item.aspect))];
  // Portrait phones start with a portrait cut when one exists (the manifest only loads client-side); the visitor can always switch.
  const preferred = aspect ?? (manifest && window.matchMedia("(orientation: portrait) and (max-width: 720px)").matches ? "9:16" : "16:9");
  const variant = forLanguage.find(item => item.aspect === preferred) ?? forLanguage.find(item => item.aspect === "16:9") ?? forLanguage[0];
  // Media URLs must remain inside this listing's public, authenticated-by-publication delivery boundary.
  const safePath = (value: string | null | undefined) => {
    if (!value) return undefined;
    try {const url = new URL(value, "https://local.invalid"); const prefix = `/api/v1/public/listings/${encodeURIComponent(slug)}/videos/`; return url.origin === "https://local.invalid" && url.pathname.startsWith(prefix) && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(url.pathname.slice(prefix.length)) ? url.pathname + url.search : undefined;} catch {return undefined;}
  };
  if (!manifest || !variant || !safePath(variant.url)) return null;
  const text = copy[locale] ?? copy.en;
  const cloud = localOnly[variant.id] ? undefined : safePath(variant.cloudinary_url);
  const source = cloud ?? safePath(variant.url);
  // Client-reported milestones (not verified views): each is sent once per artifact with the visitor's current consent.
  const report = (event: Milestone) => {
    const key = variant.id + ":" + event;
    if (sent.current.has(key)) return;
    sent.current.add(key);
    const consent = videoConsentState();
    void api<{recorded: boolean; playback_id: string | null}>(`/public/listings/${encodeURIComponent(slug)}/videos/${variant.id}/events`, {method: "POST", body: {event_id: crypto.randomUUID(), event, consent}})
      .then(({data}) => {if (data.recorded && data.playback_id) rememberVideoPlayback(slug, data.playback_id); else if (consent !== "granted") rememberVideoPlayback(slug, null);})
      .catch(() => {sent.current.delete(key);});
  };
  return <section className="ym-section ym-video" aria-label={text.section}>
    <div className="ym-video-head"><p className="ym-section-kicker">{text.title}</p>
      <label>{text.language} <Select value={language} onChange={event => {setLanguage(event.target.value as VideoLocale); setFailed(false);}}>{manifest.available_locales.map(code => <option key={code} value={code}>{videoLanguages[code]}</option>)}</Select></label>
      {aspects.length > 1 && <label>{text.format} <Select value={variant.aspect} onChange={event => {setAspect(event.target.value); setFailed(false);}}>{aspects.map(value => <option key={value} value={value}>{text.aspects[value] ?? value}</option>)}</Select></label>}
    </div>
    <video key={variant.id + (cloud ? ":cloud" : ":local")} controls preload="none" playsInline src={source} data-aspect={variant.aspect}
      onPlay={() => report("start")}
      onTimeUpdate={event => {const {currentTime, duration} = event.currentTarget; if (duration > 0) for (const [name, share] of milestones) if (currentTime / duration >= share) report(name);}}
      onEnded={() => report("complete")}
      onError={() => {if (cloud) setLocalOnly(current => ({...current, [variant.id]: true})); else setFailed(true);}}>
      {safePath(variant.vtt_url) && <track key={language} kind="subtitles" src={safePath(variant.vtt_url)} srcLang={language} label={videoLanguages[language]} default/>}
    </video>
    {failed && <p role="alert">{text.failed}</p>}
    {manifest.fallback_used && language === manifest.selected_locale && <p className="ym-hint">{text.available} {videoLanguages[language]}.</p>}
    <p className="ym-hint">{text.disclosure || manifest.narration_disclosure}</p>
  </section>;
}
