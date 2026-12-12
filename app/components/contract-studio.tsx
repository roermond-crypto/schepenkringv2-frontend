"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import { useSearchParams } from "next/navigation";
import { api, errorMessage, signedApiPath } from "../api-client";
import { contractLabel, contractText, contractTypes, type Contract, type ContractLocale } from "../contracts";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { ContractTemplates } from "./contract-templates";
import { ContractDraft } from "./contract-draft";
import { ContractProviderHealth } from "./contract-provider-health";
import "../contracts.css";

export function ContractStudio({locale: initialLocale = "en", personal = false, caseId}: {locale?: ContractLocale; personal?: boolean; caseId?: string}) {
  const {account, revision} = useSession();
  const linkedCase = useSearchParams().get("case");
  const selectedCase = caseId ?? (!personal && linkedCase && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(linkedCase) ? linkedCase : undefined);
  return <ContractWorkspace key={revision + ":" + account.active_context.scope_type + ":" + account.active_context.scope_id + ":" + selectedCase} locale={initialLocale} personal={personal} caseId={selectedCase} />;
}

function ContractWorkspace({locale: initialLocale, personal, caseId}: {locale: ContractLocale; personal: boolean; caseId?: string}) {
  const {account} = useSession();
  const [locale, setLocale] = useState(initialLocale);
  const [tab, setTab] = useState("sent");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [legalLocale, setLegalLocale] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const linked = useSearchParams().get("contract");
  const route=useResourcePage("contracts");
  const selected=(route.id==="templates"?undefined:route.id) ?? (linked && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(linked) ? linked : null);
  const setSelected=(value:string|null)=>{if(value)route.open(value);};
  const can = (cap: string) => account.capabilities.includes("contracts." + cap);
  const templates = !personal && !caseId && ["templates", "versions", "review"].includes(tab);
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  const activeTab = personal || caseId ? "all" : tab;
  const allowedStatuses = activeTab === "drafts" ? ["draft", "awaiting_internal_approval", "approved"] : activeTab === "completed" ? ["completed"] : activeTab === "sent" ? ["issuing", "sent", "partially_signed", "verification_pending"] : activeTab === "issues" ? ["failed", "declined", "expired", "voided"] : ["draft", "awaiting_internal_approval", "approved", "issuing", "sent", "partially_signed", "verification_pending", "completed", "declined", "voided", "expired", "failed"];
  const filterStatus = status;
  if (!templates) params.set("tab", activeTab);
  if (legalLocale) params.set("locale", legalLocale);
  if (filterStatus) params.set("status", filterStatus);
  if (cursor) params.set("cursor", cursor);
  if (account.active_context.scope_id && ["location", "organization"].includes(account.active_context.scope_type)) params.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const path = caseId ? "/cases/" + encodeURIComponent(caseId) + "/contracts" : "/contracts?" + params;
  const list = useApi<Contract[]>(!templates && can("view") ? path : null);
  const t = (en: string, nl: string, de: string, fr?: string) => contractText(locale, en, nl, de, fr);
  const rows = caseId ? list.result?.data.filter(row => (!type || row.type === type) && (!filterStatus || row.status === filterStatus) && (!legalLocale || row.locale === legalLocale)) : list.result?.data;
  if(route.id==="templates")return <ResourcePage title={t("Legal templates","Juridische sjablonen","Rechtliche Vorlagen")} back={route.href()}>{can("template_manage")?<ContractTemplates locale={locale} type={type} legalLocale={legalLocale} review={false}/>:<p role="alert">{t("No template access in this context.","Geen toegang tot sjablonen in deze context.","Kein Zugriff auf Vorlagen in diesem Kontext.")}</p>}</ResourcePage>;
  if(selected) return <ResourcePage title={t("Agreement details","Contractdetails","Vertragsdetails")} back={route.href()} edit={!route.editing && can("draft") ? route.href(selected,true) : undefined}><ContractDetails key={selected} id={selected} locale={locale} refresh={list.reload} open={setSelected}/></ResourcePage>;
  if(route.creating) return <ResourcePage title={t("New agreement","Nieuw contract","Neuer Vertrag")} back={route.href()}>{!personal && can("draft") ? <ContractDraft locale={locale} caseId={caseId} created={route.saved} pageMode/> : <p role="alert">{t("No permission to draft contracts.","Geen rechten om contracten op te stellen.","Keine Berechtigung, Verträge zu entwerfen.")}</p>}</ResourcePage>;
  return <div className="contract-studio">
    <header className="contract-heading"><div><p className="contract-eyebrow">{personal ? t("Private agreements", "Privéovereenkomsten", "Private Vereinbarungen") : "Contract Studio"}</p><h2>{personal ? t("My documents", "Mijn documenten", "Meine Dokumente") : t("From approved text to signed evidence", "Van goedgekeurde tekst tot ondertekend bewijs", "Vom freigegebenen Text zum signierten Nachweis")}</h2></div>
      <label>{t("Interface language", "Interfacetaal", "Oberflächensprache")}<Select value={locale} onChange={e => setLocale(e.target.value as ContractLocale)}><option value="en">English</option><option value="nl">Nederlands</option><option value="de">Deutsch</option><option value="fr">Français</option></Select></label></header>
    <p className="contract-notice">{t("Completion requires provider verification and an archived signed PDF and certificate. A contract does not confirm payment or a sale.", "Voltooiing vereist providerverificatie en een gearchiveerde ondertekende PDF met certificaat. Een contract bevestigt geen betaling of verkoop.", "Der Abschluss erfordert die Verifizierung durch den Anbieter sowie ein archiviertes signiertes PDF und Zertifikat. Ein Vertrag bestätigt keine Zahlung oder einen Verkauf.")}</p>
    {!personal && !caseId && <div className="contract-tabs" role="group" aria-label={t("Contract sections", "Contractonderdelen", "Vertragsbereiche", "Sections du contrat")}>{[["drafts", t("Drafts & approval", "Concepten en goedkeuring", "Entwürfe und Freigabe")], ["templates", t("Templates", "Sjablonen", "Vorlagen")], ["versions", t("Versions", "Versies", "Versionen")], ["review", t("Review", "Beoordeling", "Prüfung")], ["sent", t("Sent", "Verzonden", "Gesendet")], ["completed", t("Completed", "Voltooid", "Abgeschlossen")], ["issues", t("Issues", "Problemen", "Probleme")]].filter(([key]) => !["templates", "versions", "review"].includes(key) || can("template_manage")).map(([key, label]) => <button data-leave-form type="button" key={key} aria-pressed={tab === key} onClick={() => {if(["templates","versions","review"].includes(key)){route.open("templates");return;}setTab(key); setStatus(""); setCursor(null); setSelected(null);}}>{label}</button>)}</div>}
    <FilterPanel><div className="workspace-actions"><label>{t("Agreement type", "Contracttype", "Vertragsart")}<Select value={type} onChange={e => {setType(e.target.value); setCursor(null);}}><option value="">{t("All types", "Alle typen", "Alle Arten")}</option>{contractTypes.map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</Select></label>
      <label>{t("Legal locale", "Juridische taal", "Vertragssprache")}<Select value={legalLocale} onChange={e => {setLegalLocale(e.target.value); setCursor(null);}}><option value="">{t("All languages", "Alle talen", "Alle Sprachen")}</option>{["nl-NL", "en-GB", "de-DE"].map(value => <option key={value}>{value}</option>)}</Select></label>
      {!templates && <label>Status<Select value={status} onChange={e => {setStatus(e.target.value); setCursor(null);}}><option value="">{t("All statuses", "Alle statussen", "Alle Status")}</option>{allowedStatuses.map(value => <option key={value} value={value}>{contractLabel(value, locale)}</option>)}</Select></label>}</div></FilterPanel>
    {!personal && !caseId && account.roles.some(role => role.key === "super_admin" && role.scope_type === "platform") && account.capabilities.includes("integrations.manage") && <ContractProviderHealth locale={locale} />}
    {!templates && !personal && can("draft") && <Link className="ns-button ns-primary" href={route.href("new")}>{t("New agreement","Nieuw contract","Neuer Vertrag")}</Link>}
    {templates ? <ContractTemplates key={tab + type + legalLocale} locale={locale} type={type} legalLocale={legalLocale} review={tab === "review"} /> : !can("view") ? <p role="alert">{t("No contract access in this context.", "Geen toegang tot contracten in deze context.", "Kein Vertragszugriff in diesem Kontext.")}</p> : <>
      <ApiState error={list.error} retry={list.reload}>{rows && <div className="contract-grid">{rows.length ? rows.map(row => <button className="contract-card" type="button" key={row.id} aria-pressed={selected === row.id} onClick={() => setSelected(row.id)}><span className="contract-status" data-status={row.status}>{contractLabel(row.label || row.status, locale)}</span><strong>{contractLabel(row.type, locale)}</strong><span>{row.locale} · {row.amount_minor !== null && row.currency ? new Intl.NumberFormat(locale, {style: "currency", currency: row.currency}).format(row.amount_minor / 100) : "—"}</span><small>{row.id}</small></button>) : <p>{t("No accessible contracts match these filters.", "Geen toegankelijke contracten voor deze filters.", "Keine zugänglichen Verträge für diese Filter.")}</p>}</div>}</ApiState>
      {!caseId && <div className="workspace-actions"><button disabled={!cursor} onClick={() => setCursor(null)}>{t("First page", "Eerste pagina", "Erste Seite")}</button><button disabled={!list.result?.meta?.next_cursor} onClick={() => setCursor(list.result?.meta?.next_cursor ?? null)}>{t("Next page", "Volgende pagina", "Nächste Seite")}</button></div>}
      {selected && <ContractDetails key={selected} id={selected} locale={locale} refresh={list.reload} open={setSelected} />}
    </>}
  </div>;
}

export function ContractDetails({id, locale, refresh, open}: {id: string; locale: ContractLocale; refresh: () => void; open?: (id: string) => void}) {
  const {account} = useSession();
  const state = useApi<Contract>("/contracts/" + encodeURIComponent(id));
  const timeline = useApi<{id: string; type: string; occurred_at: string; status: string | null}[]>("/contracts/" + encodeURIComponent(id) + "/timeline");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [reason, setReason] = useState("");
  const keys = useRef(new Map<string, string>());
  const contract = state.result?.data;
  const t = (en: string, nl: string, de: string, fr?: string) => contractText(locale, en, nl, de, fr);
  const can = (cap: string) => account.capabilities.includes("contracts." + cap);
  // DocuSign appends ?event=… when a signer comes back to the return URL; the screen then waits for verified status.
  const signingEvent = useSearchParams().get("event");
  const awaiting = contract !== undefined && signingEvent !== null && !["completed", "voided", "declined", "expired", "failed"].includes(contract.status);
  useEffect(() => {
    if (!awaiting) return;
    const timer = window.setInterval(() => { state.refresh(); timeline.refresh(); }, 10000);
    const stop = window.setTimeout(() => window.clearInterval(timer), 300000);
    return () => { window.clearInterval(timer); window.clearTimeout(stop); };
  }, [awaiting]); // eslint-disable-line react-hooks/exhaustive-deps
  const mySigner = contract?.signers.find(signer => signer.user_id != null && String(signer.user_id) === String(account.id));
  const mySignatureDue = !!mySigner && !mySigner.signed_at && !["signed", "completed", "declined"].includes(mySigner.status) && ["sent", "partially_signed"].includes(contract?.status ?? "");
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined);
    try {await work();} catch (failure) {setError(failure);} finally {lock.current = false; setBusy(false);}
  }
  async function action(action: string) {
    if (!contract) return;
    await run(async () => {
      const identity = action + ":" + contract.version + ":" + reason;
      if (!keys.current.has(identity)) keys.current.set(identity, crypto.randomUUID());
      const result = await api<Contract>("/contracts/" + id + "/" + action, {method: "POST", body: ["void", "resend", "reissue"].includes(action) ? {reason} : {}, version: contract.version, idempotencyKey: keys.current.get(identity)});
      state.reload(); timeline.reload(); refresh(); setReason("");
      if (action === "reissue") open?.(result.data.id);
    });
  }
  async function download(document: string) {
    await run(async () => {
      const {data} = await api<{download_url: string}>("/contracts/" + id + "/documents/" + document);
      window.location.assign(signedApiPath(data.download_url, "/contracts/" + id + "/documents/" + document + "/download"));
    });
  }
  /** Opens the archived PDF in the browser's own PDF viewer (new tab) instead of downloading it. */
  async function view(document: string) {
    const tab = window.open("", "_blank"); // opened inside the click, so the browser does not block it
    await run(async () => {
      try {
        const {data} = await api<{download_url: string}>("/contracts/" + id + "/documents/" + document);
        const response = await fetch(signedApiPath(data.download_url, "/contracts/" + id + "/documents/" + document + "/download"), {credentials: "include"});
        if (!response.ok) throw new Error("PDF " + response.status);
        const url = URL.createObjectURL(new Blob([await response.arrayBuffer()], {type: "application/pdf"}));
        if (tab) tab.location.href = url; else window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 600000);
      } catch (failure) { tab?.close(); throw failure; }
    });
  }
  return <section className="workspace-panel contract-detail" aria-label={t("Agreement details", "Contractdetails", "Vertragsdetails")}>
    <ApiState error={state.error} retry={state.reload}>{contract && <>
      <div className="contract-heading"><h3>{contractLabel(contract.type, locale)}</h3><span className="contract-status" data-status={contract.status}>{contractLabel(contract.label || contract.status, locale)}</span></div>
      <p>{contract.id} · {contract.locale} · {t("Version", "Versie", "Version")} {contract.version}</p>
      {error && <p role="alert">{errorMessage(error)}</p>}
      <ol className="contract-signers">{contract.signers.map(signer => <li key={signer.id}><strong>{signer.signing_order}. {signer.legal_name}</strong><span>{contractLabel(signer.party_role, locale)} · {contractLabel(signer.status, locale)}</span>{signer.signed_at && <time dateTime={signer.signed_at}>{new Date(signer.signed_at).toLocaleString(locale)}</time>}</li>)}</ol>
      {signingEvent && <SigningReturn event={signingEvent} status={contract.status} locale={locale} />}
      {mySignatureDue && !signingEvent && <section className="contract-sign-callout" aria-label={t("Review & sign", "Bekijken en ondertekenen", "Prüfen und unterschreiben", "Consulter et signer")}>
        <h4>{t("Review & sign", "Bekijken en ondertekenen", "Prüfen und unterschreiben", "Consulter et signer")}</h4>
        <p>{t("Your signature is needed. Read the frozen agreement here, then sign through the secure DocuSign invitation in your e-mail. You return to this page afterwards.", "Uw handtekening is nodig. Lees hier het vastgezette contract en onderteken daarna via de beveiligde DocuSign-uitnodiging in uw e-mail. Daarna komt u terug op deze pagina.", "Ihre Unterschrift wird benötigt. Lesen Sie hier den eingefrorenen Vertrag und unterschreiben Sie anschließend über die sichere DocuSign-Einladung in Ihrer E-Mail. Danach kehren Sie zu dieser Seite zurück.", "Votre signature est requise. Lisez ici le contrat figé, puis signez via l’invitation DocuSign sécurisée reçue par e-mail. Vous revenez ensuite sur cette page.")}</p>
        <button className="ns-button ns-primary" disabled={busy} onClick={() => void view("rendered")}>{t("Review agreement", "Contract bekijken", "Vertrag prüfen", "Consulter le contrat")}</button>
      </section>}
      {["sent", "partially_signed", "verification_pending", "issuing"].includes(contract.status) && <p role="status">{t("Use the secure invitation sent by DocuSign to review and sign. Returning from DocuSign does not confirm completion. Refresh to check verified status.", "Gebruik de beveiligde uitnodiging van DocuSign om te bekijken en ondertekenen. Terugkeren uit DocuSign bevestigt geen voltooiing. Vernieuw voor de geverifieerde status.", "Nutzen Sie die sichere DocuSign-Einladung zum Prüfen und Unterschreiben. Die Rückkehr von DocuSign bestätigt keinen Abschluss. Aktualisieren Sie den verifizierten Status.")}</p>}
      <div className="workspace-actions"><button disabled={busy} onClick={() => {state.reload(); timeline.reload(); refresh();}}>{t("Refresh status", "Status vernieuwen", "Status aktualisieren")}</button>
        <button disabled={busy} onClick={() => void download("rendered")}>{t("Download frozen PDF", "Vastgezette PDF downloaden", "Eingefrorenes PDF herunterladen")}</button>
        {contract.status === "completed" && contract.documents.filter(doc => ["signed_pdf", "certificate"].includes(doc.kind)).map(doc => <button disabled={busy} key={doc.id} onClick={() => void download(doc.id)}>{doc.kind === "certificate" ? t("Completion certificate", "Voltooiingscertificaat", "Abschlusszertifikat") : t("Signed PDF", "Ondertekende PDF", "Signiertes PDF")}</button>)}
        {contract.status === "completed" && contract.documents.filter(doc => ["signed_pdf", "certificate"].includes(doc.kind)).map(doc => <button disabled={busy} key={"view-" + doc.id} onClick={() => void view(doc.id)}>{doc.kind === "certificate" ? t("View certificate", "Certificaat bekijken", "Zertifikat ansehen") : t("View signed PDF", "Ondertekende PDF bekijken", "Signiertes PDF ansehen")}</button>)}
        {contract.status === "draft" && can("draft") && <button disabled={busy} onClick={() => void action("request-approval")}>{t("Request approval", "Goedkeuring aanvragen", "Freigabe anfordern")}</button>}
        {contract.status === "awaiting_internal_approval" && can("approve") && <button disabled={busy} onClick={() => void action("approve")}>{t("Approve", "Goedkeuren", "Freigeben")}</button>}
        {contract.status === "approved" && can("send") && <button disabled={busy} onClick={() => void action("send")}>{t("Send with DocuSign", "Verzenden met DocuSign", "Mit DocuSign senden")}</button>}
        {account.roles.some(role => role.key === "super_admin" && role.scope_type === "platform") && account.capabilities.includes("integrations.manage") && <button disabled={busy} onClick={() => void action("reconcile")}>{t("Reconcile provider", "Provider synchroniseren", "Anbieter abgleichen")}</button>}
      </div>
      {(can("void") || can("send")) && !["completed", "voided", "declined", "expired"].includes(contract.status) && <div className="workspace-actions"><label>{t("Reason for action", "Reden voor actie", "Grund der Aktion")}<input value={reason} minLength={5} maxLength={500} onChange={e => setReason(e.target.value)} /></label>{can("send") && ["sent", "partially_signed"].includes(contract.status) && <button disabled={busy || reason.trim().length < 5} onClick={() => void action("resend")}>{t("Resend invitation", "Uitnodiging opnieuw sturen", "Einladung erneut senden")}</button>}{can("void") && <button disabled={busy || reason.trim().length < 5} onClick={() => void action("void")}>{t("Void agreement", "Contract ongeldig maken", "Vertrag annullieren")}</button>}</div>}
      {can("draft") && open && contract.status !== "completed" && !contract.links?.superseded_by_contract_id && (["voided", "declined", "expired", "failed"].includes(contract.status) || can("void")) && <div className="workspace-actions"><label>{t("Reason for reissue", "Reden voor heruitgifte", "Grund der Neuausstellung")}<input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} /></label><p>{t("Reissue replaces an open agreement and creates a linked draft using current verified parties. Existing evidence is retained.", "Heruitgifte vervangt een open overeenkomst en maakt een gekoppeld concept met de huidige geverifieerde partijen. Bestaand bewijs blijft bewaard.", "Die Neuausstellung ersetzt einen offenen Vertrag durch einen verknüpften Entwurf mit aktuellen verifizierten Parteien. Vorhandene Nachweise bleiben erhalten.")}</p><button disabled={busy || reason.trim().length < 5} onClick={() => void action("reissue")}>{t("Reissue as linked draft", "Opnieuw uitgeven als gekoppeld concept", "Als verknüpften Entwurf neu ausstellen")}</button></div>}
      {contract.links && <div className="workspace-actions">{[contract.links.supersedes_contract_id, contract.links.superseded_by_contract_id, contract.links.amends_contract_id, ...contract.links.amendment_ids].filter((value): value is string => !!value).map(link => <button key={link} disabled={!open || busy} onClick={() => open?.(link)}>{t("Related agreement", "Gerelateerde overeenkomst", "Verknüpfter Vertrag")} · {link}</button>)}</div>}
      {contract.annexes?.map(annex => <button key={annex.id} disabled={busy} onClick={() => void download(annex.id)}>{t("Download annex", "Bijlage downloaden", "Anlage herunterladen")} · {annex.title}</button>)}
      <details><summary>SHA-256 · {t("Immutable evidence", "Onveranderlijk bewijs", "Unveränderlicher Nachweis")}</summary><code>{contract.rendered_sha256}</code>{contract.documents.map(doc => <p key={doc.id}>{doc.kind}<br /><code>{doc.sha256}</code></p>)}</details>
      {contract.provenance && <details><summary>{t("Source provenance", "Bronverwijzingen", "Datenherkunft")}</summary><dl>{Object.entries(contract.provenance).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value.source} · {value.source_id}</dd></div>)}</dl></details>}
      {contract.envelope?.error_code && <p role="alert">{contract.envelope.error_code}</p>}
      <h4>{t("Audit timeline", "Auditlogboek", "Prüfverlauf")}</h4><ApiState error={timeline.error} retry={timeline.reload}>{timeline.result && <ol>{timeline.result.data.map(event => <li key={event.id}>{event.type} · <time dateTime={event.occurred_at}>{new Date(event.occurred_at).toLocaleString(locale)}</time></li>)}</ol>}</ApiState>
    </>}</ApiState>
  </section>;
}

/** Return screen after DocuSign: the signature event alone never completes the agreement; verified provider status does. */
function SigningReturn({event, status, locale}: {event: string; status: string; locale: ContractLocale}) {
  const t = (en: string, nl: string, de: string, fr: string) => contractText(locale, en, nl, de, fr);
  if (status === "completed") return <section className="contract-sign-callout" role="status" data-state="done"><h4>{t("Signed and verified", "Ondertekend en geverifieerd", "Unterschrieben und verifiziert", "Signé et vérifié")}</h4><p>{t("DocuSign confirmed every signature and the signed PDF is archived.", "DocuSign heeft elke handtekening bevestigd en de ondertekende PDF is gearchiveerd.", "DocuSign hat jede Unterschrift bestätigt und das signierte PDF ist archiviert.", "DocuSign a confirmé chaque signature et le PDF signé est archivé.")}</p></section>;
  if (["decline", "cancel", "ttl_expired", "session_timeout", "exception", "fax_pending", "id_check_failed", "access_code_failed"].includes(event)) return <section className="contract-sign-callout" role="alert" data-state="stopped"><h4>{t("Signing not finished", "Ondertekening niet afgerond", "Unterzeichnung nicht abgeschlossen", "Signature non terminée")}</h4><p>{event === "decline" ? t("You declined to sign. Your broker has been informed through DocuSign.", "U heeft ondertekenen geweigerd. Uw makelaar is via DocuSign op de hoogte gebracht.", "Sie haben die Unterschrift abgelehnt. Ihr Makler wurde über DocuSign informiert.", "Vous avez refusé de signer. Votre courtier a été informé via DocuSign.") : t("DocuSign did not record a signature. Open the DocuSign invitation again to continue, or contact your broker.", "DocuSign heeft geen handtekening vastgelegd. Open de DocuSign-uitnodiging opnieuw om verder te gaan, of neem contact op met uw makelaar.", "DocuSign hat keine Unterschrift erfasst. Öffnen Sie die DocuSign-Einladung erneut oder kontaktieren Sie Ihren Makler.", "DocuSign n’a enregistré aucune signature. Rouvrez l’invitation DocuSign pour continuer, ou contactez votre courtier.")}</p></section>;
  return <section className="contract-sign-callout" role="status" data-state="waiting"><h4>{t("Awaiting verification", "Wacht op verificatie", "Verifizierung ausstehend", "En attente de vérification")}</h4><p>{t("Thank you. DocuSign is confirming your signature. The agreement counts as signed only after DocuSign verifies every signature and the signed PDF is archived. This page refreshes automatically.", "Dank u. DocuSign bevestigt uw handtekening. Het contract geldt pas als ondertekend nadat DocuSign elke handtekening heeft geverifieerd en de ondertekende PDF is gearchiveerd. Deze pagina wordt automatisch bijgewerkt.", "Vielen Dank. DocuSign bestätigt Ihre Unterschrift. Der Vertrag gilt erst als unterschrieben, wenn DocuSign jede Unterschrift verifiziert hat und das signierte PDF archiviert ist. Diese Seite aktualisiert sich automatisch.", "Merci. DocuSign confirme votre signature. Le contrat n’est considéré comme signé qu’après la vérification de chaque signature par DocuSign et l’archivage du PDF signé. Cette page s’actualise automatiquement.")}</p><p className="contract-status" data-status={status}>{contractLabel(status, locale)}</p></section>;
}
