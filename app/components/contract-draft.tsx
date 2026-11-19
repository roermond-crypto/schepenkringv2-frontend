"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "../api-client";
import { contractText, type ContractLocale } from "../contracts";
import { useApi, ApiState } from "./api-state";
import { useSession } from "./session-workspace";

type Case = {id: string; version: number; buyer_id: number | null; seller_id: number | null; broker_id: number | null};
export function ContractDraft({locale, caseId, created}: {locale: ContractLocale; caseId?: string; created: (id: string) => void}) {
  const [caseReference, setCaseReference] = useState(caseId ?? "");
  const [loaded, setLoaded] = useState(caseId ?? "");
  const state = useApi<Case>(loaded ? "/cases/" + encodeURIComponent(loaded) : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const request = useRef<{body: string; key: string} | undefined>(undefined);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  const record = state.result?.data;
  return <details><summary>{t("Generate a contract draft", "Contractconcept genereren", "Vertragsentwurf erstellen")}</summary>
    {!caseId && <form className="workspace-actions" onSubmit={event => {event.preventDefault(); setLoaded(caseReference.trim());}}><label>{t("Case reference", "Dossier-ID", "Fallreferenz")}<input required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" value={caseReference} onChange={e => setCaseReference(e.target.value)} /></label><button>{t("Load verified case", "Geverifieerd dossier laden", "Verifizierten Fall laden")}</button></form>}
    {loaded && <ApiState error={state.error} retry={state.reload}>{record && <form key={record.id + record.version} className="contract-editor" onSubmit={event => {
      event.preventDefault(); if (lock.current) return;
      const form = new FormData(event.currentTarget);
      const signers = ["buyer", "seller", "broker"].filter(role => form.has(role)).map((role, index) => ({party_role: role, user_id: record[(role + "_id") as "buyer_id" | "seller_id" | "broker_id"], order: Number(form.get(role + "_order") || index + 1), ...(form.get(role + "_address") ? {address: String(form.get(role + "_address"))} : {})}));
      const body = {template_version_id: String(form.get("template")), offer_version_id: String(form.get("offer")) || undefined, locale: String(form.get("locale")), expected_case_version: record.version, signers, submit_for_approval: false, ...(form.get("workflow") ? {workflow_step_run_id: String(form.get("workflow"))} : {})};
      const serialized = JSON.stringify(body);
      if (request.current?.body !== serialized) request.current = {body: serialized, key: crypto.randomUUID()};
      lock.current = true; setBusy(true); setError("");
      api<{id: string}>("/cases/" + record.id + "/contracts", {method: "POST", body, idempotencyKey: request.current.key}).then(({data}) => created(data.id)).catch(failure => setError(errorMessage(failure))).finally(() => {lock.current = false; setBusy(false);});
    }}>
      <p>{t("Use the approved template and accepted offer revision references from this case's workflow. The server checks KYC, identity, price, version and required signer roles before freezing the PDF.", "Gebruik de goedgekeurde sjabloon- en geaccepteerde bodversie uit de dossierworkflow. De server controleert KYC, identiteit, prijs, versie en ondertekenaars voordat de PDF wordt vastgezet.", "Verwenden Sie die freigegebene Vorlage und akzeptierte Angebotsversion aus dem Fall-Workflow. Der Server prüft KYC, Identität, Preis, Version und Unterzeichner, bevor das PDF eingefroren wird.")}</p>
      <label>{t("Published template version ID", "Gepubliceerde sjabloonversie-ID", "ID der veröffentlichten Vorlagenversion")}<input name="template" required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>
      <label>{t("Accepted offer revision ID (purchase/amendment)", "Geaccepteerde bodversie-ID (koop/wijziging)", "Akzeptierte Angebotsversions-ID (Kauf/Änderung)")}<input name="offer" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>
      <label>{t("Workflow step run ID (when bound)", "Workflowstapuitvoering-ID (indien gekoppeld)", "Workflow-Schrittausführungs-ID (falls verknüpft)")}<input name="workflow" pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" /></label>
      <label>{t("Approved legal locale", "Goedgekeurde juridische taal", "Freigegebene Vertragssprache")}<select name="locale">{["nl-NL", "en-GB", "de-DE"].map(value => <option key={value}>{value}</option>)}</select></label>
      {["buyer", "seller", "broker"].map((role, index) => {const userId = record[(role + "_id") as "buyer_id" | "seller_id" | "broker_id"]; return <fieldset key={role} disabled={busy || !userId}><legend>{role} · {userId ?? "—"}</legend><label><input type="checkbox" name={role} defaultChecked={role !== "broker" && !!userId} />{t("Required signer", "Vereiste ondertekenaar", "Erforderlicher Unterzeichner")}</label><label>{t("Signing order", "Ondertekenvolgorde", "Signaturreihenfolge")}<input type="number" min={1} max={5} name={role + "_order"} defaultValue={index + 1} /></label>{role !== "broker" && <label>{t("Verified address, when required", "Geverifieerd adres, indien vereist", "Verifizierte Adresse, falls erforderlich")}<input name={role + "_address"} maxLength={500} /></label>}</fieldset>;})}
      {error && <p role="alert">{error}</p>}<button disabled={busy}>{t("Generate frozen draft PDF", "Vastgezet concept-PDF genereren", "Eingefrorenes Entwurfs-PDF erstellen")}</button>
    </form>}</ApiState>}
  </details>;
}

export function ContractWorkflowBinding({config, update}: {config: Record<string, unknown>; update: (config: Record<string, unknown>) => void}) {
  const {account} = useSession();
  const permitted = account.capabilities.includes("contracts.template_manage");
  const templates = useApi<import("../contracts").ContractTemplate[]>(permitted ? "/contract-templates?status=active" : null);
  const selected = templates.result?.data.find(template => template.id === config.contract_template_id);
  return <fieldset><legend>Contract gate</legend>{permitted ? <ApiState error={templates.error} retry={templates.reload}>{templates.result && <label>Approved contract template<select value={String(config.contract_template_id ?? "")} onChange={e => {const template = templates.result?.data.find(value => value.id === e.target.value); update({...config, contract_template_id: template?.id, contract_version_id: template?.active_version_id ?? undefined});}}><option value="">Select a published template</option>{templates.result.data.filter(template => template.active_version_id).map(template => <option key={template.id} value={template.id}>{template.title} · {template.locale}</option>)}</select></label>}</ApiState> : <label>Approved template ID<input value={String(config.contract_template_id ?? "")} onChange={e => update({...config, contract_template_id: e.target.value})} /></label>}
    <label>Version policy<select value={config.contract_version_id ? "pinned" : "active"} onChange={e => update({...config, contract_version_id: e.target.value === "pinned" ? selected?.active_version_id ?? "" : undefined})}><option value="active">Active approved version at issue</option><option value="pinned">Pinned published version</option></select></label>
    <label>Published version ID<input disabled={!config.contract_version_id} value={String(config.contract_version_id ?? "")} onChange={e => update({...config, contract_version_id: e.target.value})} /></label>
    <p>Signer order and approval follow the pinned legal template policy. Completion waits for provider verification and archived evidence.</p>
  </fieldset>;
}
