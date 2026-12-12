"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, mutation } from "../api-client";
import { AdminEmpty, AdminModule, AdminStatus } from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { OfficeIntakeReview } from "./office-intake-review";
import { OfficeReplyReview } from "./office-reply-review";
import { OfficeEvidence } from "./office-evidence";
import { OfficeAsk } from "./office-ask";
import { OfficeAssignSnooze } from "./office-assign";
import { useSearchParams } from "next/navigation";
import { officeGerman } from "./office-translations";
import { frenchFallback } from "../i18n-fr";
import { useSession } from "./session-workspace";
import "./office.css";
import "../admin-center.css";
import { AlarmClock, ArrowRight, Bot, CalendarClock, CheckCircle2, CircleCheck, Clock, Cpu, FileSignature, Inbox, ListChecks, MessageSquare, Pencil, Receipt, Search, ShieldCheck, Sparkles, TriangleAlert, User, XCircle } from "lucide-react";
import { EmptyState, Skeleton, StatusBadge, statusTone } from "./ui";
import { humanize, statusLabel, term } from "../i18n-terms";

export type { Locale } from "../i18n";
import type { Locale } from "../i18n";
export const tr = (locale: Locale) => (en: string, nl: string, de?: string, fr?: string) => locale === "nl" ? nl : locale === "de" ? de ?? officeGerman[en] ?? en : locale === "fr" ? fr ?? frenchFallback[en] ?? en : en;
export const datetime = (value: string | null | undefined, locale: Locale) => value
  ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date(value))
  : "—";

type Item = {
  id: string; kind: string; title: string; entity: { type: string; id: string };
  priority: string; due_at: string | null; evidence_count: number; confidence?: number | null;
  ai_run_id: string | null; approval_required: boolean; state_version: number;
  status: "open" | "snoozed"; assignee_id: number | null; snoozed_until: string | null;
};
type Brief = { date: string; narrative: string | null; summary: { total: number; due_today: number; overdue: number; tomorrow_visits: number; unassigned: number } };
type Proposal = {
  id: string; source_version: string; suggestion: Record<string, unknown>;
  evidence: { type: string; id: string; at?: string | null }[]; review_status: string; version: number; expires_at: string | null;
  evidence_sources?: { type: string; id: string; at?: string | null; url: string | null }[];
};
type Run = { model_id: string; status: string; attempts: number; input_tokens: number; output_tokens: number; cached_tokens: number; prompt_version: string; schema_version: string; cost_usd_minor: number | null; error_code: string | null };

export function Metrics({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className="office-metrics">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl>;
}

export function DataValue({ value }: { value: unknown }) {
  if (value == null) return <>—</>;
  if (typeof value !== "object") return <>{String(value)}</>;
  const flat = (item: unknown) => item == null || typeof item !== "object";
  if (Array.isArray(value) && value.every(flat)) return <>{value.length ? value.map(String).join(", ") : "—"}</>;
  const entries = Array.isArray(value) ? [] : Object.entries(value as Record<string, unknown>);
  // Simple records read as "name: value" lines; anything deeper stays available as technical detail, never as the main view.
  if (entries.length && entries.every(([, item]) => flat(item))) return <ul className="office-pairs">{entries.map(([key, item]) => <li key={key}><span>{key.replaceAll("_", " ")}</span> <strong>{item == null ? "—" : String(item)}</strong></li>)}</ul>;
  return <details className="office-json-details"><summary>{Array.isArray(value) ? value.length + " ×" : entries.length + " ×"} …</summary><pre className="office-json">{JSON.stringify(value, null, 2)}</pre></details>;
}

export function Feedback({ fault, locale, reload }: { fault: unknown; locale: Locale; reload?: () => void }) {
  if (!fault) return null;
  return <div><ApiState error={fault} />{reload && fault instanceof ApiError && fault.status === 409 &&
    <button type="button" onClick={reload}>{tr(locale)("Reload latest version", "Laatste versie herladen")}</button>}</div>;
}

export function useOfficeAction() {
  const [fault, setFault] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const perform = async (action: () => Promise<unknown>, done: () => void) => {
    setBusy(true); setFault(undefined);
    try { await action(); done(); } catch (error) { setFault(error); }
    finally { setBusy(false); }
  };
  return { perform, busy, fault, clearFault: () => setFault(undefined) };
}

export function OfficeLanguage({ locale, onChange }: { locale: Locale; onChange: (locale: Locale) => void }) {
  return <label className="office-language">{tr(locale)("Office language", "Kantoortaal")}<Select value={locale} onChange={event => onChange(event.target.value as Locale)}>
    <option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option><option value="fr">Français</option>
  </Select></label>;
}

export function useOfficeLocale(initialLocale: Locale) {
  const [locale, setLocale] = useState(initialLocale);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("office-locale");
      if (saved === "nl" || saved === "en" || saved === "de" || saved === "fr") setLocale(saved);
    } catch { /* Language selection also works without browser storage. */ }
  }, []);
  const changeLocale = (value: Locale) => {
    setLocale(value);
    try { sessionStorage.setItem("office-locale", value); } catch { /* Optional preference storage. */ }
  };
  return [locale, changeLocale] as const;
}

export function AiOffice({ locale: initialLocale }: { locale: Locale }) {
  const [locale, setLocale] = useOfficeLocale(initialLocale);
  const { account, platformAdmin, revision } = useSession();
  const t = tr(locale);
  const ask = useSearchParams().get("ask") ?? undefined;
  return <AdminModule title={t("AI Office", "AI-kantoor")} description={t("Review the work your office needs to do.", "Bekijk het werk dat uw kantoor moet doen.")}>
    <OfficeLanguage locale={locale} onChange={setLocale} />
    {platformAdmin || account.capabilities.includes("office.view") ? <><OfficeAsk key={ask} locale={locale} initial={ask} /><Worklist key={revision} locale={locale} /></>
      : <p role="alert">{t("Your current role cannot access the AI Office.", "Uw huidige rol heeft geen toegang tot het AI-kantoor.")}</p>}
  </AdminModule>;
}

const kinds: Record<string, [string, string]> = {
  seller_draft_review: ["Seller draft", "Verkopersconcept"], same_vessel_candidate: ["Possible duplicate vessel", "Mogelijk hetzelfde jacht"],
  unmatched_inquiry: ["Unmatched inquiry", "Ongekoppelde aanvraag"], pending_reply_draft: ["Reply draft", "Conceptantwoord"],
  overdue_callback: ["Callback", "Terugbelactie"], viewing_needs_slot: ["Viewing request", "Bezichtigingsaanvraag"],
  tomorrow_visit: ["Visit tomorrow", "Bezoek morgen"], kyc_blocker: ["KYC review", "KYC-beoordeling"],
  contract_approval: ["Contract approval", "Contractgoedkeuring"], unsigned_contract: ["Unsigned contract", "Ongetekend contract"],
  contract_issue: ["Contract issue", "Contractprobleem"], unpaid_invoice: ["Unpaid invoice", "Onbetaalde factuur"],
  ai_proposal_review: ["AI proposal", "AI-voorstel"], failed_webhook: ["Failed webhook", "Mislukte webhook"],
  stuck_queue: ["Queue delay", "Wachtrijvertraging"], incident: ["Incident", "Incident"],
};

const kindIcon: Record<string, [typeof Inbox, string]> = {
  seller_draft_review: [Pencil, "accent"], same_vessel_candidate: [Search, "amber"], unmatched_inquiry: [Inbox, "sky"], pending_reply_draft: [MessageSquare, "violet"],
  overdue_callback: [AlarmClock, "rose"], viewing_needs_slot: [CalendarClock, "sky"], tomorrow_visit: [CalendarClock, "emerald"], kyc_blocker: [ShieldCheck, "violet"],
  contract_approval: [FileSignature, "accent"], unsigned_contract: [FileSignature, "amber"], contract_issue: [TriangleAlert, "rose"], unpaid_invoice: [Receipt, "amber"],
  ai_proposal_review: [Sparkles, "violet"], failed_webhook: [TriangleAlert, "rose"], stuck_queue: [Clock, "amber"], incident: [TriangleAlert, "rose"],
};
const priorityTone = (priority: string) => priority === "urgent" || priority === "high" ? "danger" : priority === "normal" || priority === "medium" ? "info" : "neutral";

/** AI summary block: key points from the brief plus a next-steps checklist, clearly labelled as an AI suggestion. */
function BriefSummary({ summary, items, locale, open }: { summary?: Brief; items: Item[]; locale: Locale; open: (id: string) => void }) {
  const t = tr(locale);
  const next = items.slice(0, 5);
  const stats: [string, number, string][] = summary ? [
    [t("Open", "Open", "Offen", "Ouvertes"), summary.summary.total, "accent"], [t("Due today", "Vandaag", "Heute fällig", "Aujourd’hui"), summary.summary.due_today, "sky"],
    [t("Overdue", "Te laat", "Überfällig", "En retard"), summary.summary.overdue, "rose"], [t("Visits tomorrow", "Bezoeken morgen", "Besuche morgen", "Visites demain"), summary.summary.tomorrow_visits, "emerald"],
    [t("Unassigned", "Niet toegewezen", "Nicht zugewiesen", "Non attribuées"), summary.summary.unassigned, "amber"]] : [];
  return <section className="ui-card ai-brief">
    <header className="ui-card-head"><span className="ui-card-icon ui-chip-violet" aria-hidden="true"><Sparkles size={17} /></span>
      <div className="ui-card-titles"><h2>{t("Today in your office", "Vandaag op kantoor", "Heute im Büro", "Aujourd’hui au bureau")}</h2><p>{summary ? new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date(summary.date + "T12:00:00Z")) : ""}</p></div>
      <div className="ui-card-action"><span className="ai-tag" style={{ color: "var(--ui-violet)" }}><Bot size={13} aria-hidden="true" />{t("AI suggestion", "AI-suggestie", "KI-Vorschlag", "Suggestion IA")}</span></div></header>
    <div className="ui-card-body ai-brief-body">
      <div>
        <h3 className="ai-brief-h">{t("Key points", "Belangrijkste punten", "Wichtigste Punkte", "Points clés")}</h3>
        <div className="ai-stats">{stats.map(([label, value, tone]) => <div key={label} className="ai-stat"><span className={`ai-stat-dot ui-chip-${tone}`} aria-hidden="true" /><b>{value}</b><span>{label}</span></div>)}</div>
        {summary?.narrative ? <p className="ai-narrative">{summary.narrative}</p>
          : <p className="ag-muted" style={{ marginTop: 12 }}>{t("No AI narrative for today yet. It appears once the AI service is connected; the counts above come straight from your records.", "Nog geen AI-samenvatting voor vandaag. Die verschijnt zodra de AI-dienst is gekoppeld; de aantallen hierboven komen rechtstreeks uit je dossiers.", "Noch keine KI-Zusammenfassung für heute. Sie erscheint, sobald der KI-Dienst verbunden ist; die Zahlen oben stammen direkt aus Ihren Daten.", "Pas encore de synthèse IA pour aujourd’hui. Elle apparaîtra une fois le service IA connecté ; les chiffres ci-dessus proviennent directement de vos dossiers.")}</p>}
      </div>
      <div>
        <h3 className="ai-brief-h">{t("Next steps", "Volgende stappen", "Nächste Schritte", "Prochaines étapes")}</h3>
        {next.length ? <ul className="ai-checklist">{next.map(item => { const [Icon, tone] = kindIcon[item.kind] ?? [ListChecks, "neutral"];
          return <li key={item.id}><button type="button" onClick={() => open(item.id)}><span className={`ai-check ui-chip-${tone}`} aria-hidden="true"><Icon size={14} /></span><span className="ai-check-text">{locale !== "en" && kinds[item.kind] ? t(...kinds[item.kind]) : item.title}<small>{item.due_at ? datetime(item.due_at, locale) : t("No deadline", "Geen deadline", "Keine Frist", "Sans échéance")}</small></span><ArrowRight size={15} aria-hidden="true" /></button></li>; })}</ul>
          : <p className="ag-muted">{t("Nothing waiting. Well done.", "Niets wacht op je. Goed bezig.", "Nichts wartet. Gut gemacht.", "Rien en attente. Bravo.")}</p>}
      </div>
    </div>
  </section>;
}

function Worklist({ locale }: { locale: Locale }) {
  const { account, platformAdmin } = useSession();
  const canAct = platformAdmin || account.capabilities.includes("office.act");
  const bulk = useOfficeAction();
  const [checked, setChecked] = useState<Record<string, number>>({});
  const t = tr(locale);
  const [status, setStatus] = useState("open");
  const [mine, setMine] = useState(false);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const route=useResourcePage("office/actions"),selected=route.id;
  const setSelected=(value:string|undefined)=>route.open(value);
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const brief = useApi<Brief>("/office/brief");
  const params = new URLSearchParams({ status:selected?"all":status });
  if (mine) params.set("assignee", "me");
  if (kind) params.set("type", kind);
  const list = useApi<Item[]>(!selected && search ? "/office/search?" + new URLSearchParams({ q: search }) : "/office/actions?" + params);
  const summary = brief.result?.data;
  const refresh = () => { setDirty(false);setSelected(undefined); setChecked({}); bulk.clearFault(); list.reload(); brief.reload(); };
  const visible = list.result?.data ?? [];
  const selection = visible.filter(item => Object.hasOwn(checked, item.id));
  const bulkUpdate = (changes: object) => void bulk.perform(() => mutation("/office/actions/bulk", "POST", {
    items: selection.map(item => ({ id: item.id, expected_version: checked[item.id] })), changes,
  }), refresh);
  const selectedItem=visible.find(item=>item.id===selected);
  if(selected)return <div className="office-area"><ResourcePage title={selectedItem?(selectedItem.title.endsWith("crm.next_action")?t("AI proposal: next action","AI-voorstel: volgende actie","KI-Vorschlag: nächste Aktion","Proposition IA : prochaine action"):locale!=="en"&&kinds[selectedItem.kind]?t(...kinds[selectedItem.kind]):selectedItem.title):t("Work item","Werktaak")} back={route.href()} edit={canAct&&!route.editing?route.href(selected,true):undefined}><ApiState error={list.error} retry={list.reload}>{list.result&&(selectedItem?<section className="workspace-panel"><AdminStatus value={selectedItem.status}/><p>{selectedItem.entity.type==="case"?<Link href={`/${locale}/dashboard/sales/dossiers/${encodeURIComponent(selectedItem.entity.id)}`}>{t("Open dossier","Dossier openen","Akte öffnen","Ouvrir le dossier")} #{selectedItem.entity.id.slice(-8)}</Link>:<>{humanize(selectedItem.entity.type)} · {selectedItem.entity.id}</>}</p><Metrics entries={[[t("Due (Amsterdam)","Deadline (Amsterdam)"),datetime(selectedItem.due_at,locale)],[t("Evidence","Bronnen"),selectedItem.evidence_count],[t("Assigned to","Toegewezen aan"),selectedItem.assignee_id??"—"]]}/><fieldset disabled={!route.editing||!canAct} onChangeCapture={event=>{if((event.target as HTMLElement).closest("form"))setDirty(true);}}><legend>{t("Work item actions","Taakacties")}</legend><ItemDetail item={selectedItem} locale={locale} refresh={refresh}/></fieldset></section>:<p role="alert">{t("This item is no longer in the current worklist.","Deze taak staat niet meer in de huidige werklijst.")}</p>)}</ApiState></ResourcePage></div>;
  return <div className="office-area ag-stack">
    <ApiState error={brief.error} retry={brief.reload}>{!summary && !brief.error ? <Skeleton rows={3} height={28} /> : <BriefSummary summary={summary} items={!search && status === "open" ? visible : []} locale={locale} open={id => setSelected(id)} />}</ApiState>
    <section onChangeCapture={event => {
      if ((event.target as HTMLElement).closest(".office-filters")) setChecked({});
    }} className="ag-stack">
      <div className="ag-toolbar office-filters">
        <form className="ag-search" role="search" onSubmit={event => {
          event.preventDefault();
          const query = String(new FormData(event.currentTarget).get("q")).trim();
          if (query.length >= 2) { setSearch(query); setSelected(undefined); setChecked({}); }
        }}><Search size={16} aria-hidden="true" /><input name="q" type="search" minLength={2} maxLength={100} required placeholder={t("Search open work…", "Zoek open werk…", "Offene Arbeit suchen…", "Rechercher le travail ouvert…")} aria-label={t("Search open work", "Zoek open werk", "Offene Arbeit suchen", "Rechercher le travail ouvert")} /></form>
        {search ? <button type="button" className="ag-btn ag-btn-ghost" onClick={() => { setSearch(""); setSelected(undefined); setChecked({}); }}>{t("Clear search", "Zoekopdracht wissen", "Suche zurücksetzen", "Effacer la recherche")}</button> : <>
          <nav className="ag-seg" aria-label={t("Status", "Status", "Status", "Statut")}>{([["open", t("Open", "Open", "Offen", "Ouvertes")], ["snoozed", t("Snoozed", "Uitgesteld", "Zurückgestellt", "Reportées")], ["all", t("All", "Alles", "Alle", "Toutes")]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => { setStatus(value); setSelected(undefined); setChecked({}); }}>{label}</button>)}</nav>
          <Select className="ag-select" value={kind} aria-label={t("Type", "Type", "Typ", "Type")} onChange={event => { setKind(event.target.value); setSelected(undefined); setChecked({}); }}>
            <option value="">{t("All work", "Alle taken", "Alle Aufgaben", "Toutes les tâches")}</option>
            {Object.entries(kinds).map(([key, name]) => <option key={key} value={key}>{t(...name)}</option>)}
          </Select>
          <button type="button" className="ag-btn" aria-pressed={mine} onClick={() => { setMine(!mine); setSelected(undefined); setChecked({}); }}><User size={15} aria-hidden="true" />{mine ? "✓ " : ""}{t("Assigned to me", "Aan mij toegewezen", "Mir zugewiesen", "Qui me sont attribuées")}</button>
        </>}
      </div>
      {canAct && selection.length > 0 && <div className="ag-row ui-card" style={{ padding: "10px 14px", flexWrap: "wrap" }}>
        <span role="status" className="ag-cell">{t("Selected", "Geselecteerd", "Ausgewählt", "Sélection")}: {selection.length} / 25</span><span className="ag-spacer" />
        <button type="button" className="ag-btn" disabled={bulk.busy} onClick={() => bulkUpdate({ assignee_id: Number(account.id) })}>{t("Assign to me", "Aan mij toewijzen", "Mir zuweisen", "M’attribuer")}</button>
        <button type="button" className="ag-btn" disabled={bulk.busy} onClick={() => bulkUpdate({ assignee_id: null })}>{t("Unassign", "Toewijzing wissen", "Zuweisung aufheben", "Retirer l’attribution")}</button>
        <button type="button" className="ag-btn" disabled={bulk.busy} onClick={() => bulkUpdate({ snoozed_until: new Date(Date.now() + 86400000).toISOString() })}>{t("Snooze 24 hours", "24 uur uitstellen", "24 Stunden zurückstellen", "Reporter de 24 h")}</button>
        <button type="button" className="ag-btn ag-btn-ghost" disabled={bulk.busy} onClick={() => setChecked({})}>{t("Clear selection", "Selectie wissen", "Auswahl aufheben", "Effacer la sélection")}</button>
        <OfficeAssignSnooze locale={locale} busy={bulk.busy} onAssign={assignee_id => bulkUpdate({ assignee_id })} onSnooze={snoozed_until => bulkUpdate({ snoozed_until })} />
      </div>}
      <Feedback fault={bulk.fault} locale={locale} reload={refresh} />
      <ApiState error={list.error} retry={refresh}>{!list.result && !list.error && <Skeleton rows={4} height={52} />}{list.result && (list.result.data.length ? <div className="ag-list" style={{ ["--ag-cols" as string]: (canAct ? "28px " : "") + "minmax(0,2.4fr) 120px minmax(0,1fr) 110px 24px" }}>
        <div className="ag-list-head" aria-hidden="true">{canAct && <span />}<span>{t("Work item", "Taak", "Aufgabe", "Tâche")}</span><span>{t("Priority", "Prioriteit", "Priorität", "Priorité")}</span><span>{t("Due", "Deadline", "Fällig", "Échéance")}</span><span>{t("AI confidence", "AI-zekerheid", "KI-Sicherheit", "Confiance IA")}</span><span /></div>
        {list.result.data.map((item, index) => { const [Icon, tone] = kindIcon[item.kind] ?? [ListChecks, "neutral"];
          return <div className="ag-list-row" key={item.id + ":" + index}>
            {canAct && <input type="checkbox" aria-label={t("Select", "Selecteren", "Auswählen", "Sélectionner") + ": " + item.title} checked={Object.hasOwn(checked, item.id)} disabled={bulk.busy || (!Object.hasOwn(checked, item.id) && selection.length >= 25)}
              onChange={event => setChecked(current => { const next = { ...current }; if (event.target.checked) next[item.id] = item.state_version; else delete next[item.id]; return next; })} />}
            <button type="button" className="ag-person ai-row-open" onClick={() => setSelected(item.id)}><span className={`ag-tile-icon ui-chip-${tone}`} aria-hidden="true"><Icon size={17} /></span><span style={{ minWidth: 0 }}><strong>{locale !== "en" && kinds[item.kind] ? t(...kinds[item.kind]) : item.title}</strong><span className="ag-muted">{humanize(item.entity.type)} · {item.entity.id.slice(-8)}{item.evidence_count ? " · " + item.evidence_count + " " + t("sources", "bronnen", "Quellen", "sources") : ""}</span></span></button>
            <span><StatusBadge tone={priorityTone(item.priority)}>{statusLabel(locale, item.priority)}</StatusBadge></span>
            <span className="ag-cell">{datetime(item.due_at, locale)}</span>
            <span>{item.confidence == null ? <span className="ag-muted">—</span> : <span className="ai-tag" style={{ color: "var(--ui-violet)" }}><Sparkles size={12} aria-hidden="true" />{new Intl.NumberFormat(locale, { style: "percent" }).format(item.confidence)}</span>}</span>
            <ArrowRight size={15} className="ag-chevron" aria-hidden="true" />
          </div>; })}
      </div> : <EmptyState icon={<CircleCheck size={22} />} title={t("Nothing to do here", "Hier is niets te doen", "Hier gibt es nichts zu tun", "Rien à faire ici")}>{t("No work items match these filters.", "Geen taken voldoen aan deze filters.", "Keine Aufgaben entsprechen diesen Filtern.", "Aucune tâche ne correspond à ces filtres.")}</EmptyState>)}</ApiState>
    </section>
  </div>;
}

const workspaces: Record<string, string> = {
  unmatched_inquiry: "chat", pending_reply_draft: "chat", viewing_needs_slot: "admin/schedule", tomorrow_visit: "admin/schedule",
  kyc_blocker: "admin/forms/reviews", failed_webhook: "admin/ops/webhooks", stuck_queue: "admin/ops/queues", incident: "admin/ops/incidents",
};

function ItemDetail({ item, locale, refresh }: { item: Item; locale: Locale; refresh: () => void }) {
  const { account, platformAdmin, scopeQuery } = useSession();
  const t = tr(locale);
  const action = useOfficeAction();
  const update = (body: object) => void action.perform(() => mutation("/office/actions/" + encodeURIComponent(item.id), "PATCH", body, item.state_version), refresh);
  const proposal = item.kind === "ai_proposal_review" ? item.id.split(":")[1] : null;
  const workspace = workspaces[item.kind];
  const params = new URLSearchParams(scopeQuery);
  if (workspace === "chat") params.set("conversation", item.entity.id);
  return <div className="office-detail">
    {item.snoozed_until && <p>{t("Snoozed until", "Uitgesteld tot")} {datetime(item.snoozed_until, locale)}</p>}
    {workspace && <p><Link href={"/" + locale + "/dashboard/" + workspace + (params.size ? "?" + params : "")}>{t("Open source workspace", "Open bronwerkruimte")}</Link></p>}
    {item.kind === "seller_draft_review" && <OfficeIntakeReview id={item.entity.id} locale={locale} onReviewed={refresh} />}
    {item.kind === "pending_reply_draft" && <OfficeReplyReview id={item.entity.id} locale={locale} />}
    {!workspace && !proposal && item.kind !== "seller_draft_review" && <p>{t("Complete this item in its owning workflow.", "Rond deze taak af in de bijbehorende workflow.")}</p>}
    {proposal && <ProposalReview id={proposal} locale={locale} refresh={refresh} />}
    {item.ai_run_id && <RunDetails id={item.ai_run_id} locale={locale} />}
    {(platformAdmin || account.capabilities.includes("office.act")) && <div className="office-toolbar">
      {String(item.assignee_id) === String(account.id)
        ? <button type="button" disabled={action.busy} onClick={() => update({ assignee_id: null })}>{t("Unassign", "Toewijzing wissen")}</button>
        : <button type="button" disabled={action.busy} onClick={() => update({ assignee_id: Number(account.id) })}>{t("Assign to me", "Aan mij toewijzen")}</button>}
      <button type="button" disabled={action.busy} onClick={() => update({ snoozed_until: item.status === "snoozed" ? null : new Date(Date.now() + 86400000).toISOString() })}>
        {item.status === "snoozed" ? t("End snooze", "Uitstel beëindigen", "Zurückstellung beenden", "Mettre fin au report") : t("Snooze 24 hours", "24 uur uitstellen", "24 Stunden zurückstellen", "Reporter de 24 h")}</button>
      <OfficeAssignSnooze locale={locale} busy={action.busy} onAssign={assignee_id => update({ assignee_id })} onSnooze={snoozed_until => update({ snoozed_until })} />
    </div>}
    <Feedback fault={action.fault} locale={locale} reload={refresh} />
  </div>;
}

function ProposalReview({ id, locale, refresh }: { id: string; locale: Locale; refresh: () => void }) {
  const path = "/ai/proposals/" + encodeURIComponent(id);
  const state = useApi<Proposal>(path);
  const proposal = state.result?.data;
  return <ApiState error={state.error} retry={state.reload}>{proposal &&
    <ProposalForm key={proposal.version} path={path} proposal={proposal} locale={locale} refresh={refresh} reload={state.reload} />
  }</ApiState>;
}

function ProposalForm({ path, proposal, locale, refresh, reload }: { path: string; proposal: Proposal; locale: Locale; refresh: () => void; reload: () => void }) {
  const t = tr(locale);
  const amount = typeof proposal.suggestion.amount_minor === "number" && proposal.suggestion.currency === "EUR"
    ? new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(proposal.suggestion.amount_minor / 100) : null;
  const s = proposal.suggestion;
  const title = s.title && typeof s.title === "object" ? s.title as Record<string, string> : null;
  const nextAction: [string, ReactNode][] | null = typeof s.action_code === "string" && title ? [
    [t("Suggested action", "Voorgestelde actie", "Vorgeschlagene Aktion", "Action proposée"), title[locale] ?? title.nl ?? title.en ?? "—"],
    [t("Due", "Uiterlijk", "Fällig", "Échéance"), typeof s.due_at === "string" ? datetime(s.due_at, locale) : "—"],
    ...(typeof s.stage === "string" ? [[t("Stage", "Fase", "Phase", "Étape"), term(locale, "caseStage", s.stage)] as [string, ReactNode]] : []),
  ] : null;
  const [decision, setDecision] = useState("approve");
  const action = useOfficeAction();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void action.perform(() => {
      let correction: unknown;
      if (decision === "edit") {
        try {
          correction = Object.fromEntries(Object.entries(proposal.suggestion).map(([key, value]) =>
            [key, typeof value === "string" ? fields.get("fix:" + key) : JSON.parse(String(fields.get("fix:" + key)))]));
        } catch {
          throw new ApiError(422, "INVALID_EVIDENCE", t("Check the format of the corrected values.", "Controleer het formaat van de gecorrigeerde waarden."));
        }
      }
      return mutation(path + "/decision", "POST", { decision, expected_version: proposal.version, reason: fields.get("reason"), correction });
    }, refresh);
  };
  const approved = ["approved", "edited", "executed"].includes(proposal.review_status), rejected = proposal.review_status === "rejected";
  return <div className="ag-stack">
    <div className={approved ? "ai-approved" : "ai-suggestion"}>
      <div className="ag-row"><span className="ai-tag">{approved ? <CheckCircle2 size={13} aria-hidden="true" /> : rejected ? <XCircle size={13} aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}{approved ? t("Approved action", "Goedgekeurde actie", "Freigegebene Aktion", "Action approuvée") : rejected ? t("Rejected suggestion", "Afgewezen suggestie", "Abgelehnter Vorschlag", "Suggestion rejetée") : t("AI suggestion — not executed", "AI-suggestie — nog niet uitgevoerd", "KI-Vorschlag — nicht ausgeführt", "Suggestion IA — non exécutée")}</span><span className="ag-spacer" /><StatusBadge tone={statusTone(proposal.review_status)}>{statusLabel(locale, proposal.review_status)}</StatusBadge></div>
      {amount && <p style={{ margin: "10px 0 0", font: "600 22px var(--ui-font)" }}>{amount}</p>}
      <dl className="ag-meta-grid" style={{ marginTop: 12 }}>{nextAction ? nextAction.map(([label, value]) => <div className="ui-meta" key={label}><dt>{label}</dt><dd>{value}</dd></div>) : Object.entries(proposal.suggestion).map(([key, value]) => <div className="ui-meta" key={key}><dt>{humanize(key)}</dt><dd><DataValue value={value} /></dd></div>)}</dl>
      {!approved && !rejected && <p className="ag-muted" style={{ margin: "10px 0 0" }}>{t("Nothing changes in your records until a person approves this.", "Er verandert niets in je dossiers totdat iemand dit goedkeurt.", "In Ihren Daten ändert sich nichts, bis eine Person zustimmt.", "Rien ne change dans vos dossiers tant qu’une personne n’a pas approuvé.")}</p>}
    </div>
    <div className="office-columns">
      <section><h4>{t("Evidence references", "Bronverwijzingen")}</h4>
        {proposal.evidence.length ? <ul>{proposal.evidence.map((ref, index) => <li key={index}>{ref.type}: {ref.id}{ref.at && <> · {datetime(ref.at, locale)}</>}</li>)}</ul>
          : <p>{t("No evidence references returned.", "Geen bronverwijzingen ontvangen.")}</p>}
        <OfficeEvidence sources={proposal.evidence_sources ?? []} locale={locale} />
        <p>{t("Source revision", "Bronversie")}: {proposal.source_version}</p>
      </section>
    </div>
    {proposal.review_status === "pending" && (!proposal.expires_at || Date.parse(proposal.expires_at) > Date.now()) &&
      <form className="office-fields" onSubmit={submit}>
        <div className="kyc-choices" role="radiogroup" aria-label={t("Decision", "Beslissing", "Entscheidung", "Décision")}>{([["approve", CheckCircle2, "success", t("Approve and execute", "Goedkeuren en uitvoeren", "Freigeben und ausführen", "Approuver et exécuter")], ["edit", Pencil, "warning", t("Correct, then approve", "Corrigeren en goedkeuren", "Korrigieren und freigeben", "Corriger puis approuver")], ["reject", XCircle, "danger", t("Reject suggestion", "Suggestie afwijzen", "Vorschlag ablehnen", "Rejeter la suggestion")]] as const).map(([value, Icon, tone, label]) =>
          <button key={value} type="button" role="radio" aria-checked={decision === value} className={`kyc-choice kyc-choice-${tone}`} onClick={() => setDecision(value)}><Icon size={17} aria-hidden="true" />{label}</button>)}</div>
        {decision === "edit" && Object.entries(proposal.suggestion).map(([key, value]) => <label key={key}>{humanize(key)}
          <textarea name={"fix:" + key} rows={2} defaultValue={typeof value === "string" ? value : JSON.stringify(value)} />
        </label>)}
        <label>{t("Reason", "Reden")}<textarea name="reason" required minLength={5} maxLength={500} rows={3} /></label>
        <button className="ag-btn ag-btn-primary" disabled={action.busy}>{t("Record decision", "Beslissing vastleggen", "Entscheidung speichern", "Enregistrer la décision")}</button>
      </form>}
    <Feedback fault={action.fault} locale={locale} reload={reload} />
  </div>;
}

function RunDetails({ id, locale }: { id: string; locale: Locale }) {
  const t = tr(locale);
  const [open, setOpen] = useState(false);
  const [queued, setQueued] = useState(false);
  const path = "/ai/runs/" + encodeURIComponent(id);
  const state = useApi<Run>(open ? path : null);
  const action = useOfficeAction();
  const run = state.result?.data;
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t("AI run details", "Details van AI-run")}</summary>
    {open && <ApiState error={state.error} retry={state.reload}>{run && <>
      <Metrics entries={[[t("Model", "Model"), run.model_id], [t("Status", "Status"), run.status], ["Prompt / schema", [run.prompt_version, run.schema_version].join(" / ")],
        [t("Input / output / cached tokens", "Invoer- / uitvoer- / cachetokens"), [run.input_tokens, run.output_tokens, run.cached_tokens].map(value => value ?? "—").join(" / ")],
        [t("Recorded cost (USD)", "Vastgelegde kosten (USD)"), run.cost_usd_minor == null ? "—" : (run.cost_usd_minor / 100).toFixed(2)]]} />
      {run.error_code && <p>{run.error_code}</p>}
      {!queued && run.attempts < 3 && ["not_accepted", "charged_no_output"].includes(run.status) &&
        <button type="button" disabled={action.busy} onClick={() => void action.perform(() => mutation(path + "/retry", "POST", {}), () => { setQueued(true); state.reload(); })}>
          {t("Queue a retry", "Nieuwe poging inplannen")}</button>}
    </>}</ApiState>}
    {queued && <p role="status">{t("Retry queued.", "Nieuwe poging ingepland.")}</p>}
    <Feedback fault={action.fault} locale={locale} reload={state.reload} />
  </details>;
}
