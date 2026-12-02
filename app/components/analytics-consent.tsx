"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { consentedAttribution, captureConsentedCampaign, deniedConsent, initConsent, readConsent, resumeTracking, updateConsent, trackAnalytics, publicAnalyticsPath, consentKey } from "../analytics-tracking";
import { errorMessage } from "../api-client";
import "../analytics.css";

export function AnalyticsConsent() {
  const path = usePathname();
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [analytics, setAnalytics] = useState(false), [ads, setAds] = useState(false);
  const nl = path.startsWith("/nl"), de = path.startsWith("/de"), fr = path.startsWith("/fr");
  const t = (en: string, dutch: string, german: string, french?: string) => nl ? dutch : de ? german : fr && french ? french : en;
  useEffect(() => {
    initConsent();
    function sync() {
      const saved = readConsent();
      setAnalytics(saved.states.analytics_storage === "granted"); setAds(saved.states.ad_storage === "granted");
      if (saved.states.analytics_storage !== "granted" || saved.pending) window.gtag!("consent", "update", deniedConsent);
      else resumeTracking();
    }
    sync(); setReady(true);
    try { if (!localStorage.getItem(consentKey)) setOpen(true); } catch { setOpen(true); }
    const retry = () => { const saved = readConsent(); if (saved.pending) void updateConsent(saved.states).then(() => { setError(""); sync(); }).catch(failure => { setError(errorMessage(failure)); setOpen(true); }); };
    const storage = (event: StorageEvent) => { if (event.key === consentKey) { sync(); retry(); } };
    const syncError = (event: Event) => { setError(errorMessage((event as CustomEvent).detail)); setOpen(true); };
    retry(); window.addEventListener("storage", storage); window.addEventListener("online", retry);
    window.addEventListener("analytics-consent-error", syncError);
    return () => { window.removeEventListener("storage", storage); window.removeEventListener("online", retry); window.removeEventListener("analytics-consent-error", syncError); };
  }, []);
  useEffect(() => {
    let sentSession = "";
    const pageView = () => {
      resumeTracking();
      const receipt = readConsent();
      if (!consentedAttribution() || sentSession === receipt.session_id) return;
      sentSession = receipt.session_id ?? "";
      trackAnalytics("page_view", { page_location: location.origin + path, page_referrer: "", page_title: "Public website", language: path.split("/")[1] ?? "nl" });
    };
    captureConsentedCampaign();
    pageView();
    window.addEventListener("analytics-consent-change", pageView);
    return () => window.removeEventListener("analytics-consent-change", pageView);
  }, [path]);
  async function choose(allow: boolean, marketing: boolean) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await updateConsent({ analytics_storage: allow ? "granted" : "denied", ad_storage: marketing ? "granted" : "denied", ad_user_data: marketing ? "granted" : "denied", ad_personalization: marketing ? "granted" : "denied" });
      setAnalytics(allow); setAds(marketing); setOpen(false);
    } catch (failure) { setAnalytics(false); setAds(false); setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  if (!ready || !publicAnalyticsPath(path)) return null;
  return <aside className="analytics-consent" aria-label={t("Cookie preferences", "Cookievoorkeuren", "Cookie-Einstellungen", "Préférences cookies")}>
    {open ? <div className="analytics-consent-panel"><h2>{t("Your privacy choices", "Jouw privacykeuzes", "Ihre Datenschutzeinstellungen", "Vos choix de confidentialité")}</h2><p>{t("Essential cookies keep this site working. Optional analytics help us understand yacht interest. Marketing cookies are a separate choice.", "Noodzakelijke cookies houden de website werkend. Optionele analytics helpen ons de interesse in jachten te begrijpen. Marketingcookies kies je apart.", "Notwendige Cookies halten die Website funktionsfähig. Optionale Analysen helfen uns, das Interesse an Yachten zu verstehen. Marketing-Cookies wählen Sie separat.", "Les cookies essentiels assurent le fonctionnement du site. Les statistiques facultatives nous aident à comprendre l’intérêt pour les yachts. Les cookies marketing se choisissent séparément.")}</p>
      <label><input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)} />{t("Analytics", "Analytics", "Analysen", "Statistiques")}</label>
      <label><input type="checkbox" checked={ads} onChange={event => setAds(event.target.checked)} />{t("Marketing", "Marketing", "Marketing", "Marketing")}</label>
      <div className="analytics-actions"><button disabled={busy} onClick={() => void choose(false, false)}>{t("Reject optional", "Optioneel weigeren", "Optionale ablehnen", "Refuser les facultatifs")}</button><button disabled={busy} onClick={() => void choose(analytics, ads)}>{t("Save choices", "Keuzes opslaan", "Auswahl speichern", "Enregistrer mes choix")}</button><button disabled={busy} onClick={() => void choose(true, true)}>{t("Accept all", "Alles accepteren", "Alle akzeptieren", "Tout accepter")}</button></div>
      {error && <p role="alert">{error} {t("Tracking is paused. Retry saving to synchronize your choice and queued conversions.", "Tracking is gepauzeerd. Sla opnieuw op om je keuze en conversies te synchroniseren.", "Tracking ist pausiert. Speichern Sie erneut, um Ihre Auswahl und ausstehende Conversions zu synchronisieren.", "Le suivi est en pause. Enregistrez à nouveau pour synchroniser votre choix et les conversions en attente.")}</p>}
    </div> : <button className="analytics-privacy-button" onClick={() => { const saved = readConsent(); setAnalytics(saved.states.analytics_storage === "granted"); setAds(saved.states.ad_storage === "granted"); setOpen(true); }}>{t("Cookie preferences", "Cookievoorkeuren", "Cookie-Einstellungen", "Préférences cookies")}</button>}
  </aside>;
}
