"use client";

import { Select } from "./ui-select";
import {useUnsavedChanges} from "./unsaved-changes";
import {useRef, useState} from "react";
import {ContractAnnexes, type DraftAnnex} from "./contract-annexes";
import {api, errorMessage} from "../api-client";
import {contractLabel, contractText, type ContractDraftContext, type ContractDraftPreview, type ContractLocale} from "../contracts";

export function ContractSourceForm({context, locale, created, reload}: {context: ContractDraftContext; locale: ContractLocale; created: (id: string) => void; reload: () => void}) {
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty,locale==="nl");
  const [templateId, setTemplateId] = useState(context.defaults.template_version_id ?? "");
  const [amends, setAmends] = useState("");
  const [annexes, setAnnexes] = useState<DraftAnnex[]>([]);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{body: string; data: ContractDraftPreview}>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<string>();
  const lock = useRef(false);
  const requests = useRef(new Map<string, string>());
  const template = context.templates.find(item => item.template_version_id === templateId);
  const workflow = context.workflow_step;
  const compatible = (item: ContractDraftContext["templates"][number]) => (!workflow?.required_template_id || workflow.required_template_id === item.template_id) && (!workflow?.required_template_version_id || workflow.required_template_version_id === item.template_version_id) && (!workflow?.signer_roles || workflow.signer_roles.length === item.required_signer_roles.length && workflow.signer_roles.every(role => item.required_signer_roles.includes(role)));
  const signers = template?.required_signer_roles.map((role, index) => ({party_role: role, user_id: context.parties.find(party => party.party_role === role)?.user_id, order: template.signing_order === "parallel" ? 1 : index + 1}));
  const body = {template_version_id: templateId, locale: template?.locale, offer_version_id: context.accepted_offer?.offer_version_id, workflow_step_run_id: workflow?.workflow_step_run_id, expected_case_version: context.case.version, signers, annexes: annexes.map(({file_id, title}) => ({file_id, title})), submit_for_approval: false, ...(template?.type === "amendment" ? {amends_contract_id: amends} : {})};
  const serialized = JSON.stringify(body);
  const ready = !uploading && annexes.every(annex => annex.title.trim().length >= 2) && !!template && compatible(template) && !!signers?.length && signers.every(signer => signer.user_id) && (!["sale_agreement", "amendment"].includes(template.type) || !!context.accepted_offer) && (template.type !== "amendment" || !!amends);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  async function run(freeze: boolean) {
    if (lock.current || createdId || !ready || freeze && (!preview?.data.ready || preview.body !== serialized)) return;
    lock.current = true; setBusy(true); setError(undefined);
    try {
      const identity = (freeze ? "create:" : "preview:") + serialized;
      if (!requests.current.has(identity)) requests.current.set(identity, crypto.randomUUID());
      const path = `/cases/${context.case.id}/contracts`;
      if (freeze) {
        const {data} = await api<{id: string}>(path, {method: "POST", body, idempotencyKey: requests.current.get(identity)});
        setDirty(false);setCreatedId(data.id); created(data.id);
      } else {
        const {data} = await api<ContractDraftPreview>(path + "/preview", {method: "POST", body, idempotencyKey: requests.current.get(identity)});
        setPreview({body: serialized, data});
      }
    } catch (failure) {setError(failure); if (!freeze) setPreview(undefined);} finally {lock.current = false; setBusy(false);}
  }
  return <div className="contract-editor" onChange={()=>setDirty(true)}>
    <p>{t("Review case and workflow data before freezing the PDF. Addresses come from approved KYC records.", "Controleer dossier- en workflowgegevens voordat de PDF wordt vastgezet. Adressen komen uit goedgekeurde KYC-gegevens.", "Prüfen Sie Fall- und Workflowdaten vor dem Einfrieren des PDFs. Adressen stammen aus freigegebenen KYC-Daten.")}</p>
    <fieldset disabled={busy || !!createdId}><legend>{t("Draft sources", "Conceptbronnen", "Entwurfsquellen")}</legend>
      <label>{t("Published template", "Gepubliceerd sjabloon", "Veröffentlichte Vorlage")}<Select value={templateId} onChange={e => {setTemplateId(e.target.value); setPreview(undefined);}}><option value="">{t("Choose an approved template", "Kies een goedgekeurd sjabloon", "Freigegebene Vorlage wählen")}</option>{context.templates.filter(compatible).map(item => <option key={item.template_version_id} value={item.template_version_id}>{item.title} · V{item.version_number} · {item.locale}</option>)}</Select></label>
      {template && <p>{template.locale} · {contractLabel(template.signing_order, locale)} · {contractLabel(template.authentication_level, locale)} · {template.four_eyes && t("Independent approval required", "Onafhankelijke goedkeuring vereist", "Unabhängige Freigabe erforderlich")}</p>}
      <p>{t("Accepted offer", "Geaccepteerd bod", "Akzeptiertes Angebot")}: {context.accepted_offer ? <>V{context.accepted_offer.revision} · {new Intl.NumberFormat(locale, {style: "currency", currency: context.accepted_offer.currency}).format(context.accepted_offer.amount_minor / 100)}</> : t("No accepted offer", "Geen geaccepteerd bod", "Kein akzeptiertes Angebot")}</p>
      <p>{t("Workflow step", "Workflowstap", "Workflow-Schritt")}: {workflow ? workflow.label || t("Bound contract gate", "Gekoppelde contractstap", "Verknüpfter Vertragsschritt") : t("No bound step", "Geen gekoppelde stap", "Kein verknüpfter Schritt")}</p>
      {template?.type === "amendment" && <label>{t("Agreement to amend", "Te wijzigen overeenkomst", "Zu ändernder Vertrag")}<Select value={amends} onChange={e => setAmends(e.target.value)}><option value="">{t("Choose a completed agreement", "Kies een voltooide overeenkomst", "Abgeschlossenen Vertrag wählen")}</option>{context.amendable_contracts.map(item => <option key={item.id} value={item.id}>{contractLabel(item.type, locale)} · {item.completed_at ? new Date(item.completed_at).toLocaleDateString(locale) : ""} · {item.id}</option>)}</Select></label>}
    </fieldset>
    {template && <ol className="contract-signers">{template.required_signer_roles.map((role, index) => {const party = context.parties.find(item => item.party_role === role); return <li key={role}><strong>{template.signing_order === "parallel" ? 1 : index + 1}. {contractLabel(role, locale)} · {party?.display_name ?? t("Missing party", "Partij ontbreekt", "Partei fehlt")}</strong>{party && <><span>KYC: {contractLabel(party.kyc_status, locale)}</span><span>{t("Verified email", "Geverifieerd e-mailadres", "Verifizierte E-Mail")}: {party.email_verified ? "✓" : "—"} · {t("Address", "Adres", "Adresse")}: {party.verified_address ? "✓" : "—"} · {t("Phone", "Telefoon", "Telefon")}: {party.verified_phone ? "✓" : "—"}</span></>}</li>;})}</ol>}
    <ContractAnnexes locale={locale} items={annexes} update={setAnnexes} disabled={busy || !!createdId} uploading={setUploading} />
    {!ready && <p role="status">{t("Choose a compatible published template, ensure every required party and accepted offer is available, and select the original agreement for an amendment.", "Kies een passend gepubliceerd sjabloon, controleer alle vereiste partijen en het geaccepteerde bod en kies de oorspronkelijke overeenkomst voor een wijziging.", "Wählen Sie eine passende veröffentlichte Vorlage, prüfen Sie alle erforderlichen Parteien und das akzeptierte Angebot und wählen Sie bei einer Änderung den ursprünglichen Vertrag.")}</p>}
    {error != null && <p role="alert">{errorMessage(error)}</p>}
    <div className="workspace-actions"><button disabled={busy || uploading} onClick={reload}>{t("Reload case sources", "Dossierbronnen vernieuwen", "Fallquellen neu laden")}</button><button disabled={busy || !ready} onClick={() => void run(false)}>{t("Review source values", "Bronwaarden controleren", "Quellwerte prüfen")}</button></div>
    {preview?.body === serialized && <section aria-label={t("Source preview", "Bronvoorbeeld", "Quellvorschau")}><h4>{t("Values to freeze", "Vast te zetten waarden", "Einzufrierende Werte")}</h4><p className="contract-notice">DRAFT — NOT FOR SIGNATURE</p><dl>{Object.entries(preview.data.values).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value.formatted ?? value.value ?? "—")}<small>{value.source} · {value.source_id}</small></dd></div>)}</dl>{!preview.data.ready && <p role="alert">{t("Missing required data", "Vereiste gegevens ontbreken", "Erforderliche Daten fehlen")}: {preview.data.missing.join(", ")}</p>}<button disabled={busy || !preview.data.ready || !ready} onClick={() => void run(true)}>{t("Generate frozen draft PDF", "Vastgezet concept-PDF genereren", "Eingefrorenes Entwurfs-PDF erstellen")}</button></section>}
  </div>;
}
