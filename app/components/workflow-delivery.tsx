"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import { useRef, useState } from "react";
import { api } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useLocale } from "./locale-context";
import { translate } from "../i18n";

type Delivery = { id: string; status: string; reason_code?: string; version: number; attempts: number; snapshot_checksum: string; can_retry: boolean };
export function DeliveryRecovery({ deliveryId }: {deliveryId?: string}) {
  const { account } = useSession();
  const locale = useLocale();
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const [input, setInput] = useState(deliveryId ?? "");
  const [selected, setSelected] = useState(deliveryId ?? "");
  const [outcome, setOutcome] = useState("accepted");
  const [reference, setReference] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const intent = useRef<{fingerprint: string; key: string} | null>(null);
  const state = useApi<Delivery>(selected ? `/email-deliveries/${encodeURIComponent(selected)}` : null);
  const delivery = state.result?.data;
  async function act(reconcile: boolean) {
    if (!delivery || state.error) return;
    setBusy(true); setError(undefined); setNotice("");
    try {
      const path = `/email-deliveries/${encodeURIComponent(selected)}/${reconcile ? "reconcile" : "retry"}`;
      const body = reconcile ? {outcome, attempt: delivery.attempts, snapshot_checksum: delivery.snapshot_checksum, provider_reference: reference, evidence, change_reason: reason} : {change_reason: reason};
      const fingerprint = JSON.stringify([path, body, delivery.version]);
      if (intent.current?.fingerprint !== fingerprint) intent.current = {fingerprint, key: crypto.randomUUID()};
      await api(path, {method: "POST", body, version: delivery.version, idempotencyKey: intent.current.key});
      intent.current = null;
      setNotice(reconcile ? t("Bewijs van de provider vastgelegd. Vernieuw de workflow om de voortgang te zien.", "Provider evidence recorded. Refresh the workflow to see its updated progress.", "Nachweis des Anbieters gespeichert. Aktualisieren Sie den Ablauf, um den Fortschritt zu sehen.", "Preuve du fournisseur enregistrée. Actualisez le parcours pour voir l’avancement.") : t("Nieuwe poging aangevraagd. Vernieuw om de verzendstatus te zien.", "Retry requested. Refresh to check delivery status.", "Neuer Versuch angefordert. Aktualisieren Sie, um den Versandstatus zu sehen.", "Nouvelle tentative demandée. Actualisez pour voir le statut d’envoi."));
      setReference(""); setEvidence(""); state.reload();
    } catch (failure) { setError(failure); state.reload(); }
    finally { setBusy(false); }
  }
  return <section className="flow-studio" aria-label={t("Herstel van e-mailverzending", "Email delivery recovery", "Wiederherstellung des E-Mail-Versands", "Reprise des envois d’e-mails")}><h3>{t("Herstel van e-mailverzending", "Email delivery recovery", "Wiederherstellung des E-Mail-Versands", "Reprise des envois d’e-mails")}</h3>{!deliveryId && <FilterPanel><form className="workspace-actions" onSubmit={e => {e.preventDefault(); setSelected(input.trim()); setNotice(""); setError(undefined);}}><label>{t("Verzend-ID", "Delivery ID", "Versand-ID", "ID d’envoi")}<input value={input} required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" onChange={e => setInput(e.target.value)} /></label><button>{t("Verzending opzoeken", "Look up delivery", "Versand suchen", "Rechercher l’envoi")}</button></form></FilterPanel>}
    {selected && <ApiState error={state.error} retry={state.reload}>{delivery && <><p role="status">{t("Verzending", "Delivery", "Versand", "Envoi")}: {delivery.status.replaceAll("_", " ")} {delivery.reason_code?.replaceAll("_", " ")}</p><p>{t("Poging", "Attempt", "Versuch", "Tentative")} {delivery.attempts} · {t("revisie", "revision", "Revision", "révision")} {delivery.version}</p><button type="button" onClick={state.reload}>{t("Verzending vernieuwen", "Refresh delivery", "Versand aktualisieren", "Actualiser l’envoi")}</button>
      {delivery.status === "uncertain" && (account.capabilities.includes("integrations.manage") ? <form onSubmit={e => {e.preventDefault(); void act(true);}}><fieldset disabled={busy || !!state.error}><legend>Reconcile provider acceptance</legend><p>Check provider records for this exact attempt before recording an outcome. An uncertain delivery cannot be retried until non-acceptance is confirmed.</p><label>Confirmed outcome<Select value={outcome} onChange={e => setOutcome(e.target.value)}><option value="accepted">Provider accepted the message</option><option value="not_accepted">Provider confirms non-acceptance</option></Select></label><label>Provider reference<input required minLength={3} maxLength={200} value={reference} onChange={e => setReference(e.target.value)} /></label><label>Provider evidence<textarea required minLength={20} maxLength={2000} value={evidence} onChange={e => setEvidence(e.target.value)} /></label><label>Recovery reason<input required minLength={10} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={busy}>Record confirmed outcome</button></fieldset></form> : <p>Provider acceptance is uncertain. An integrations administrator must check provider evidence before this message can be retried.</p>)}
      {delivery.can_retry && <form onSubmit={e => {e.preventDefault(); void act(false);}}><label>{t("Reden voor nieuwe poging", "Retry reason", "Grund für neuen Versuch", "Motif de la nouvelle tentative")}<input required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={busy || !!state.error}>{t("Bevestigd mislukte verzending opnieuw proberen", "Retry confirmed failed delivery", "Bestätigt fehlgeschlagenen Versand wiederholen", "Relancer l’envoi en échec confirmé")}</button></form>}
    </>}</ApiState>}{error != null && <ApiState error={error} />}{notice && <p role="status">{notice}</p>}
  </section>;
}
