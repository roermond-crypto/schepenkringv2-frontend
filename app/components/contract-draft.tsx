"use client";

import { Select } from "./ui-select";
import { useState } from "react";
import { contractText, type ContractLocale, type ContractDraftContext } from "../contracts";
import { ContractSourceForm } from "./contract-source-form";
import { useApi, ApiState } from "./api-state";
import { useSession } from "./session-workspace";

export function ContractDraft({locale, caseId, created, pageMode=false}: {locale: ContractLocale; caseId?: string; created: (id: string) => void; pageMode?: boolean}) {
  const [caseReference, setCaseReference] = useState(caseId ?? "");
  const [loaded, setLoaded] = useState(caseId ?? "");
  const state = useApi<ContractDraftContext>(loaded ? "/cases/" + encodeURIComponent(loaded) + "/contracts/context" : null);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  const context = state.result?.data;
  const content=<>
    {!caseId && <form className="workspace-actions" onSubmit={event => {event.preventDefault(); setLoaded(caseReference.trim());}}><label>{t("Case reference", "Dossier-ID", "Fallreferenz")}<input required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" value={caseReference} onChange={e => setCaseReference(e.target.value)} /></label><button>{t("Load verified case", "Geverifieerd dossier laden", "Verifizierten Fall laden")}</button></form>}
    {loaded && <ApiState error={state.error} retry={state.reload}>{context && <ContractSourceForm key={context.case.id + ":" + context.case.version} context={context} locale={locale} created={created} reload={state.reload} />}</ApiState>}
  </>;
  return pageMode ? <section className="workspace-panel">{content}</section> : <details><summary>{t("Generate a contract draft", "Contractconcept genereren", "Vertragsentwurf erstellen")}</summary>{content}</details>;
}

export function ContractWorkflowBinding({config, update, locale = "en"}: {config: Record<string, unknown>; update: (config: Record<string, unknown>) => void; locale?: string}) {
  const {account} = useSession();
  const permitted = account.capabilities.includes("contracts.template_manage");
  const templates = useApi<import("../contracts").ContractTemplate[]>(permitted ? "/contract-templates?status=active" : null);
  const selected = templates.result?.data.find(template => template.id === config.contract_template_id);
  const t = (en: string, nl: string, de: string) => contractText(locale as ContractLocale, en, nl, de);
  return <fieldset><legend>{t("Contract gate", "Contractstap", "Vertragsfreigabe")}</legend>{permitted ? <ApiState error={templates.error} retry={templates.reload}>{templates.result && <label>{t("Approved contract template", "Goedgekeurd contractsjabloon", "Freigegebene Vertragsvorlage")}<Select value={String(config.contract_template_id ?? "")} onChange={e => {const template = templates.result?.data.find(value => value.id === e.target.value); update({...config, contract_template_id: template?.id, contract_version_id: template?.active_version_id ?? undefined});}}><option value="">{t("Select a published template", "Kies een gepubliceerd sjabloon", "Veröffentlichte Vorlage wählen")}</option>{templates.result.data.filter(template => template.active_version_id).map(template => <option key={template.id} value={template.id}>{template.title} · {template.locale}</option>)}</Select></label>}</ApiState> : <label>{t("Approved template ID", "Goedgekeurd sjabloon-ID", "Freigegebene Vorlagen-ID")}<input value={String(config.contract_template_id ?? "")} onChange={e => update({...config, contract_template_id: e.target.value})} /></label>}
    <label>{t("Version policy", "Versiebeleid", "Versionsrichtlinie")}<Select value={config.contract_version_id ? "pinned" : "active"} onChange={e => update({...config, contract_version_id: e.target.value === "pinned" ? selected?.active_version_id ?? "" : undefined})}><option value="active">{t("Active approved version at issue", "Actieve goedgekeurde versie bij uitgifte", "Aktive freigegebene Version bei Ausstellung")}</option><option value="pinned">{t("Pinned published version", "Vastgezette gepubliceerde versie", "Festgelegte veröffentlichte Version")}</option></Select></label>
    <label>{t("Published version ID", "Gepubliceerde versie-ID", "Veröffentlichte Versions-ID")}<input disabled={!config.contract_version_id} value={String(config.contract_version_id ?? "")} onChange={e => update({...config, contract_version_id: e.target.value})} /></label>
    <p>{t("Signer order and approval follow the pinned legal template policy. Completion waits for provider verification and archived evidence.", "Ondertekenvolgorde en goedkeuring volgen het vastgezette juridische sjabloonbeleid. Voltooiing wacht op providerverificatie en gearchiveerd bewijs.", "Signierreihenfolge und Freigabe folgen der festgelegten rechtlichen Vorlagenrichtlinie. Der Abschluss wartet auf Anbieterprüfung und archivierte Nachweise.")}</p>
  </fieldset>;
}
