"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, mutation } from "../api-client";
import { contractLabel, contractText, contractTypes, type ContractBlock, type ContractLocale, type ContractTemplate, type ContractVariable, type ContractVersion as ContractTemplateVersion } from "../contracts";
import { ApiState, useApi } from "./api-state";
import { StructuredDocumentEditor } from "./cms-sections";
import { useSession } from "./session-workspace";

export function ContractTemplates({locale, type, legalLocale, review}: {locale: ContractLocale; type: string; legalLocale: string; review: boolean}) {
  const {account} = useSession();
  const locationId = account.active_context.scope_type === "location" ? account.active_context.scope_id : null;
  const query = new URLSearchParams();
  if (type) query.set("type", type);
  if (legalLocale) query.set("locale", legalLocale);
  const list = useApi<ContractTemplate[]>("/contract-templates?" + query);
  const [selected, setSelected] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  return <>
    <details><summary>{t("New legal template", "Nieuw juridisch sjabloon", "Neue rechtliche Vorlage")}</summary><form className="workspace-fields" onSubmit={async e => {
      e.preventDefault(); if (busy) return; const form = new FormData(e.currentTarget); setBusy(true); setError("");
      try {const {data} = await mutation<ContractTemplate>("/contract-templates", "POST", {title: form.get("title"), type: locationId ? "marina_agreement" : form.get("type"), locale: form.get("locale"), ...(locationId ? {location_id: locationId} : {})}); list.reload(); setSelected(data.id);} catch (failure) {setError(errorMessage(failure));} finally {setBusy(false);}
    }}><label>{t("Title", "Titel", "Titel")}<input name="title" required maxLength={191} /></label><label>Type<select name="type">{(locationId ? ["marina_agreement"] : contractTypes).map(value => <option key={value}>{value}</option>)}</select></label><label>{t("Approved legal language", "Goedgekeurde juridische taal", "Freigegebene Vertragssprache")}<select name="locale">{["nl-NL", "en-GB", "de-DE"].map(value => <option key={value}>{value}</option>)}</select></label><button disabled={busy}>{t("Create template", "Sjabloon aanmaken", "Vorlage erstellen")}</button></form></details>
    {error && <p role="alert">{error}</p>}
    <ApiState error={list.error} retry={list.reload}>{list.result && <div className="contract-grid">{list.result.data.length ? list.result.data.map(template => <button className="contract-card" type="button" key={template.id} aria-pressed={selected === template.id} onClick={() => setSelected(template.id)}><strong>{template.title}</strong><span>{template.locale} · {template.type.replaceAll("_", " ")}</span><small>{template.active_version_id ? t("Published version available", "Gepubliceerde versie beschikbaar", "Veröffentlichte Version verfügbar") : t("No published version", "Geen gepubliceerde versie", "Keine veröffentlichte Version")}</small></button>) : <p>{t("No templates found.", "Geen sjablonen gevonden.", "Keine Vorlagen gefunden.")}</p>}</div>}</ApiState>
    {selected && <TemplateVersions key={selected} id={selected} locale={locale} review={review} refresh={list.reload} />}
  </>;
}

function TemplateVersions({id, locale, review, refresh}: {id: string; locale: ContractLocale; review: boolean; refresh: () => void}) {
  const list = useApi<ContractTemplateVersion[]>("/contract-templates/" + id + "/versions");
  const [selected, setSelected] = useState<string>();
  const [create, setCreate] = useState(false);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  const versions = list.result?.data.filter(version => !review || ["legal_review", "approved"].includes(version.status));
  return <section className="workspace-panel"><h3>{t("Template versions", "Sjabloonversies", "Vorlagenversionen")}</h3><button onClick={() => {setSelected(undefined); setCreate(true);}}>{t("New draft version", "Nieuwe conceptversie", "Neue Entwurfsversion")}</button>
    <ApiState error={list.error} retry={list.reload}>{versions && <div className="workspace-actions">{versions.length ? versions.map(version => <button key={version.id} aria-pressed={selected === version.id} onClick={() => {setSelected(version.id); setCreate(false);}}>V{version.version_number} · {contractLabel(version.status, locale)}</button>) : <p>{t("No versions in this view.", "Geen versies in deze weergave.", "Keine Versionen in dieser Ansicht.")}</p>}</div>}</ApiState>
    {(selected || create) && <VersionEditor key={selected ?? "new"} templateId={id} id={selected} locale={locale} saved={versionId => {setSelected(versionId); setCreate(false); list.reload(); refresh();}} />}
  </section>;
}

function VersionEditor({templateId, id, locale, saved}: {templateId: string; id?: string; locale: ContractLocale; saved: (id: string) => void}) {
  const {account} = useSession();
  const state = useApi<ContractTemplateVersion>(id ? "/contract-template-versions/" + id : null);
  const catalog = useApi<ContractVariable[]>("/contract-variable-catalog");
  const [copy, setCopy] = useState(false);
  const [document, setDocument] = useState<ContractBlock[]>([]);
  const [layout, setLayout] = useState<NonNullable<ContractTemplateVersion["layout"]>>({page_numbers: true, margin_mm: 20});
  const [source, setSource] = useState("");
  const [roles, setRoles] = useState<string[]>(["buyer", "seller"]);
  const [variables, setVariables] = useState<{key: string; required: boolean}[]>([]);
  const [policy, setPolicy] = useState({order: "sequential", authentication_level: "email", four_eyes: true, expires_days: 30});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [preview, setPreview] = useState<string>();
  const [compare, setCompare] = useState<ContractTemplateVersion>();
  const [compareId, setCompareId] = useState("");
  const versions = useApi<ContractTemplateVersion[]>("/contract-templates/" + templateId + "/versions");
  const version = state.result?.data;
  const editable = !id || copy;
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  useEffect(() => {
    if (!version) return;
    setDocument(version.document ?? []); setLayout(version.layout ?? {}); setSource(version.source_reference); setRoles(version.required_signer_roles); setVariables(version.variables); setPolicy(version.signature_policy as typeof policy);
  }, [version]);
  useEffect(() => () => {if (preview) URL.revokeObjectURL(preview);}, [preview]);
  async function run(work: () => Promise<void>) {
    if (lock.current) return; lock.current = true; setBusy(true); setError("");
    try {await work();} catch (failure) {setError(errorMessage(failure));} finally {lock.current = false; setBusy(false);}
  }
  async function transition(action: string) {if (id) await run(async () => {await mutation("/contract-template-versions/" + id + "/" + action, "POST", {}); state.reload(); saved(id);});}
  return <div className="contract-editor">
    {id && <ApiState error={state.error} retry={state.reload}>{version && <p>V{version.version_number} · {contractLabel(version.status, locale)} · SHA-256 <code>{version.sha256}</code></p>}</ApiState>}
    {error && <p role="alert">{error}</p>}
    {(!id || version) && <>
      <p>{t("Use legal-owner supplied text. Every save creates a new draft; existing versions and issued documents retain their original content.", "Gebruik tekst van de juridisch eigenaar. Opslaan maakt een nieuw concept; bestaande versies en uitgegeven documenten behouden hun originele inhoud.", "Verwenden Sie vom Rechtsverantwortlichen bereitgestellten Text. Speichern erstellt einen neuen Entwurf; bestehende Versionen und ausgestellte Dokumente behalten ihren ursprünglichen Inhalt.")}</p>
      <fieldset disabled={!editable || busy}><legend>{t("Legal document", "Juridisch document", "Rechtliches Dokument")}</legend>
        <label>{t("Legal source reference", "Juridische bronverwijzing", "Rechtliche Quellenreferenz")}<input value={source} maxLength={255} onChange={e => setSource(e.target.value)} required /></label>
        <StructuredDocumentEditor blocks={document} update={setDocument} locale={locale} tokens={catalog.result?.data ?? []} />
        <h4>{t("Required signers", "Vereiste ondertekenaars", "Erforderliche Unterzeichner")}</h4><div className="workspace-actions">{["buyer", "seller", "broker", "marina", "witness"].map(role => <label key={role}><input type="checkbox" checked={roles.includes(role)} onChange={e => setRoles(e.target.checked ? [...roles, role] : roles.filter(value => value !== role))} />{role}</label>)}</div>
        <label>{t("Signing order", "Ondertekenvolgorde", "Signierreihenfolge")}<select value={policy.order} onChange={e => setPolicy({...policy, order: e.target.value})}><option value="sequential">Sequential</option><option value="parallel">Parallel</option></select></label>
        <label>{t("Authentication", "Authenticatie", "Authentifizierung")}<select value={policy.authentication_level} onChange={e => setPolicy({...policy, authentication_level: e.target.value})}>{["email", "sms", "id_verification"].map(value => <option key={value}>{value}</option>)}</select></label>
        <label><input type="checkbox" checked={policy.four_eyes} onChange={e => setPolicy({...policy, four_eyes: e.target.checked})} />{t("Independent approval required", "Onafhankelijke goedkeuring vereist", "Unabhängige Freigabe erforderlich")}</label>
        <label>{t("Expires after days", "Verloopt na dagen", "Läuft nach Tagen ab")}<input type="number" min={1} max={120} value={policy.expires_days} onChange={e => setPolicy({...policy, expires_days: Number(e.target.value)})} /></label>
        <h4>{t("Allowlisted variables and provenance", "Toegestane variabelen en herkomst", "Zugelassene Variablen und Herkunft")}</h4>
        <ApiState error={catalog.error} retry={catalog.reload}>{catalog.result && catalog.result.data.map(token => <div key={token.key}><label><input type="checkbox" checked={variables.some(value => value.key === token.key)} onChange={e => setVariables(e.target.checked ? [...variables, {key: token.key, required: true}] : variables.filter(value => value.key !== token.key))} />{token.key} · {token.type} · {token.source}</label>{variables.some(value => value.key === token.key) && <label><input type="checkbox" checked={variables.find(value => value.key === token.key)?.required ?? true} onChange={e => setVariables(variables.map(value => value.key === token.key ? {...value, required: e.target.checked} : value))} />{t("Required", "Vereist", "Erforderlich")}</label>}</div>)}</ApiState>
        <h4>A4</h4><label>{t("Letterhead", "Briefhoofd", "Briefkopf")}<input value={layout.letterhead ?? ""} onChange={e => setLayout({...layout, letterhead: e.target.value})} /></label><label>{t("Footer", "Voettekst", "Fußzeile")}<input value={layout.footer ?? ""} onChange={e => setLayout({...layout, footer: e.target.value})} /></label><label>{t("Private media logo asset ID", "Logo-ID uit privémedia", "Logo-ID aus privaten Medien")}<input value={layout.logo_asset_id ?? ""} onChange={e => setLayout({...layout, logo_asset_id: e.target.value || null})} /></label><label>{t("Margins (mm)", "Marges (mm)", "Ränder (mm)")}<input type="number" min={10} max={40} value={layout.margin_mm ?? 20} onChange={e => setLayout({...layout, margin_mm: Number(e.target.value)})} /></label><label><input type="checkbox" checked={layout.page_numbers ?? true} onChange={e => setLayout({...layout, page_numbers: e.target.checked})} />{t("Page numbers", "Paginanummers", "Seitenzahlen")}</label>
      </fieldset>
      <div className="workspace-actions">{editable ? <button disabled={busy || !source.trim() || !document.length || !roles.length} onClick={() => void run(async () => {const {data} = await mutation<ContractTemplateVersion>("/contract-templates/" + templateId + "/versions", "POST", {document, layout, variables: variables.map(({key, required}) => ({key, required})), required_signer_roles: roles, signature_policy: policy, source_reference: source}); saved(data.id);})}>{t("Save new draft", "Nieuw concept opslaan", "Neuen Entwurf speichern")}</button> : <button disabled={busy} onClick={() => {setCopy(true); setPreview(undefined);}}>{t("Revise as new draft", "Herzien als nieuw concept", "Als neuen Entwurf überarbeiten")}</button>}
        {id && !copy && <button disabled={busy} onClick={() => void run(async () => {const {data} = await mutation<{pdf_base64: string}>("/contract-template-versions/" + id + "/preview", "POST", {}); const bytes = Uint8Array.from(atob(data.pdf_base64), c => c.charCodeAt(0)); setPreview(URL.createObjectURL(new Blob([bytes], {type: "application/pdf"})));})}>{t("Preview draft PDF", "Concept-PDF bekijken", "Entwurfs-PDF ansehen")}</button>}
        {!copy && version?.status === "draft" && <button disabled={busy} onClick={() => void transition("submit-review")}>{t("Submit for legal review", "Juridische beoordeling aanvragen", "Zur rechtlichen Prüfung einreichen")}</button>}
        {!copy && version?.status === "legal_review" && account.capabilities.includes("contracts.template_approve") && <button disabled={busy} onClick={() => void transition("approve")}>{t("Approve legal text", "Juridische tekst goedkeuren", "Rechtlichen Text freigeben")}</button>}
        {!copy && version?.status === "approved" && account.capabilities.includes("contracts.template_publish") && <button disabled={busy} onClick={() => void transition("publish")}>{t("Publish version", "Versie publiceren", "Version veröffentlichen")}</button>}
      </div>
      {preview && <><p className="contract-notice">DRAFT — NOT FOR SIGNATURE</p><iframe title={t("Watermarked A4 PDF preview", "A4 PDF-voorbeeld met watermerk", "A4-PDF-Vorschau mit Wasserzeichen")} src={preview} /></>}
      {id && <details><summary>{t("Compare revisions", "Revisies vergelijken", "Revisionen vergleichen")}</summary><label>{t("Previous version", "Vorige versie", "Vorherige Version")}<select value={compareId} onChange={e => {setCompareId(e.target.value); setCompare(undefined);}}><option value="">—</option>{versions.result?.data.filter(value => value.id !== id).map(value => <option key={value.id} value={value.id}>V{value.version_number}</option>)}</select></label><button disabled={!compareId || busy} onClick={() => void run(async () => setCompare((await api<ContractTemplateVersion>("/contract-template-versions/" + compareId)).data))}>{t("Compare", "Vergelijken", "Vergleichen")}</button>{compare && <div className="contract-grid"><div><h4>V{compare.version_number}</h4><pre>{JSON.stringify({document: compare.document, layout: compare.layout, variables: compare.variables, roles: compare.required_signer_roles, policy: compare.signature_policy}, null, 2)}</pre></div><div><h4>V{version?.version_number}</h4><pre>{JSON.stringify({document, layout, variables, roles, policy}, null, 2)}</pre></div></div>}</details>}
    </>}
  </div>;
}
