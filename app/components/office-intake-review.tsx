"use client";

import { Select } from "./ui-select";
import { useState, type FormEvent } from "react";
import { ApiError, mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { DataValue, datetime, Feedback, Metrics, tr, useOfficeAction, type Locale } from "./ai-office";

type Intake = { version: number; status: string };
type Asset = { id: string; media_asset_id: string; kind: string };
type Field = { id: string; key: string; label_i18n: Record<string, string> };
type Schema = { fields: Field[] };
type Suggestion = {
  id: string; field_id: string; row_key: string | null; value: unknown; confidence: number | null;
  evidence: { id: string; type: string; observed_at?: string }[];
  blockers: string[]; review_status: string; reviews: { decision: string; corrected_value: unknown }[];
};

export function OfficeIntakeReview({ id, locale, onReviewed }: { id: string; locale: Locale; onReviewed: () => void }) {
  const t = tr(locale);
  const path = "/ai-intake-sessions/" + encodeURIComponent(id);
  const [selected, setSelected] = useState("");
  const intake = useApi<Intake>(path);
  const suggestions = useApi<Suggestion[]>(path + "/suggestions");
  const assets = useApi<Asset[]>(path + "/photos");
  const schema = useApi<Schema>(path + "/schema");
  const list = suggestions.result?.data;
  const field = new Map((schema.result?.data.fields ?? []).map(entry => [entry.id, entry.label_i18n[locale] ?? entry.key]));
  const name = (row: Suggestion) => (field.get(row.field_id) ?? row.field_id) + (row.row_key ? " · " + row.row_key : "");
  const reload = () => { intake.reload(); suggestions.reload(); assets.reload(); };
  const row = list?.find(item => item.id === selected);
  return <section className="office-detail">
    <h4>{t("Seller draft evidence", "Bronnen voor verkopersconcept")}</h4>
    <ApiState error={intake.error ?? suggestions.error ?? assets.error} retry={reload}>
      {intake.result && list && assets.result && (list.length ? <>
        <label>{t("Field to review", "Te beoordelen veld")}<Select value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">{t("Choose a field", "Kies een veld")}</option>
          {list.map(item => <option key={item.id} value={item.id}>{name(item)} · {item.review_status}</option>)}
        </Select></label>
        {row && <IntakeField key={row.id + ":" + intake.result.data.version} path={path} row={row} assets={assets.result.data}
          intake={intake.result.data} locale={locale} reload={reload} onReviewed={onReviewed} />}
      </> : <p>{t("There are no field suggestions.", "Er zijn geen veldvoorstellen.")}</p>)}
    </ApiState>
  </section>;
}

function IntakeField({ path, row, intake, assets, locale, reload, onReviewed }: {
  path: string; row: Suggestion; intake: Intake; assets: Asset[]; locale: Locale; reload: () => void; onReviewed: () => void;
}) {
  const t = tr(locale);
  const [decision, setDecision] = useState("accept");
  const action = useOfficeAction();
  const old = row.reviews.at(-1);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.perform(() => {
      let value: unknown;
      if (decision === "edit") {
        try { value = typeof row.value === "string" ? data.get("value") : JSON.parse(String(data.get("value"))); }
        catch { throw new ApiError(422, "INVALID_EVIDENCE", t("Enter a valid typed value.", "Voer een geldige getypeerde waarde in.")); }
      }
      return mutation(path + "/reviews/batch", "POST", { decisions: [{ suggestion_id: row.id, decision, reason: data.get("reason"), value }] }, intake.version);
    }, onReviewed);
  };
  return <>
    <div className="office-columns">
      <section><h4>{t("Original evidence", "Origineel bronmateriaal")}</h4>
        {row.evidence.length ? <ul>{row.evidence.map((ref, index) => {
          const asset = assets.find(item => item.id === ref.id || item.media_asset_id === ref.id);
          const source = asset ? "/api/v1" + path + "/photos/" + encodeURIComponent(asset.id) + "/download" : null;
          return <li key={index}>{ref.type}: {ref.id}{ref.observed_at && <> · {/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(ref.observed_at) ? ref.observed_at : datetime(ref.observed_at, locale)}</>}
            {source && <p><a href={source}>{t("Download original", "Origineel downloaden")}</a></p>}
          </li>;
        })}</ul> : <p>{t("No evidence supplied.", "Geen bronmateriaal opgegeven.")}</p>}
      </section>
      <section><h4>{t("Proposed value", "Voorgestelde waarde")}</h4>
        <Metrics entries={[[t("Suggested", "Voorgesteld"), <DataValue value={row.value} />],
          [t("Previous review", "Vorige beoordeling"), old ? <DataValue value={old.decision === "edit" ? old.corrected_value : old.decision === "accept" ? row.value : null} /> : "—"],
          [t("AI confidence", "AI-zekerheid"), row.confidence == null ? "—" : new Intl.NumberFormat(locale, { style: "percent" }).format(row.confidence)],
          [t("Intake version", "Intakeversie"), intake.version]]} />
        {row.blockers.length > 0 && <p>{t("Review blockers", "Beoordelingsblokkades")}: {row.blockers.join(", ")}</p>}
      </section>
    </div>
    {row.review_status === "pending" && intake.status === "review_ready" && <form className="office-fields" onSubmit={submit}>
      <label>{t("Decision", "Beslissing")}<Select value={decision} onChange={event => setDecision(event.target.value)}>
        <option value="accept">{t("Accept value", "Waarde accepteren")}</option>
        <option value="edit">{t("Correct value", "Waarde corrigeren")}</option>
        <option value="reject">{t("Reject value", "Waarde afwijzen")}</option>
      </Select></label>
      {decision === "edit" && <label>{typeof row.value === "string" ? t("Corrected value", "Gecorrigeerde waarde") : t("Corrected value (JSON)", "Gecorrigeerde waarde (JSON)")}
        <textarea name="value" required rows={2} defaultValue={typeof row.value === "string" ? row.value : JSON.stringify(row.value)} /></label>}
      <label>{t("Reason", "Reden")}<textarea name="reason" required rows={2} maxLength={500} /></label>
      <button disabled={action.busy}>{t("Save field decision", "Veldbeslissing opslaan")}</button>
    </form>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </>;
}
