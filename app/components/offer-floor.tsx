"use client";

import { useState, type FormEvent } from "react";
import { Banknote, Loader2 } from "lucide-react";
import { api, errorMessage } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { intlLocale, translator, type Locale } from "../i18n";

type Policy = { id: string; version: number; minimum_minor: number; currency: string; show_minimum_to_public: boolean; reason: string; created_at: string };

/**
 * Private minimum offer for a listing (listing staff only). Laravel rejects buyer offers below it before they reach the
 * seller side, so neither the seller nor the broker is notified of them. Every change is a new audited version.
 */
export function OfferFloor({ listingId, currency, locale }: { listingId: string; currency: string; locale: Locale }) {
  const t = translator(locale);
  const path = "/listings/" + encodeURIComponent(listingId) + "/offer-policy";
  const state = useApi<Policy | null>(path);
  const current = state.result?.data ?? null;
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [disclose, setDisclose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState("");
  const [saved, setSaved] = useState("");
  const money = (minor: number) => new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency, maximumFractionDigits: 0 }).format(minor / 100);
  const when = (value: string) => new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

  async function save(event: FormEvent) {
    event.preventDefault();
    setFault(""); setSaved("");
    const whole = Number(amount.replace(/[.\s]/g, "").replace(",", "."));
    if (!Number.isFinite(whole) || whole < 1) {
      setFault(t({ nl: "Vul een geldig minimumbedrag in.", en: "Enter a valid minimum amount.", de: "Geben Sie einen gültigen Mindestbetrag ein.", fr: "Saisissez un montant minimum valide." }));
      return;
    }
    setBusy(true);
    try {
      await api<Policy>(path, { method: "PUT", body: { minimum_minor: Math.round(whole * 100), currency, show_minimum_to_public: disclose, reason: reason.trim() }, version: current?.version ?? 0, idempotencyKey: crypto.randomUUID() });
      setAmount(""); setReason(""); setDisclose(false);
      setSaved(t({ nl: "Minimumbod opgeslagen.", en: "Minimum offer saved.", de: "Mindestangebot gespeichert.", fr: "Offre minimale enregistrée." }));
      state.reload();
    } catch (error) {
      setFault(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return <section className="ui-card offer-floor">
    <header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Banknote size={17} /></span><div className="ui-card-titles">
      <h2>{t({ nl: "Minimumbod", en: "Minimum offer", de: "Mindestangebot", fr: "Offre minimale" })}</h2>
      <p>{t({ nl: "Biedingen onder dit bedrag worden geweigerd en niet doorgestuurd naar verkoper of makelaar.", en: "Offers below this amount are refused and never forwarded to the seller or broker.", de: "Angebote unter diesem Betrag werden abgelehnt und nicht an Verkäufer oder Makler weitergeleitet.", fr: "Les offres inférieures à ce montant sont refusées et ne sont pas transmises au vendeur ni au courtier." })}</p>
    </div></header>
    <div className="ui-card-body">
      <ApiState error={state.error} retry={state.reload}>{state.result && <p className="offer-floor-current" role="status">{current
        ? <>{t({ nl: "Huidig minimum", en: "Current minimum", de: "Aktuelles Minimum", fr: "Minimum actuel" })}: <strong>{money(current.minimum_minor)}</strong> · {current.show_minimum_to_public ? t({ nl: "zichtbaar voor kopers", en: "shown to buyers", de: "für Käufer sichtbar", fr: "visible par les acheteurs" }) : t({ nl: "alleen intern", en: "internal only", de: "nur intern", fr: "interne uniquement" })} · {t({ nl: "versie", en: "version", de: "Version", fr: "version" })} {current.version} · {when(current.created_at)}<br /><small>{current.reason}</small></>
        : t({ nl: "Geen minimum ingesteld: elk bod gaat naar de makelaar.", en: "No minimum set: every offer goes to the broker.", de: "Kein Minimum festgelegt: Jedes Angebot geht an den Makler.", fr: "Aucun minimum : chaque offre est transmise au courtier." })}</p>}</ApiState>
      <form className="workspace-fields offer-floor-form" onSubmit={event => void save(event)}>
        <label>{t({ nl: "Nieuw minimumbedrag", en: "New minimum amount", de: "Neuer Mindestbetrag", fr: "Nouveau montant minimum" })} ({currency})
          <input name="minimum" inputMode="decimal" autoComplete="off" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="35000" /></label>
        <label>{t({ nl: "Reden", en: "Reason", de: "Grund", fr: "Motif" })}
          <input name="reason" required minLength={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <label className="offer-floor-check"><input type="checkbox" checked={disclose} onChange={event => setDisclose(event.target.checked)} />{t({ nl: "Minimum tonen aan kopers", en: "Show the minimum to buyers", de: "Minimum Käufern anzeigen", fr: "Afficher le minimum aux acheteurs" })}</label>
        <div className="ns-form-actions"><button className="ns-button ns-primary" type="submit" disabled={busy}>{busy && <Loader2 size={15} className="ns-spin" aria-hidden="true" />}{t({ nl: "Minimum opslaan", en: "Save minimum", de: "Minimum speichern", fr: "Enregistrer le minimum" })}</button></div>
        {fault && <p role="alert" className="ns-error">{fault}</p>}
        {saved && <p role="status" className="ns-notice">{saved}</p>}
      </form>
    </div>
  </section>;
}
