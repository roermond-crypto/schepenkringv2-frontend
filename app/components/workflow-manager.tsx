"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage, useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useRef, useState } from "react";
import { Activity, ArrowDown, ArrowUp, BadgeCheck, CheckCircle2, CircleDot, Clock, CreditCard, FileSignature, FileText, Flag, GitBranch, Hand, Mail, Plus, ShieldCheck, Trash2, TriangleAlert, UserCheck } from "lucide-react";
import { StatusBadge, statusTone } from "./ui";
import { humanize, statusLabel, term } from "../i18n-terms";
import "../admin-center.css";
import { api, ApiError, errorMessage } from "../api-client";
import { type Definition, type Edge, type Graph, type MailSchema, type Revision, type Step, type Validation, initialGraph, initialMail, orderGraph, roles, stepTypes, validationIssues, variables } from "../workflows";
import { ApiState, useApi } from "./api-state";
import { SectionsEditor } from "./cms-sections";
import { ActionEditor, ConditionEditor, RevisionComparison } from "./workflow-controls";
import { LookupSelect } from "./lookup-select";
import { DeliveryRecovery } from "./workflow-delivery";
import { ContractWorkflowBinding } from "./contract-draft";
import { useSession } from "./session-workspace";
import { useLocale } from "./locale-context";
import { translate } from "../i18n";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string, fr?: string) => translate(locale, { nl, en, de, fr }); };
/** Readable step types with an icon and colour family (no raw keys in the UI). */
const stepMeta: Record<string, { icon: typeof Mail; kind: string; names: [string, string, string, string] }> = {
  entry: { icon: CircleDot, kind: "trigger", names: ["Start", "Start", "Start", "Départ"] },
  verify: { icon: BadgeCheck, kind: "step", names: ["Controle", "Check", "Prüfung", "Vérification"] },
  email: { icon: Mail, kind: "email", names: ["E-mail", "Email", "E-Mail", "E-mail"] },
  form: { icon: FileText, kind: "form", names: ["Formulier", "Form", "Formular", "Formulaire"] },
  review: { icon: UserCheck, kind: "approval", names: ["Goedkeuring", "Approval", "Freigabe", "Approbation"] },
  manual: { icon: Hand, kind: "step", names: ["Handmatige stap", "Manual step", "Manueller Schritt", "Étape manuelle"] },
  timer: { icon: Clock, kind: "step", names: ["Wachttijd", "Wait", "Wartezeit", "Attente"] },
  contract: { icon: FileSignature, kind: "approval", names: ["Contract", "Contract", "Vertrag", "Contrat"] },
  payment: { icon: CreditCard, kind: "form", names: ["Betaling", "Payment", "Zahlung", "Paiement"] },
  done: { icon: Flag, kind: "end", names: ["Afgerond", "Done", "Abgeschlossen", "Terminé"] },
};
const stepName = (type: string, t: (nl: string, en: string, de: string, fr?: string) => string) => stepMeta[type] ? t(...stepMeta[type].names) : type.replaceAll("_", " ");

/** Visual left-to-right overview of the journey: triggers, steps, approvals, emails and conditional branches. */
function FlowMap({ graph, locale }: { graph: Graph; locale: string }) {
  const t = useT();
  const steps = orderGraph(graph).steps;
  if (!steps.length) return null;
  return <div className="ui-card" style={{ padding: "4px 18px 0" }}>
    <div className="ag-row" style={{ paddingTop: 14 }}><GitBranch size={16} aria-hidden="true" /><strong style={{ font: "600 14px var(--ui-font)" }}>{t("Verloop in één oogopslag", "Journey at a glance", "Ablauf auf einen Blick", "Parcours en un coup d’œil")}</strong><span className="ag-muted">{steps.length} {t("stappen", "steps", "Schritte", "étapes")} · {graph.edges.filter(edge => !edge.is_default).length} {t("vertakkingen", "branches", "Verzweigungen", "branches")}</span></div>
    <div className="wf-flow" role="list">{steps.map((step, index) => {
      const meta = stepMeta[step.type] ?? { icon: CircleDot, kind: "step", names: [step.type, step.type, step.type, step.type] as [string, string, string, string] };
      const Icon = meta.icon;
      const branches = graph.edges.filter(edge => edge.from === step.key && !edge.is_default);
      return <div key={step.key} style={{ display: "contents" }}>
        {index > 0 && <span className="wf-connector" aria-hidden="true" />}
        <div className={`wf-node wf-node-${meta.kind}`} role="listitem">
          <span className="wf-node-kind"><Icon size={13} aria-hidden="true" />{stepName(step.type, t)}</span>
          <strong>{step.label_i18n[locale] ?? step.label_i18n.en ?? Object.values(step.label_i18n)[0] ?? step.key}</strong>
          <span className="ag-row" style={{ gap: 6 }}>{step.is_required ? <StatusBadge tone="info" dot={false}>{t("Verplicht", "Required", "Pflicht", "Obligatoire")}</StatusBadge> : <StatusBadge dot={false}>{t("Optioneel", "Optional", "Optional", "Facultatif")}</StatusBadge>}{step.permission_key && <span className="wf-cond"><ShieldCheck size={12} aria-hidden="true" />{t("Goedkeuring", "Approval", "Freigabe", "Approbation")}</span>}</span>
          {branches.map((edge, i) => <span key={i} className="wf-cond"><GitBranch size={12} aria-hidden="true" />{t("Als voorwaarde → ", "If condition → ", "Wenn Bedingung → ", "Si condition → ")}{graph.steps.find(target => target.key === edge.to)?.label_i18n[locale] ?? edge.to}</span>)}
          {step.timeout_minutes ? <p><Clock size={12} aria-hidden="true" style={{ verticalAlign: -2 }} /> {t("Deadline", "Deadline", "Frist", "Échéance")}: {step.timeout_minutes} min</p> : null}
        </div>
      </div>;
    })}</div>
  </div>;
}

/** Platform-wide execution health from the workflow runtime metrics. */
function ExecutionHealth() {
  const t = useT(); const locale = useLocale();
  const state = useApi<{ states: { status: string; count: number }[]; delivery_states: { status: string; count: number }[]; due_timers: number; oldest_queue_delay_seconds: number; completed_steps: number }>("/workflow-instances/metrics");
  const data = state.result?.data;
  if (!data) return null;
  const count = (status: string) => data.states.find(row => row.status === status)?.count ?? 0;
  const failed = data.delivery_states.filter(row => ["failed", "bounced", "rejected"].includes(row.status)).reduce((sum, row) => sum + row.count, 0);
  const tiles = [
    { icon: Activity, tone: "accent", label: t("Lopend", "Running", "Laufend", "En cours"), value: count("active") + count("running") + count("waiting") },
    { icon: TriangleAlert, tone: "amber", label: t("Geblokkeerd", "Blocked", "Blockiert", "Bloqués"), value: count("blocked") },
    { icon: CheckCircle2, tone: "emerald", label: t("Afgerond", "Completed", "Abgeschlossen", "Terminés"), value: count("completed") },
    { icon: Mail, tone: failed ? "rose" : "violet", label: t("Mislukte e-mails", "Failed emails", "Fehlgeschlagene E-Mails", "E-mails en échec"), value: failed },
  ];
  return <div className="ag-tiles" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 18 }} aria-label={t("Uitvoering", "Execution", "Ausführung", "Exécution")}>
    {tiles.map(tile => { const Icon = tile.icon; return <div key={tile.label} className="ui-kpi"><span className="ui-kpi-top"><span className={`ui-kpi-icon ui-chip-${tile.tone}`} aria-hidden="true"><Icon size={17} /></span><span className="ui-kpi-label">{tile.label}</span></span><span className="ui-kpi-value">{new Intl.NumberFormat(locale).format(tile.value)}</span></div>; })}
  </div>;
}
import "../cms.css";
import "../workflows.css";

type Kind = "workflows" | "email-templates";
type Preview = { rendered: { subject: string; html: string; text: string }; impact?: Validation["impact"] };

export function WorkflowManager({ kind = "workflows" }: { kind?: Kind }) {
  const { account, scopeQuery, revision } = useSession();
  return <Catalog key={kind + scopeQuery + revision} kind={kind} capabilities={account.capabilities} scopeQuery={scopeQuery} />;
}

function Catalog({ kind, capabilities, scopeQuery }: {kind: Kind; capabilities: string[]; scopeQuery: string}) {
  const email = kind === "email-templates";
  const route = useResourcePage(kind);
  const t = useT(); const uiLocale = useLocale();
  const selected = route.id, creating = route.creating;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const permission = email ? "email_templates.manage" : "workflows.view";
  const canEdit = capabilities.includes(email ? "email_templates.manage" : "workflows.manage");
  const query = new URLSearchParams(scopeQuery);
  query.set("page", String(page)); query.set("per_page", "25");
  if (search) query.set("q", search);
  if (status) query.set("status", status);
  const list = useApi<Definition[]>(capabilities.includes(permission) && !selected && !creating ? `/${kind}?${query}` : null);
  const detail = useApi<Definition>(selected ? `/${kind}/${selected}` : null);
  const record = detail.result?.data;
  if (!capabilities.includes(permission)) return <p role="status">{t("Je hebt in deze rol geen toegang tot deze catalogus.", "You do not have access to this catalog in the selected role.", "Sie haben in der gewählten Rolle keinen Zugriff auf diesen Katalog.", "Votre rôle actuel n’a pas accès à ce catalogue.")}</p>;
  if (selected || creating) return <ResourcePage title={creating ? (email ? t("Nieuw sjabloon", "New template", "Neue Vorlage", "Nouveau modèle") : t("Nieuwe workflow", "New workflow", "Neuer Workflow", "Nouveau parcours")) : record?.name ?? t("Details", "Details", "Details", "Détails")} back={route.href()} edit={selected && !route.editing && canEdit ? route.href(selected,true) : undefined}>
    {creating ? canEdit ? <Studio kind={kind} canEdit={canEdit} canPublish={false} scopeQuery={scopeQuery} saved={route.saved}/> : <p role="alert">{t("Geen rechten om in deze catalogus aan te maken.", "No permission to create in this catalog.", "Keine Berechtigung, in diesem Katalog anzulegen.", "Pas de droit pour créer dans ce catalogue.")}</p> : <ApiState error={detail.error} retry={detail.reload}>{record && <Studio key={record.id+record.version} kind={kind} record={record} canEdit={route.editing && canEdit} canPublish={route.editing && capabilities.includes(email ? "email_templates.publish" : "workflows.publish")} scopeQuery={scopeQuery} saved={id => {detail.reload();route.saved(id);}}/>}</ApiState>}
  </ResourcePage>;
  return <div className="flow-workspace">
    <div className="flow-heading"><div><span className="flow-eyebrow">{email ? t("COMMUNICATIE", "COMMUNICATION", "KOMMUNIKATION", "COMMUNICATION") : t("KLANTREIS", "JOURNEY DESIGN", "KUNDENREISE", "CONCEPTION DES PARCOURS")}</span><h2>{email ? t("Bibliotheek met e-mailsjablonen", "Email template library", "E-Mail-Vorlagenbibliothek", "Bibliothèque de modèles d’e-mail") : t("Workflowstudio", "Workflow studio", "Workflow-Studio", "Studio de parcours")}</h2><p>{email ? t("Consistente berichten. Op het juiste moment. In jouw huisstijl.", "Consistent messages. The right moment. Your brand.", "Einheitliche Nachrichten. Zum richtigen Zeitpunkt. In Ihrem Markenauftritt.", "Des messages cohérents. Au bon moment. Votre marque.") : t("Ontwerp elke stap van eerste contact tot vaarklaar.", "Design every step from first contact to ready to sail.", "Gestalten Sie jeden Schritt vom ersten Kontakt bis zur Übergabe.", "Concevez chaque étape, du premier contact à la mise à l’eau.")}</p></div>
      {canEdit && <Link className="ns-button ns-primary" href={route.href("new")}><Plus size={16} />{email ? t("Nieuw sjabloon", "New template", "Neue Vorlage", "Nouveau modèle") : t("Nieuwe workflow", "New workflow", "Neuer Workflow", "Nouveau parcours")}</Link>}</div>
    {/* Workflows, email templates and approvals are reached through the Administration Center tabs above. */}
    {!email && <ExecutionHealth />}
    <section className="flow-catalog"><FilterPanel><form className="workspace-actions" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); setSearch(String(f.get("q"))); setStatus(String(f.get("status"))); setPage(1); }}>
      <label>{t("Zoeken", "Search", "Suchen", "Rechercher")}<input name="q" placeholder={email ? t("Zoek een sjabloon…", "Find a template…", "Vorlage suchen…", "Trouver un modèle…") : t("Zoek een workflow…", "Find a workflow…", "Workflow suchen…", "Trouver un parcours…")} /></label><label>Status<Select name="status"><option value="">{t("Alle statussen", "All statuses", "Alle Status", "Tous les statuts")}</option>{["draft", "active", "archived"].map(s => <option key={s} value={s}>{({ draft: t("concept", "draft", "Entwurf", "brouillon"), active: t("actief", "active", "aktiv", "actif"), archived: t("gearchiveerd", "archived", "archiviert", "archivé") } as Record<string, string>)[s]}</option>)}</Select></label><button>{t("Filters toepassen", "Apply filters", "Filter anwenden", "Appliquer les filtres")}</button></form></FilterPanel>
      <ApiState error={list.error} retry={list.reload}>{list.result && <><div className="flow-cards">{list.result.data.map(row => <Link key={row.id} className="flow-card" href={route.href(row.id)}>
        <span className="flow-card-icon">{email ? <Mail size={22} /> : <GitBranch size={22} />}</span><span className="flow-badge"><StatusBadge tone={statusTone(row.status)}>{statusLabel(uiLocale, row.status)}</StatusBadge></span><strong>{row.name}</strong><span>{row.target_role_group ? term(uiLocale, "role", row.target_role_group) : (row.purpose ?? "").replaceAll("_", " ")} · {t("Versie", "Version", "Version", "Version")} {row.latest_version?.version_no ?? row.version}</span><small>{row.key}</small></Link>)}</div>
        {!list.result.data.length && <p>{email ? t("Geen sjablonen gevonden. Maak er een aan om te beginnen.", "No templates match. Create one to get started.", "Keine passenden Vorlagen. Legen Sie eine an, um zu beginnen.", "Aucun modèle ne correspond. Créez-en un pour commencer.") : t("Geen workflows gevonden. Maak er een aan om te beginnen.", "No workflows match. Create one to get started.", "Keine passenden Workflows. Legen Sie einen an, um zu beginnen.", "Aucun parcours ne correspond. Créez-en un pour commencer.")}</p>}
        <div className="workspace-actions"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Vorige pagina", "Previous page", "Vorherige Seite", "Page précédente")}</button><span>{t("Pagina", "Page", "Seite", "Page")} {page}</span><button disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende pagina", "Next page", "Nächste Seite", "Page suivante")}</button></div></>}</ApiState>
    </section>
  </div>;
}

function Studio({ kind, record, canEdit, canPublish, scopeQuery, saved }: {kind: Kind; record?: Definition; canEdit: boolean; canPublish: boolean; scopeQuery: string; saved: (id: string) => void}) {
  const route = useResourcePage(kind);
  const t = useT(); const uiLocale = useLocale();
  const studio = useRef<HTMLElement>(null);
  const intent = useRef<{fingerprint: string; key: string} | null>(null);
  const email = kind === "email-templates";
  const [graph, setGraph] = useState<Graph>(() => orderGraph(!email && record?.latest_version?.schema ? record.latest_version.schema as Graph : initialGraph()));
  const [mail, setMail] = useState<MailSchema>(() => email && record?.latest_version?.schema ? record.latest_version.schema as MailSchema : initialMail);
  const [name, setName] = useState(record?.name ?? "");
  const [key, setKey] = useState("");
  const [group, setGroup] = useState(record?.target_role_group ?? "buyer");
  const [purpose, setPurpose] = useState(record?.purpose ?? "onboarding");
  const [reason, setReason] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [validation, setValidation] = useState<Validation>();
  const [preview, setPreview] = useState<Preview>();
  const [simulation, setSimulation] = useState<unknown>();
  const [facts, setFacts] = useState('{"email_verified":true}');
  const [versionId, setVersionId] = useState(record?.latest_version?.id ?? "");
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [locale, setLocale] = useState(email ? mail.default_locale : graph.locale);
  const [delivery, setDelivery] = useState<string>();
  const versions = useApi<Revision[]>(record && versionsOpen ? `/${kind}/${record.id}/versions?per_page=100` : null);
  const deliveryState = useApi<{status: string; reason_code?: string; version: number; can_retry: boolean}>(delivery ? `/email-deliveries/${delivery}` : null);
  const path = `/${kind}${record ? "/" + record.id : ""}`;
  const editable = canEdit && record?.status !== "archived";
  const impact = email ? preview?.impact : validation?.impact;
  const changed = () => { setDirty(true); setValidation(undefined); setPreview(undefined); setSimulation(undefined); };
  useUnsavedChanges(dirty,route.locale === "nl");

  async function action(action: string) {
    if (busy) return;
    if (action === "archive" && !window.confirm(t("Deze definitie archiveren? Bestaande vastgezette versies blijven bewaard.", "Archive this definition? Existing pinned versions are retained.", "Diese Definition archivieren? Bestehende fixierte Versionen bleiben erhalten.", "Archiver cette définition ? Les versions épinglées existantes sont conservées."))) return;
    setBusy(true); setError(undefined); setNotice("");
    try {
      if (["save", "validate"].includes(action)) for (const input of studio.current?.querySelectorAll<HTMLTextAreaElement>("textarea") ?? []) {
        if (!input.reportValidity()) throw new Error(t("Corrigeer de gemarkeerde JSON voordat je verdergaat.", "Correct the highlighted JSON before continuing.", "Korrigieren Sie das markierte JSON, bevor Sie fortfahren.", "Corrigez le JSON signalé avant de continuer."));
      }
      if (!["validate", "simulate", "preview"].includes(action) && reason.trim().length < 3) throw new Error(t("Vul een reden voor de wijziging in (minimaal 3 tekens).", "Enter a change reason (at least 3 characters).", "Geben Sie einen Änderungsgrund ein (mindestens 3 Zeichen).", "Saisissez un motif de modification (3 caractères minimum)."));
      if (action === "save" && !record && (!name.trim() || !/^[a-z][a-z0-9_]*$/.test(key))) throw new Error(t("Vul een naam en een geldige unieke sleutel in voordat je opslaat.", "Enter a name and a valid unique key before saving.", "Geben Sie vor dem Speichern einen Namen und einen gültigen eindeutigen Schlüssel ein.", "Saisissez un nom et une clé unique valide avant d’enregistrer."));
      let body: Record<string, unknown> = { change_reason: reason };
      let target = path + "/" + action;
      let expectedVersion = record?.version;
      if (action === "save") {
        target = path; const schema = email ? mail : graph;
        const scope = new URLSearchParams(scopeQuery);
        const location = scope.get("location_id"), organization = scope.get("organization_id");
        body = record ? { schema, change_reason: reason } : { key, name, schema, change_reason: reason, scope_type: location ? "location" : organization ? "organization" : "platform", scope_id: location ?? organization ?? null, ...(email ? { purpose } : { category: "onboarding", target_role_group: group }) };
      } else if (action === "validate") body = dirty ? { schema: graph } : { version_id: versionId };
      else if (action === "simulate") { if (dirty) throw new Error(t("Sla het concept op voordat je een simulatie uitvoert.", "Save the draft before running a simulation.", "Speichern Sie den Entwurf, bevor Sie eine Simulation ausführen.", "Enregistrez le brouillon avant de lancer une simulation.")); body = { version_id: versionId, facts: JSON.parse(facts) }; }
      else if (action === "preview") { if (dirty) throw new Error(t("Sla het concept op voordat je een voorbeeld bekijkt.", "Save the draft before previewing.", "Speichern Sie den Entwurf vor der Vorschau.", "Enregistrez le brouillon avant l’aperçu.")); body = { version_id: versionId, locale }; }
      else if (action === "publish" || action === "rollback") { if (dirty || !impact?.token) throw new Error(t("Sla eerst de huidige revisie op en bekijk het voorbeeld.", "Save and preview the current revision first.", "Speichern Sie zuerst die aktuelle Revision und sehen Sie sich die Vorschau an.", "Enregistrez d’abord la révision actuelle et prévisualisez-la.")); body = { ...body, version_id: versionId, impact_token: impact.token }; }
      else if (action === "clone") { if (!key || !name) throw new Error(t("Vul een nieuwe naam en sleutel in voor de kopie.", "Enter a new name and key for the clone.", "Geben Sie einen neuen Namen und Schlüssel für die Kopie ein.", "Saisissez un nouveau nom et une nouvelle clé pour la copie.")); body = { ...body, key, name }; }
      else if (action === "test-send") body = { ...body, version_id: versionId, locale };
      else if (action === "retry-delivery") { target = `/email-deliveries/${delivery}/retry`; expectedVersion = deliveryState.result?.data.version; }
      const method = action === "save" && record ? "PATCH" : "POST";
      const fingerprint = JSON.stringify([target, method, body, expectedVersion]);
      if (intent.current?.fingerprint !== fingerprint) intent.current = {fingerprint, key: crypto.randomUUID()};
      const { data } = await api<unknown>(target, {method, body, version: expectedVersion, idempotencyKey: intent.current.key});
      intent.current = null;
      if (action === "validate") setValidation(data as Validation);
      else if (action === "preview") setPreview(data as Preview);
      else if (action === "simulate") setSimulation(data);
      else if (action === "test-send") { setDelivery((data as {id: string}).id); setNotice(t("Testverzending aangevraagd voor je geverifieerde account. Bekijk de status hieronder.", "Test delivery requested for your verified account. Check its status below.", "Testversand für Ihr verifiziertes Konto angefordert. Den Status sehen Sie unten.", "Envoi de test demandé pour votre compte vérifié. Consultez son statut ci-dessous.")); }
      else if (action === "retry-delivery") { deliveryState.reload(); setNotice(t("Nieuwe verzendpoging aangevraagd. Bekijk de status hieronder.", "Delivery retry requested. Check its status below.", "Erneuter Versand angefordert. Den Status sehen Sie unten.", "Nouvel envoi demandé. Consultez son statut ci-dessous.")); }
      else {setDirty(false);saved((data as Definition).id ?? record!.id);}
    } catch (failure) { setError(failure); if (failure instanceof ApiError && failure.status === 409) { setPreview(undefined); setValidation(undefined); } }
    finally { setBusy(false); }
  }
  return <section ref={studio} className="flow-studio" aria-label={email ? t("E-maileditor", "Email editor", "E-Mail-Editor", "Éditeur d’e-mail") : t("Workfloweditor", "Workflow editor", "Workflow-Editor", "Éditeur de parcours")}>
    <div className="flow-studio-heading"><div><span className="flow-eyebrow">{record ? `${statusLabel(uiLocale, record.status)} / ${t("revisie", "revision", "Revision", "révision")} ${record.version}` : t("NIEUW CONCEPT", "NEW DRAFT", "NEUER ENTWURF", "NOUVEAU BROUILLON")}</span><h3>{record?.name ?? (email ? t("E-mailsjabloon maken", "Create email template", "E-Mail-Vorlage erstellen", "Créer un modèle d’e-mail") : t("Onboardingworkflow maken", "Create onboarding workflow", "Onboarding-Workflow erstellen", "Créer un parcours d’intégration"))}</h3></div><span className="flow-badge">{dirty ? t("Niet-opgeslagen wijzigingen", "Unsaved changes", "Ungespeicherte Änderungen", "Modifications non enregistrées") : t("Opgeslagen", "Saved", "Gespeichert", "Enregistré")}</span></div>
    {record && <div className="ag-row" style={{ marginBottom: 12 }}><StatusBadge tone={statusTone(record.status)}>{statusLabel(uiLocale, record.status)}</StatusBadge>{record.latest_version && <StatusBadge tone={statusTone(record.latest_version.status)} dot={false}>v{record.latest_version.version_no} · {statusLabel(uiLocale, record.latest_version.status)}</StatusBadge>}{dirty && <StatusBadge tone="warning">{t("Niet opgeslagen wijzigingen", "Unsaved changes", "Nicht gespeicherte Änderungen", "Modifications non enregistrées")}</StatusBadge>}</div>}
    {!email && <div style={{ marginBottom: 16 }}><FlowMap graph={graph} locale={locale} /></div>}
    <fieldset disabled={busy || !editable} className="flow-fieldset" onChange={changed}><div className="flow-fields">
      <label>{t("Naam", "Name", "Name", "Nom")}<input value={name} onChange={e => setName(e.target.value)} maxLength={160} /></label><label>{record ? t("Nieuwe sleutel voor kopie", "New key for clone", "Neuer Schlüssel für die Kopie", "Nouvelle clé pour la copie") : t("Unieke sleutel", "Unique key", "Eindeutiger Schlüssel", "Clé unique")}<input value={key} onChange={e => setKey(e.target.value)} placeholder="buyer_onboarding" pattern="[a-z][a-z0-9_]*" /></label>
      {!record && (email ? <label>{t("Doel", "Purpose", "Zweck", "Finalité")}<input value={purpose} onChange={e => setPurpose(e.target.value)} /></label> : <label>{t("Portaalgroep", "Portal group", "Portalgruppe", "Groupe de portail")}<Select value={group} onChange={e => { setGroup(e.target.value); setGraph(initialGraph(e.target.value === "harbour" ? "location_staff" : e.target.value)); changed(); }}>{["buyer", "seller", "broker", "harbour", "super_admin"].map(r => <option key={r}>{r}</option>)}</Select></label>)}
    </div>
    {email ? <MailEditor schema={mail} locale={locale} selectLocale={setLocale} update={next => { setMail(next); changed(); }} /> : <GraphEditor graph={graph} locale={locale} selectLocale={setLocale} update={next => { setGraph(next); changed(); }} issues={validation} scopeQuery={scopeQuery} />}
    <label>{t("Reden van wijziging", "Change reason", "Änderungsgrund", "Motif de modification")}<input value={reason} onChange={e => { e.stopPropagation(); setReason(e.target.value); }} minLength={3} maxLength={500} placeholder={t("Licht deze wijziging toe voor de audithistorie", "Explain this change for the audit history", "Erläutern Sie diese Änderung für den Prüfverlauf", "Expliquez cette modification pour l’historique d’audit")} /></label>
    <div className="workspace-actions"><button className="flow-primary" onClick={() => void action("save")}>{t("Concept opslaan", "Save draft", "Entwurf speichern", "Enregistrer le brouillon")}</button>{record && <><button onClick={() => void action(email ? "preview" : "validate")}>{email ? t("E-mail en impact bekijken", "Preview email & impact", "E-Mail & Auswirkungen ansehen", "Aperçu de l’e-mail et impact") : t("Valideren en impact bekijken", "Validate & preview impact", "Validieren & Auswirkungen ansehen", "Valider et prévisualiser l’impact")}</button><button onClick={() => void action("clone")}>{t("Kopiëren", "Clone", "Duplizieren", "Dupliquer")}</button><button onClick={() => void action("archive")}>{t("Archiveren", "Archive", "Archivieren", "Archiver")}</button></>}</div>
    </fieldset>
    {record && <><button onClick={() => setVersionsOpen(!versionsOpen)} aria-expanded={versionsOpen}>{t("Versiegeschiedenis en vergelijking", "Version history & comparison", "Versionsverlauf & Vergleich", "Historique des versions et comparaison")}</button>{versionsOpen && <ApiState error={versions.error} retry={versions.reload}>{versions.result && <div className="flow-version-list"><label>{t("Revisie om te bekijken / publiceren / terug te zetten", "Revision to preview / publish / roll back", "Revision für Vorschau / Veröffentlichung / Wiederherstellung", "Révision à prévisualiser / publier / restaurer")}<Select value={versionId} onChange={e => { setVersionId(e.target.value); setPreview(undefined); setValidation(undefined); }}>
      {versions.result.data.map(v => <option key={v.id} value={v.id}>v{v.version_no} · {v.status}{v.id === record.active_version_id ? " · " + t("actief", "active", "aktiv", "actif") : ""}</option>)}</Select></label><p>{t("Bestaande instanties en verwijzingen behouden hun vastgezette revisie.", "Existing instances and references keep their pinned revision.", "Bestehende Instanzen und Verweise behalten ihre fixierte Revision.", "Les instances et références existantes gardent leur révision épinglée.")}</p><RevisionComparison revisions={versions.result.data} path={path} email={email} /></div>}</ApiState>}
      {!email && editable && <details className="flow-simulation"><summary>{t("Proefsimulatie", "Dry-run simulation", "Testsimulation", "Simulation à blanc")}</summary><label>{t("Testgegevens (JSON)", "Mock facts JSON", "Testdaten (JSON)", "JSON de faits simulés")}<textarea value={facts} onChange={e => setFacts(e.target.value)} /></label><button disabled={busy || dirty} onClick={() => void action("simulate")}>{t("Simulatie uitvoeren", "Run simulation", "Simulation ausführen", "Lancer la simulation")}</button><p>{t("Een simulatie maakt geen voortgang aan en verstuurt geen e-mail.", "Simulation creates no progress and sends no email.", "Eine Simulation erzeugt keinen Fortschritt und versendet keine E-Mail.", "La simulation ne crée aucune progression et n’envoie aucun e-mail.")}</p>{simulation !== undefined && <pre className="workspace-json">{JSON.stringify(simulation, null, 2)}</pre>}</details>}
    </>}
    {validation && <div className="flow-validation" role="status"><strong>{validation.valid ? t("De structuur is geldig", "Graph structure is valid", "Die Struktur ist gültig", "La structure du graphe est valide") : t("De structuur heeft aandacht nodig", "Graph needs attention", "Die Struktur erfordert Aufmerksamkeit", "Le graphe demande votre attention")}</strong><ul>{validationIssues(validation).map((item, i) => <li key={i}>{item.node ? <span className="ag-code">{item.node}</span> : null} {humanize(item.code.toLowerCase())}</li>)}</ul></div>}
    {preview && <div className="flow-email-preview"><h4>{preview.rendered.subject}</h4><iframe title={t("Voorbeeld van de e-mail", "Rendered email preview", "Vorschau der E-Mail", "Aperçu de l’e-mail rendu")} sandbox="" referrerPolicy="no-referrer" srcDoc={preview.rendered.html} /><details><summary>{t("Platte tekst", "Plain text", "Nur-Text", "Texte brut")}</summary><pre>{preview.rendered.text}</pre></details></div>}
    {impact && <div className="flow-impact"><CheckCircle2 size={22} /><div><strong>{t("Impact van publicatie", "Publication impact", "Auswirkungen der Veröffentlichung", "Impact de la publication")}</strong><p>{email ? t(`${impact.pinned_workflow_steps ?? 0} workflowstappen en ${impact.pinned_workflow_actions ?? 0} acties behouden hun bestaande verwijzingen.`, `${impact.pinned_workflow_steps ?? 0} workflow steps and ${impact.pinned_workflow_actions ?? 0} actions retain their existing references.`, `${impact.pinned_workflow_steps ?? 0} Workflow-Schritte und ${impact.pinned_workflow_actions ?? 0} Aktionen behalten ihre bestehenden Verweise.`) : t(`${impact.existing_instances ?? 0} bestaande instanties behouden hun startversie.`, `${impact.existing_instances ?? 0} existing instances retain their starting version.`, `${impact.existing_instances ?? 0} bestehende Instanzen behalten ihre Startversion.`)} {t("Nieuwe trajecten gebruiken de gepubliceerde revisie.", "New journeys use the published revision.", "Neue Abläufe verwenden die veröffentlichte Revision.", "Les nouveaux parcours utilisent la révision publiée.")}</p><p>{t("Publiceren vereist actuele Super Admin-rechten, een recente MFA-bevestiging en een reden van wijziging.", "Publishing requires current Super Admin permission, fresh MFA and a change reason.", "Die Veröffentlichung erfordert aktuelle Super-Admin-Rechte, eine frische MFA-Bestätigung und einen Änderungsgrund.", "La publication exige le droit Super Admin actuel, une nouvelle confirmation MFA et un motif de modification.")}</p>
      {canPublish && <div className="workspace-actions"><button disabled={busy || dirty || !!validation?.blockers.length || validation?.valid === false} onClick={() => void action("publish")}>{t("Revisie publiceren", "Publish revision", "Revision veröffentlichen", "Publier la révision")}</button><button disabled={busy || dirty} onClick={() => void action("rollback")}>{t("Gepubliceerde revisie herstellen", "Restore published revision", "Veröffentlichte Revision wiederherstellen", "Restaurer la révision publiée")}</button></div>}</div></div>}
    {email && record?.active_version_id && editable && <div className="workspace-actions"><p>{t("De test-e-mail gaat alleen naar je geverifieerde account.", "Test email goes only to your verified account.", "Die Test-E-Mail geht nur an Ihr verifiziertes Konto.", "L’e-mail de test n’est envoyé qu’à votre compte vérifié.")}</p><button disabled={busy || dirty || versionId !== record.active_version_id} onClick={() => void action("test-send")}>{t("Test naar mij sturen", "Send test to me", "Test an mich senden", "M’envoyer un test")}</button></div>}
    {delivery && <ApiState error={deliveryState.error} retry={deliveryState.reload}>{deliveryState.result && <p>{t("Verzending", "Delivery", "Versand", "Envoi")}: {deliveryState.result.data.status} {deliveryState.result.data.reason_code}</p>}<button onClick={deliveryState.reload}>{t("Verzendstatus vernieuwen", "Refresh delivery status", "Versandstatus aktualisieren", "Actualiser le statut d’envoi")}</button>{deliveryState.result?.data.can_retry && <button disabled={busy || reason.trim().length < 3} onClick={() => void action("retry-delivery")}>{t("Geblokkeerde verzending opnieuw proberen", "Retry blocked delivery", "Blockierten Versand erneut versuchen", "Relancer l’envoi bloqué")}</button>}</ApiState>}
    {email && editable && <DeliveryRecovery />}
    <Link className="ns-button" href={route.href(record?.id)}>{t("Annuleren", "Cancel", "Abbrechen", "Annuler")}</Link>
    {notice && <p role="status">{notice}</p>}{error !== undefined && <div role="alert"><p>{error instanceof ApiError || error instanceof TypeError ? errorMessage(error) : error instanceof Error ? error.message : errorMessage(error)}</p>{error instanceof ApiError && error.details != null && <pre className="workspace-json">{JSON.stringify(error.details, null, 2)}</pre>}{error instanceof ApiError && error.status === 409 && record && <button onClick={() => saved(record.id)}>{t("Laatst opgeslagen versie laden", "Reload latest saved record", "Zuletzt gespeicherte Version laden", "Recharger le dernier enregistrement")}</button>}{error instanceof ApiError && error.code === "MFA_REQUIRED" && <ApiState error={error} />}</div>}
  </section>;
}

function GraphEditor({ graph, update, locale, selectLocale, issues, scopeQuery }: {graph: Graph; update: (graph: Graph) => void; locale: string; selectLocale: (locale: string) => void; issues?: Validation; scopeQuery: string}) {
  const t = useT(); const useLocaleTerm = useLocale();
  const [selected, setSelected] = useState<string | undefined>(graph.steps[0]?.key);
  const [dragged, setDragged] = useState<number>();
  const [starterForm, setStarterForm] = useState<Definition>();
  const [starterEmail, setStarterEmail] = useState<Definition>();
  // Lookups are searched and paged on the server (LookupSelect), so every published form and template stays reachable.
  const published = { ...Object.fromEntries(new URLSearchParams(scopeQuery)), status: "active" };
  const revisionOption = (record: Definition) => record.active_version_id ? { value: record.active_version_id, label: `${record.name} · ${record.key} · ${record.active_version_id}` } : null;
  const step = graph.steps.find(s => s.key === selected);
  const edit = (patch: Partial<Step>) => update({ ...graph, steps: graph.steps.map(s => s.key === selected ? { ...s, ...patch } : s) });
  function move(from: number, to: number) { if (to < 0 || to >= graph.steps.length) return; const steps = [...graph.steps]; const [item] = steps.splice(from, 1); steps.splice(to, 0, item); update({ ...graph, steps }); }
  const journeyRole = graph.role_keys.length === 1 && ["buyer", "seller"].includes(graph.role_keys[0]) ? graph.role_keys[0] : undefined;
  function starter() {
    if (!journeyRole || !starterForm?.active_version_id || starterForm.key !== journeyRole + "_kyc" || (journeyRole === "buyer" && !starterEmail?.active_version_id)) return;
    const steps: Step[] = [initialGraph(journeyRole).steps[0], ...(journeyRole === "buyer" ? [initialGraph().steps[1], {key: "welcome_email", label_i18n: {en: starterEmail!.name}, type: "email", is_required: true, config: {email_template_version_id: starterEmail!.active_version_id}}] : []),
      {key: journeyRole + "_kyc", label_i18n: {en: journeyRole === "buyer" ? "Buyer KYC form" : "Seller KYC form"}, type: "form", is_required: true, config: {form_version_id: starterForm.active_version_id, completion_condition: {fact: `kyc.${journeyRole}.status`, op: "eq", value: "approved"}}},
      {key: "contract", label_i18n: {en: journeyRole === "buyer" ? "Contract #234" : "Seller contract ready"}, type: "contract", is_required: true, config: {display_label: journeyRole === "buyer" ? "Contract #234" : "Seller contract"}}, initialGraph().steps[2]];
    update({...graph, steps, edges: steps.slice(0, -1).map((s, i) => ({from: s.key, to: steps[i + 1].key, priority: 0, condition: true, is_default: true}))}); setSelected(steps[0].key);
  }
  return <><div className="flow-fields"><label>{t("Bewerkingstaal", "Editing language", "Bearbeitungssprache", "Langue d’édition")}<Select value={locale} onChange={e => { e.stopPropagation(); selectLocale(e.target.value); }}>{["en", "nl", "de", "fr"].map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</Select></label><label>{t("Standaardtaal", "Default language", "Standardsprache", "Langue par défaut")}<Select value={graph.locale} onChange={e => update({ ...graph, locale: e.target.value })}>{["en", "nl", "de", "fr"].map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</Select></label></div>
    {journeyRole && <div className="flow-starter"><LookupSelect<Definition> key={journeyRole} label={t("KYC-revisie voor de start", "Starter KYC revision", "KYC-Revision für den Start", "Révision KYC de départ")} path="/forms"
      params={{ ...published, q: journeyRole + "_kyc" }} searchParam={null} value={starterForm?.active_version_id ?? ""} onChange={(_, row) => setStarterForm(row)}
      toOption={form => form.key === journeyRole + "_kyc" ? revisionOption(form) : null} placeholder={`${t("Kies", "Select", "Auswählen:", "Sélectionner")} ${journeyRole}_kyc`} />
      {journeyRole === "buyer" && <LookupSelect<Definition> label={t("E-mailrevisie voor de start", "Starter email revision", "E-Mail-Revision für den Start", "Révision d’e-mail de départ")} path="/email-templates"
        params={published} searchParam="q" value={starterEmail?.active_version_id ?? ""} onChange={(_, row) => setStarterEmail(row)} toOption={revisionOption}
        placeholder={t("Kies het bedoelde e-mailsjabloon", "Select the intended email template", "Gewünschte E-Mail-Vorlage auswählen", "Sélectionnez le modèle d’e-mail prévu")} />}<button disabled={starterForm?.key !== journeyRole + "_kyc" || (journeyRole === "buyer" && !starterEmail)} onClick={starter}>{t(`Referentietraject ${journeyRole} laden`, `Load ${journeyRole} reference journey`, `Referenzablauf ${journeyRole} laden`, `Charger le parcours de référence ${journeyRole}`)}</button><p>{t("Vervangt het huidige canvas met de gekozen vaste revisies. Contract #234 is een weergavelabel; kies vóór publicatie een geïmplementeerde contractrevisie.", "Replaces the current canvas using the selected immutable revisions. Contract #234 is a display label; select an implemented contract revision before publication.", "Ersetzt die aktuelle Arbeitsfläche durch die gewählten unveränderlichen Revisionen. Contract #234 ist nur eine Anzeigebezeichnung; wählen Sie vor der Veröffentlichung eine implementierte Vertragsrevision.", "Remplace le canevas actuel par les révisions immuables sélectionnées. Contrat n° 234 est un libellé d’affichage ; sélectionnez une révision de contrat mise en œuvre avant la publication.")}</p></div>}
    <fieldset><legend>{t("Van toepassing op rollen", "Applicable roles", "Zutreffende Rollen", "Rôles concernés")}</legend><div className="flow-role-options">{roles.map(r => <label key={r}><input type="checkbox" checked={graph.role_keys.includes(r)} onChange={e => update({ ...graph, role_keys: e.target.checked ? [...graph.role_keys, r] : graph.role_keys.filter(key => key !== r) })} />{term(useLocaleTerm, "role", r)}</label>)}</div></fieldset>
    <div className="flow-designer"><div className="flow-canvas"><div className="flow-canvas-title"><GitBranch size={18} /><strong>{t("Trajectcanvas", "Journey canvas", "Ablauf-Arbeitsfläche", "Canevas du parcours")}</strong><span>{graph.steps.length} {t("stappen", "steps", "Schritte", "étapes")}</span></div><ol className="flow-nodes">{graph.steps.map((s, i) => <li key={s.key} draggable onDragStart={() => setDragged(i)} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragged !== undefined) move(dragged, i); setDragged(undefined); }}>
      <button className="flow-node" aria-pressed={selected === s.key} onClick={() => setSelected(s.key)}><span className="flow-number">{i + 1}</span><span><small>{stepName(s.type, t)} · {s.is_required ? t("Verplicht", "Required", "Pflicht", "Obligatoire") : t("Optioneel", "Optional", "Optional", "Facultatif")}</small><strong>{s.label_i18n[locale] ?? s.label_i18n.en ?? s.key}</strong></span></button>
      <div className="flow-node-tools"><button aria-label={t(`${s.key} omhoog`, `Move ${s.key} up`, `${s.key} nach oben`)} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={14} /></button><button aria-label={t(`${s.key} omlaag`, `Move ${s.key} down`, `${s.key} nach unten`)} disabled={i === graph.steps.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={14} /></button></div>
      <div className="flow-node-routes">{graph.edges.filter(edge => edge.from === s.key).map((edge, index) => <button key={index} onClick={() => setSelected(edge.to)}><span aria-hidden="true">↳ </span>{edge.is_default ? t("Standaard", "Default", "Standard", "Par défaut") : `${t("Vertakking", "Branch", "Zweig", "Branche")} ${edge.priority}`} → {graph.steps.find(target => target.key === edge.to)?.label_i18n[locale] ?? edge.to}</button>)}</div>
      {issues && validationIssues(issues).filter(issue => issue.node === s.key || issue.node?.startsWith("steps." + i)).map((issue, j) => <p role="status" className="flow-node-error" key={j}>{humanize(issue.code.toLowerCase())}</p>)}
    </li>)}</ol><button onClick={() => { const key = "step_" + crypto.randomUUID().replaceAll("-", "").slice(0, 8); update({ ...graph, steps: [...graph.steps, { key, label_i18n: { [locale]: t("Nieuwe stap", "New step", "Neuer Schritt", "Nouvelle étape") }, type: "manual", is_required: true }] }); setSelected(key); }}><Plus size={15} /> {t("Stap toevoegen", "Add step", "Schritt hinzufügen", "Ajouter une étape")}</button></div>
    <aside className="flow-inspector"><h4>{t("Stapinstellingen", "Step settings", "Schritteinstellungen", "Paramètres de l’étape")}</h4>{step && <div className="workspace-fields"><label>{t("Stapsleutel", "Step key", "Schrittschlüssel", "Clé de l’étape")}<input readOnly value={step.key} /></label><label>{t("Label", "Label", "Bezeichnung", "Libellé")} ({locale})<input value={step.label_i18n[locale] ?? ""} onChange={e => edit({ label_i18n: { ...step.label_i18n, [locale]: e.target.value } })} /></label><label>{t("Staptype", "Step type", "Schritttyp", "Type d’étape")}<Select value={step.type} onChange={e => edit({ type: e.target.value, config: e.target.value === "verify" ? {completion_condition: {fact: "email_verified", op: "eq", value: true}} : e.target.value === "timer" ? {delay_minutes: 60} : e.target.value === "form" ? {completion_condition: {fact: `form.${step.key}.status`, op: "in", value: ["submitted", "under_review", "approved"]}} : {} })}>{stepTypes.map(t => <option key={t}>{t}</option>)}</Select></label><label><input type="checkbox" checked={step.is_required} onChange={e => edit({ is_required: e.target.checked, ...(e.target.checked && step.config?.allow_skip ? {config: {...step.config, allow_skip: false}} : {}) })} />{t("Verplichte stap", "Required step", "Pflichtschritt", "Étape obligatoire")}</label>
      {step.type === "manual" && !step.is_required && <label><input type="checkbox" checked={step.config?.allow_skip === true} onChange={e => edit({config: {...step.config, allow_skip: e.target.checked}})} />{t("Expliciet overslaan toestaan", "Allow explicit skip", "Ausdrückliches Überspringen erlauben", "Autoriser le saut explicite")}</label>}
      {step.type === "timer" && <label>{t("Wachttijd (minuten)", "Wait duration (minutes)", "Wartezeit (Minuten)", "Durée d’attente (minutes)")}<input type="number" min={1} max={525600} value={Number(step.config?.delay_minutes ?? 60)} onChange={e => edit({config: {...step.config, delay_minutes: Number(e.target.value)}})} /></label>}
      <label>{t("Deadline (minuten)", "Deadline (minutes)", "Frist (Minuten)", "Délai (minutes)")}<input type="number" min={1} max={525600} value={step.timeout_minutes ?? ""} onChange={e => edit({ timeout_minutes: e.target.value ? Number(e.target.value) : null })} /></label><label>{t("Goedkeuringsrecht", "Approval permission", "Freigabeberechtigung", "Droit d’approbation")}<input value={step.permission_key ?? ""} onChange={e => edit({ permission_key: e.target.value || null })} placeholder={t("Geregistreerde rechtensleutel", "Registered permission key", "Registrierter Berechtigungsschlüssel", "Clé de droit enregistrée")} /></label>
      {["form", "email"].includes(step.type) && <LookupSelect<Definition> key={step.key + step.type} label={step.type === "form" ? t("Gepubliceerde formulierrevisie", "Published form revision", "Veröffentlichte Formularrevision", "Révision de formulaire publiée") : t("Gepubliceerde e-mailrevisie", "Published email revision", "Veröffentlichte E-Mail-Revision", "Révision d’e-mail publiée")}
        path={step.type === "form" ? "/forms" : "/email-templates"} params={published} searchParam="q" value={String(step.config?.[step.type === "form" ? "form_version_id" : "email_template_version_id"] ?? "")}
        onChange={next => edit({ config: { ...step.config, [step.type === "form" ? "form_version_id" : "email_template_version_id"]: next } })} toOption={revisionOption}
        placeholder={t("Kies een gepubliceerde revisie", "Select a published revision", "Veröffentlichte Revision auswählen", "Sélectionnez une révision publiée")} />}
      {["contract", "payment"].includes(step.type) && <p role="status">{t("De backend controleert de beschikbaarheid. Deze stap kan niet worden gepubliceerd zonder ingestelde provideradapter en vaste verwijzing.", "Availability is checked by the backend. This step cannot publish without its configured provider adapter and immutable reference.", "Die Verfügbarkeit prüft das Backend. Dieser Schritt kann ohne konfigurierten Anbieteradapter und unveränderlichen Verweis nicht veröffentlicht werden.", "La disponibilité est vérifiée par le serveur. Cette étape ne peut pas être publiée sans son adaptateur de prestataire configuré et sa référence immuable.")}</p>}
      {step.type === "contract" && <ContractWorkflowBinding key={step.key} locale={locale} config={step.config ?? {}} update={config => edit({config})} />}
      {["verify", "form"].includes(step.type) && <ConditionEditor value={step.config?.completion_condition ?? true} update={condition => edit({config: {...step.config, completion_condition: condition}})} />}
      <ActionEditor value={step.actions ?? []} update={actions => edit({actions})} scopeQuery={scopeQuery} />
      <details><summary>{t("Geavanceerde JSON-configuratie", "Advanced JSON configuration", "Erweiterte JSON-Konfiguration", "Configuration JSON avancée")}</summary><JsonField key={step.key + step.type} label={t("Voorwaarden en configuratie (JSON)", "Conditions and configuration JSON", "Bedingungen und Konfiguration (JSON)", "JSON des conditions et de la configuration")} value={step.config && !Array.isArray(step.config) ? step.config : {}} shape="object" update={config => edit({ config: config as Record<string, unknown> })} />
      <JsonField key={step.key + "actions"} label={t("Gekoppelde acties (JSON)", "Linked actions JSON", "Verknüpfte Aktionen (JSON)", "JSON des actions liées")} value={step.actions ?? []} shape="array" update={actions => edit({ actions: actions as unknown[] })} /></details>
      <button onClick={() => { update({ ...graph, steps: graph.steps.filter(s => s.key !== selected), edges: graph.edges.filter(e => e.from !== selected && e.to !== selected) }); setSelected(graph.steps.find(s => s.key !== selected)?.key); }}><Trash2 size={14} /> {t("Stap verwijderen", "Remove step", "Schritt entfernen", "Supprimer l’étape")}</button>
    </div>}</aside></div>
    <div className="flow-branches"><h4>{t("Verbindingen en vertakkingen", "Connections & branches", "Verbindungen & Verzweigungen", "Connexions et branches")}</h4><p>{t("Pijlen bepalen de uitvoeringsvolgorde. Kaarten herschikken verandert alleen de weergave.", "Arrows define execution order. Reordering cards changes their visual order only.", "Pfeile bestimmen die Ausführungsreihenfolge. Das Umsortieren der Karten ändert nur die Anzeige.", "Les flèches définissent l’ordre d’exécution. Réorganiser les cartes ne change que l’ordre visuel.")}</p>{graph.edges.map((edge, i) => <div className="flow-edge" key={i}><label>{t("Van", "From", "Von", "De")}<Select value={edge.from} onChange={e => update({ ...graph, edges: graph.edges.map((x, j) => j === i ? { ...x, from: e.target.value } : x) })}>{graph.steps.map(s => <option key={s.key}>{s.key}</option>)}</Select></label><span aria-hidden="true">→</span><label>{t("Naar", "To", "Nach", "Vers")}<Select value={edge.to} onChange={e => update({ ...graph, edges: graph.edges.map((x, j) => j === i ? { ...x, to: e.target.value } : x) })}>{graph.steps.map(s => <option key={s.key}>{s.key}</option>)}</Select></label><label>{t("Prioriteit", "Priority", "Priorität", "Priorité")}<input type="number" min={0} max={10000} value={edge.priority} onChange={e => update({...graph, edges: graph.edges.map((x, j) => j === i ? {...x, priority: Number(e.target.value)} : x)})} /></label><label><input type="checkbox" checked={edge.is_default} onChange={e => update({...graph, edges: graph.edges.map((x, j) => j === i ? {...x, is_default: e.target.checked, condition: e.target.checked ? true : x.condition} : x)})} />{t("Standaardroute", "Default route", "Standardroute", "Route par défaut")}</label>{!edge.is_default && <ConditionEditor value={edge.condition} update={condition => update({...graph, edges: graph.edges.map((x, j) => j === i ? {...x, condition} : x)})} />}<button aria-label={t(`Verbinding ${i + 1} verwijderen`, `Remove connection ${i + 1}`, `Verbindung ${i + 1} entfernen`)} onClick={() => update({ ...graph, edges: graph.edges.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></div>)}<button disabled={graph.steps.length < 2} onClick={() => update({ ...graph, edges: [...graph.edges, { from: graph.steps[0].key, to: graph.steps[1].key, priority: graph.edges.length, condition: true, is_default: true }] })}>{t("Verbinding toevoegen", "Add connection", "Verbindung hinzufügen", "Ajouter une connexion")}</button><details><summary>{t("Geavanceerde vertakkings-JSON", "Advanced branch JSON", "Erweitertes Verzweigungs-JSON", "JSON avancé des branches")}</summary><JsonField label={t("Prioriteiten, standaardroutes en voorwaarden (JSON)", "Branch priorities, defaults and conditions JSON", "Prioritäten, Standardrouten und Bedingungen (JSON)", "JSON des priorités, valeurs par défaut et conditions des branches")} value={graph.edges} shape="array" update={edges => update({ ...graph, edges: edges as Edge[] })} /></details></div>
  </>;
}

function JsonField({ label, value, shape, update }: {label: string; value: unknown; shape: "array" | "object"; update: (value: unknown) => void}) {
  const t = useT();
  const serialized = JSON.stringify(value, null, 2);
  const [text, setText] = useState(serialized);
  const [error, setError] = useState("");
  useEffect(() => { setText(serialized); }, [serialized]);
  return <label>{label}<textarea value={text} spellCheck={false} aria-invalid={!!error} onChange={e => {
    setText(e.target.value);
    try { const parsed = JSON.parse(e.target.value); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) !== (shape === "array") || (Array.isArray(parsed) && parsed.some(item => !item || typeof item !== "object" || Array.isArray(item)))) throw new Error(); e.target.setCustomValidity(""); setError(""); update(parsed); }
    catch { const message = shape === "array" ? t("Vul een geldige JSON-lijst in.", "Enter a valid JSON array.", "Geben Sie ein gültiges JSON-Array ein.", "Saisissez un tableau JSON valide.") : t("Vul een geldig JSON-object in.", "Enter a valid JSON object.", "Geben Sie ein gültiges JSON-Objekt ein.", "Saisissez un objet JSON valide."); e.target.setCustomValidity(message); setError(message); }
  }} />{error && <span role="alert">{error}</span>}</label>;
}

function MailEditor({ schema, update, locale, selectLocale }: {schema: MailSchema; update: (schema: MailSchema) => void; locale: string; selectLocale: (locale: string) => void}) {
  const t = useT();
  const sections = schema.body_structured_i18n[locale] ?? [];
  const [insertTarget, setInsertTarget] = useState("subject");
  function insert(variable: string) {
    const token = "{{" + variable + "}}";
    if (insertTarget === "subject") update({...schema, subject_i18n: {...schema.subject_i18n, [locale]: (schema.subject_i18n[locale] ?? "") + token}});
    else {
      const [id, field] = insertTarget.split(":");
      update({...schema, body_structured_i18n: {...schema.body_structured_i18n, [locale]: sections.map(s => s.id !== id ? s : field === "href" || field === "label" ? {...s, cta: {label: s.cta?.label ?? "", href: s.cta?.href ?? "", [field]: (s.cta?.[field] ?? "") + token}} : {...s, [field]: (field === "title" ? s.title : s.body ?? "") + token})}});
    }
  }
  return <><div className="flow-fields"><label>{t("Bewerkingstaal", "Editing language", "Bearbeitungssprache", "Langue d’édition")}<Select value={locale} onChange={e => { e.stopPropagation(); selectLocale(e.target.value); }}>{["en", "nl", "de", "fr"].map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</Select></label><label>{t("Standaardtaal", "Default language", "Standardsprache", "Langue par défaut")}<Select value={schema.default_locale} onChange={e => update({ ...schema, default_locale: e.target.value })}>{Object.keys(schema.subject_i18n).map(l => <option key={l}>{l}</option>)}</Select></label></div><label>{t("Onderwerp", "Subject", "Betreff", "Objet")} ({locale})<input value={schema.subject_i18n[locale] ?? ""} maxLength={500} onChange={e => update({ ...schema, subject_i18n: { ...schema.subject_i18n, [locale]: e.target.value }, body_structured_i18n: { ...schema.body_structured_i18n, [locale]: sections } })} /></label>
    <fieldset><legend>{t("Toegestane plaatshouders", "Allowed placeholders", "Erlaubte Platzhalter", "Variables autorisées")}</legend><div className="flow-role-options">{variables.map(v => <label key={v}><input type="checkbox" checked={schema.allowed_variables_json.includes(v)} onChange={e => update({ ...schema, allowed_variables_json: e.target.checked ? [...schema.allowed_variables_json, v] : schema.allowed_variables_json.filter(x => x !== v) })} /><code>{`{{${v}}}`}</code></label>)}</div><p>{t("Voeg een gedeclareerde plaatshouder in het gekozen veld in. Het merklogo wordt bij verzending uit het huidige primaire logo gehaald.", "Insert a declared placeholder into the selected field. The brand logo is resolved from the current primary logo when sent.", "Fügen Sie einen deklarierten Platzhalter in das gewählte Feld ein. Das Markenlogo wird beim Versand aus dem aktuellen Hauptlogo übernommen.", "Insérez une variable déclarée dans le champ sélectionné. Le logo de la marque est résolu à partir du logo principal actuel lors de l’envoi.")}</p></fieldset>
    <div className="flow-fields"><label>{t("Plaatshouder invoegen in", "Insert placeholder into", "Platzhalter einfügen in", "Insérer la variable dans")}<Select value={insertTarget} onChange={e => setInsertTarget(e.target.value)}><option value="subject">{t("E-mailonderwerp", "Email subject", "E-Mail-Betreff", "Objet de l’e-mail")}</option>{sections.flatMap(s => [<option key={s.id + "title"} value={s.id + ":title"}>{s.title || s.id} · {t("kop", "heading", "Überschrift", "titre")}</option>, <option key={s.id + "body"} value={s.id + ":body"}>{s.title || s.id} · {t("tekst", "body", "Text", "corps")}</option>, ...(s.cta ? [<option key={s.id + "href"} value={s.id + ":href"}>{s.title || s.id} · {t("knop-URL", "button URL", "Button-URL", "URL du bouton")}</option>, <option key={s.id + "label"} value={s.id + ":label"}>{s.title || s.id} · {t("knoptekst", "button text", "Button-Text", "texte du bouton")}</option>] : [])])}</Select></label><label>{t("Toegestane plaatshouder invoegen", "Insert allowed placeholder", "Erlaubten Platzhalter einfügen", "Insérer une variable autorisée")}<Select value="" onChange={e => {if(e.target.value) insert(e.target.value);}}><option value="">{t("Kies een plaatshouder", "Choose placeholder", "Platzhalter auswählen", "Choisir une variable")}</option>{schema.allowed_variables_json.map(v => <option key={v} value={v}>{"{{" + v + "}}"}</option>)}</Select></label></div>
    <SectionsEditor textOnly sections={sections} update={next => update({ ...schema, subject_i18n: { ...schema.subject_i18n, [locale]: schema.subject_i18n[locale] ?? "" }, body_structured_i18n: { ...schema.body_structured_i18n, [locale]: next } })} />
  </>;
}
