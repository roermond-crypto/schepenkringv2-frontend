"use client";

import { Select } from "./ui-select";
import { useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { Feedback, tr, useOfficeAction, type Locale } from "./ai-office";

export function OfficeRunRecovery({ run, locale, reload }: { run: Record<string, unknown>; locale: Locale; reload: () => void }) {
  const t = tr(locale);
  const action = useOfficeAction();
  const [outcome, setOutcome] = useState("");
  const [queued, setQueued] = useState(false);
  const path = "/ai/runs/" + encodeURIComponent(String(run.id));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.perform(() => mutation("/admin" + path + "/reconcile", "POST", {
      outcome, reason: form.get("reason"),
      ...(outcome === "charged" ? { input_tokens: Number(form.get("input_tokens")), output_tokens: Number(form.get("output_tokens")) } : {}),
      ...(form.get("provider_request_id") ? { provider_request_id: form.get("provider_request_id") } : {}),
    }), reload);
  };
  if (run.status !== "uncertain" && !["not_accepted", "charged_no_output"].includes(String(run.status))) return null;
  return <div>
    {run.status === "uncertain" ? <details><summary>{t("Reconcile provider outcome", "Providerresultaat afstemmen")}</summary>
      <p>{String(run.id)} · {t("Attempts", "Pogingen")}: {String(run.attempts)} · {String(run.provider_request_id ?? "—")}</p>
      <p>{t("Check this attempt in the provider console. Settlement releases its reservation; retry is a separate action.", "Controleer deze poging in de providerconsole. Afstemming geeft de reservering vrij; opnieuw proberen is een aparte actie.")}</p>
      <form className="office-fields" onSubmit={submit}>
        <label>{t("Confirmed outcome", "Bevestigd resultaat")}<Select required value={outcome} onChange={event => setOutcome(event.target.value)}>
          <option value="">{t("Choose confirmed outcome", "Kies bevestigd resultaat")}</option>
          <option value="not_accepted">{t("Not accepted by provider", "Niet geaccepteerd door provider")}</option>
          <option value="charged">{t("Charged without usable output", "In rekening gebracht zonder bruikbare uitvoer")}</option>
        </Select></label>
        {outcome === "charged" && <>{["input_tokens", "output_tokens"].map(name => <label key={name}>{name === "input_tokens" ? t("Confirmed input tokens", "Bevestigde invoertokens") : t("Confirmed output tokens", "Bevestigde uitvoertokens")}
          <input name={name} type="number" min={0} max={10000000} step={1} required /></label>)}</>}
        <label>{t("Provider request ID", "Provideraanvraag-ID")}<input name="provider_request_id" maxLength={128} pattern="[A-Za-z0-9_.:-]+" /></label>
        <label>{t("Provider evidence and reason", "Providerbewijs en reden")}<textarea name="reason" minLength={10} maxLength={500} required /></label>
        <button disabled={action.busy}>{t("Settle reservation", "Reservering afhandelen")}</button>
      </form>
    </details> : !queued && Number(run.attempts) < 3 && !["intake.photo", "intake.extract"].includes(String(run.task_code)) && <button type="button" disabled={action.busy}
      onClick={() => void action.perform(() => mutation(path + "/retry", "POST", {}), () => setQueued(true))}>{t("Queue a retry", "Nieuwe poging inplannen")}</button>}
    {queued && <p role="status">{t("Retry queued.", "Nieuwe poging ingepland.")}</p>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </div>;
}
