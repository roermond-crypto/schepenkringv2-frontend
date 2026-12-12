"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "../i18n";

const copy = {
  nl: { title: "Afmelden voor e-mailmeldingen", busy: "Bezig met afmelden…", done: "U ontvangt geen e-mailmeldingen meer voor deze zoekopdracht. Meldingen in uw account blijven ongewijzigd.", invalid: "Deze afmeldlink is ongeldig of onvolledig. Gebruik de link uit de meest recente e-mail, of zet de meldingen uit in uw account.", failed: "Afmelden is nu niet gelukt. Probeer het zo opnieuw.", retry: "Opnieuw proberen", account: "Naar mijn zoekopdrachten", home: "Naar de homepage" },
  en: { title: "Unsubscribe from email alerts", busy: "Unsubscribing…", done: "You will no longer receive email alerts for this search. Notifications in your account are unchanged.", invalid: "This unsubscribe link is invalid or incomplete. Use the link from the most recent email, or switch the alerts off in your account.", failed: "Unsubscribing did not work just now. Please try again shortly.", retry: "Try again", account: "Go to my searches", home: "Go to the home page" },
  de: { title: "E-Mail-Benachrichtigungen abbestellen", busy: "Abmeldung läuft…", done: "Sie erhalten für diese Suche keine E-Mail-Benachrichtigungen mehr. Benachrichtigungen in Ihrem Konto bleiben unverändert.", invalid: "Dieser Abmeldelink ist ungültig oder unvollständig. Verwenden Sie den Link aus der neuesten E-Mail oder schalten Sie die Benachrichtigungen in Ihrem Konto aus.", failed: "Die Abmeldung hat gerade nicht funktioniert. Bitte versuchen Sie es gleich erneut.", retry: "Erneut versuchen", account: "Zu meinen Suchen", home: "Zur Startseite" },
  fr: { title: "Se désabonner des alertes e-mail", busy: "Désabonnement en cours…", done: "Vous ne recevrez plus d’alertes e-mail pour cette recherche. Les notifications de votre compte restent inchangées.", invalid: "Ce lien de désabonnement est invalide ou incomplet. Utilisez le lien du dernier e-mail ou désactivez les alertes dans votre compte.", failed: "Le désabonnement n’a pas abouti. Réessayez dans un instant.", retry: "Réessayer", account: "Mes recherches", home: "Page d’accueil" },
} as const;

/** Signed one-click unsubscribe: POST /api/v1/public/saved-searches/{search}/unsubscribe?signature=… (no session/CSRF needed). */
export function SkUnsubscribe({ locale, search, signature }: { locale: Locale; search?: string; signature?: string }) {
  const c = copy[locale];
  const valid = !!search && /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/.test(search) && !!signature && signature.length <= 512;
  const [state, setState] = useState<"busy" | "done" | "invalid" | "failed">(valid ? "busy" : "invalid");
  const started = useRef(false);
  async function unsubscribe() {
    setState("busy");
    try {
      const response = await fetch(`/api/v1/public/saved-searches/${search}/unsubscribe?signature=${encodeURIComponent(signature!)}`, { method: "POST", headers: { Accept: "application/json" }, credentials: "omit" });
      setState(response.ok ? "done" : response.status === 403 || response.status === 404 || response.status === 422 ? "invalid" : "failed");
    } catch { setState("failed"); }
  }
  useEffect(() => { if (valid && !started.current) { started.current = true; void unsubscribe(); } });
  return <section className="sk-section-tight" style={{ paddingTop: 120 }}><div className="sk-wrap" style={{ maxWidth: 720 }}>
    <div className="sk-card" role={state === "busy" ? "status" : state === "done" ? "status" : "alert"} style={{ display: "flex", gap: 16 }}>
      {state === "done" ? <CheckCircle2 size={28} aria-hidden="true" /> : state !== "busy" ? <CircleAlert size={28} aria-hidden="true" /> : null}
      <div><h1 className="sk-h3">{c.title}</h1><p>{state === "busy" ? c.busy : c[state]}</p>
        <div className="sk-actions" style={{ marginTop: 16 }}>
          {state === "failed" && <button className="sk-btn sk-btn-navy" type="button" onClick={() => void unsubscribe()}>{c.retry}</button>}
          <Link className="sk-btn sk-btn-outline" href={`/${locale}/yachts`}>{c.account}</Link>
          <Link className="sk-link" href={`/${locale}`}>{c.home}</Link>
        </div>
      </div>
    </div>
  </div></section>;
}
