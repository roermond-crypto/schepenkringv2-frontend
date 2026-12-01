"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import { FinanceWorkspace } from "./finance-workspace";

import { Search } from "lucide-react";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { adminDescription, adminLabel, adminTitle, type AdminViewKey } from "../admin-preview-data";
import { ApiState, useApi } from "./api-state";
import { AdminOverview } from "./admin-overview";
import { AdminEmpty, AdminModule, AdminStatus } from "./admin-module";
import { AdminSchedule } from "./admin-schedule";
import { ApiAdminTasks } from "./admin-tasks";
import { FormsManager } from "./forms-manager";
import { WorkflowManager } from "./workflow-manager";
import { WorkflowReviews } from "./workflow-reviews";
import { KycReviews } from "./kyc-reviews";
import { IdentityAdmin } from "./identity-admin";
import { PortalHome } from "./portal-home";
import { AdminInbox } from "./admin-inbox";
import { AiOffice } from "./ai-office";
import { OfficeAdmin, type OpsView } from "./office-admin";
import { useSession } from "./session-workspace";
import { SecuritySettingsLink } from "./mfa-redirect";
import { AuditWorkspace, CmsLanguageWorkspace, HarbourWorkspace, KeywordsWorkspace, SocialWorkspace } from "./remaining-admin-pages";
import { YachtWorkspace } from "./yacht-workspace";
import { ContractStudio } from "./contract-studio";
import { DealWorkspace } from "./deal-workspace";
import { AccountIdentity, ReferenceDashboard, ReferenceMetrics } from "./reference-dashboard";
import { translate, type Locale } from "../i18n";

/** Dutch and German text for the fixed English labels used in the record lists below. */
const listCopy: Record<string, { nl: string; de: string }> = {
  Email: { nl: "E-mail", de: "E-Mail" }, Status: { nl: "Status", de: "Status" }, Stage: { nl: "Fase", de: "Phase" },
  "Last activity": { nl: "Laatste activiteit", de: "Letzte Aktivität" }, Provider: { nl: "Provider", de: "Anbieter" },
  Event: { nl: "Gebeurtenis", de: "Ereignis" }, Attempts: { nl: "Pogingen", de: "Versuche" }, Updated: { nl: "Bijgewerkt", de: "Aktualisiert" },
  "Delivery issues": { nl: "Leveringsproblemen", de: "Zustellprobleme" }, Retry: { nl: "Opnieuw proberen", de: "Erneut versuchen" },
  "Dead letter": { nl: "Niet afleverbaar", de: "Nicht zustellbar" }, Rejected: { nl: "Afgewezen", de: "Abgelehnt" }, Processed: { nl: "Verwerkt", de: "Verarbeitet" },
  Capability: { nl: "Functie", de: "Funktion" }, Checked: { nl: "Gecontroleerd", de: "Geprüft" }, "Page key": { nl: "Paginasleutel", de: "Seitenschlüssel" },
  Route: { nl: "Route", de: "Route" }, Version: { nl: "Versie", de: "Version" }, Source: { nl: "Bron", de: "Quelle" }, Severity: { nl: "Ernst", de: "Schweregrad" },
  Occurrences: { nl: "Aantal keer", de: "Vorkommen" }, "Last seen": { nl: "Laatst gezien", de: "Zuletzt gesehen" },
  "Active incidents": { nl: "Actieve incidenten", de: "Aktive Vorfälle" }, Open: { nl: "Open", de: "Offen" },
  Acknowledged: { nl: "In behandeling", de: "Bestätigt" }, Resolved: { nl: "Opgelost", de: "Gelöst" },
};
const listText = (text: string, locale: Locale) => locale === "nl" || locale === "de" ? listCopy[text]?.[locale] ?? text : text;

type RecordRow = Record<string, unknown>;
type Column = [key: string, label: string];
type List = {
  path: string;
  columns: Column[];
  search?: string;
  pagination?: "cursor" | "page";
  collection?: "receipts";
  labelKey?: string;
  statusFilter?: { initial: string; options: Column[] };
};

const lists: Partial<Record<AdminViewKey, List>> = {
  "admin/users": { path: "/users", search: "search", pagination: "page", labelKey: "name", columns: [["email", "Email"], ["status", "Status"]] },
  "admin/biddings": { path: "/cases", pagination: "cursor", labelKey: "id", columns: [["stage", "Stage"], ["last_activity_at", "Last activity"]] },
  "admin/observability": {
    path: "/admin/ops/webhooks", collection: "receipts",
    columns: [["provider", "Provider"], ["event_type", "Event"], ["status", "Status"], ["attempts", "Attempts"], ["updated_at", "Updated"]],
    statusFilter: { initial: "Delivery issues", options: [["retry", "Retry"], ["dead_letter", "Dead letter"], ["rejected", "Rejected"], ["processed", "Processed"]] },
  },
  "admin/integrations": { path: "/admin/ops/integrations", columns: [["provider", "Provider"], ["capability", "Capability"], ["status", "Status"], ["checked_at", "Checked"]] },
  "admin/marketing": { path: "/content?type=page", pagination: "page", search: "q", columns: [["key", "Page key"], ["path", "Route"], ["status", "Status"], ["version", "Version"]] },
  "admin/errors": {
    path: "/admin/ops/incidents",
    columns: [["source", "Source"], ["severity", "Severity"], ["status", "Status"], ["occurrences", "Occurrences"], ["last_seen_at", "Last seen"]],
    statusFilter: { initial: "Active incidents", options: [["open", "Open"], ["acknowledged", "Acknowledged"], ["resolved", "Resolved"]] },
  },
};

export function DashboardHome({ locale = "en" }: { locale?: Locale }) {
  const { account, platformAdmin } = useSession();
  return platformAdmin ? <AdminOverview name={account.display_name} locale={locale} /> : <PortalHome locale={locale} />;
}

export function DashboardPageContent({page, locale = "en"}: {page: AdminViewKey; locale?: Locale}) {
  return <ReferenceDashboard page={page} locale={locale}><ExistingDashboardPageContent page={page} locale={locale} /></ReferenceDashboard>;
}

function ExistingDashboardPageContent({ page, locale = "en" }: { page: AdminViewKey; locale?: Locale }) {
  if (page === "admin/finance" || page === "invoices") return <Suspense fallback={<ApiState />}><FinanceWorkspace locale={locale} personal={page === "invoices"} /></Suspense>;
  if (page === "admin/contracts" || page === "documents") return <AdminModule title={adminTitle(page, locale)} description={adminDescription(page, locale)}><Suspense fallback={<ApiState />}><ContractStudio locale={locale} personal={page === "documents"} /></Suspense></AdminModule>;
  if (page === "admin") return <DashboardHome locale={locale} />;
  if (page === "admin/yachts") return <AdminModule title={translate(locale, { nl: "Jachten", en: "Yachts", de: "Yachten" })}
    description={translate(locale, { nl: "Beheer jachtdossiers en advertenties.", en: "Manage yacht dossiers and listings.", de: "Yachtdossiers und Inserate verwalten." })}>
    <Suspense fallback={<p role="status">{translate(locale, { nl: "Jachten laden…", en: "Loading yachts…", de: "Yachten werden geladen…" })}</p>}><YachtPage locale={locale} /></Suspense>
  </AdminModule>;
  if (page === "admin/roles-permissions") return <IdentityAdmin />;
  if (page === "admin/tasks") return <ApiAdminTasks locale={locale} />;
  if (page === "admin/schedule") return <AdminModule title={translate(locale, { nl: "Kalender", en: "Calendar", de: "Kalender" })}
    description={translate(locale, { nl: "Afspraken, bezichtigingen en havenplanning.", en: "Appointments, viewings and harbour planning.", de: "Termine, Besichtigungen und Hafenplanung." })}>
    <Suspense fallback={<ApiState />}><AdminSchedule locale={locale} /></Suspense>
  </AdminModule>;
  if (page === "office") return <AiOffice locale={locale} />;
  if (page === "admin/ops" || page === "admin/ai") return <OfficeAdmin locale={locale} view={page === "admin/ops" ? "overview" : "router"} />;
  if (page.startsWith("admin/ops/")) return <OfficeAdmin locale={locale} view={page.slice("admin/ops/".length) as OpsView} />;
  return <AdminModule title={adminTitle(page, locale)} description={adminDescription(page, locale)} kind={page === "admin/marketing" ? "marketing" : undefined}>
    <DashboardSection page={page} locale={locale} />
  </AdminModule>;
}

function YachtPage({locale}: {locale: Locale}) {
  const listing = useSearchParams().get("listing") ?? "";
  const initialListing = /^[0-9a-hjkmnp-tv-z]{26}$/i.test(listing) ? listing : undefined;
  return <YachtWorkspace key={initialListing ?? "registry"} locale={locale} initialListing={initialListing} />;
}

function DashboardSection({ page, locale }: { page: AdminViewKey; locale: Locale }) {
  const { account, activeRole } = useSession();
  const list = lists[page];
  if (page === "admin/biddings") return <DealWorkspace locale={locale} />;
  if (page === "account") return <AccountIdentity locale={locale}><SecuritySettingsLink locale={locale} /></AccountIdentity>;
  if (page === "chat") {
    if (activeRole && ["buyer", "seller"].includes(activeRole.key) && account.readiness[activeRole.key]?.mode !== "full") {
      return <AdminEmpty>{translate(locale, { nl: "Voltooi eerst de onboarding voor deze rol.", en: "Complete onboarding for this role before opening messages.", de: "Schließen Sie zuerst das Onboarding für diese Rolle ab." })}</AdminEmpty>;
    }
    return account.capabilities.includes("conversations.read")
      ? <AdminInbox locale={locale} key={account.active_context.scope_type + ":" + account.active_context.scope_id} />
      : <AdminEmpty>{translate(locale, { nl: "Geen toegang tot berichten in deze context.", en: "No message access in this context.", de: "Kein Zugriff auf Nachrichten in diesem Kontext." })}</AdminEmpty>;
  }
  if (page === "admin/forms") return <FormsManager />;
  if (page === "admin/workflows") return <WorkflowManager />;
  if (page === "admin/email-templates") return <WorkflowManager kind="email-templates" />;
  if (page === "admin/workflows/reviews") return <WorkflowReviews />;
  if (page === "admin/forms/reviews") return <KycReviews />;
  if (page === "admin/audit") return <AuditWorkspace />;
  if (page === "admin/timeline-settings") return <AuditWorkspace timelinePreview />;
  if (page === "admin/keywords") return <KeywordsWorkspace />;
  if (page === "admin/social") return <SocialWorkspace />;
  if (page === "admin/harbors") return <HarbourWorkspace locale={locale} />;
  if (page === "admin/translations") return account.capabilities.includes("pages.view")
    ? <Link href="/admin/content">{translate(locale, { nl: "Vertalingen beheren in Inhoud", en: "Manage translations in Content", de: "Übersetzungen unter Inhalte verwalten" })}</Link>
    : <AdminEmpty>{translate(locale, { nl: "Geen toegang tot inhoud in deze context.", en: "No content access in this context.", de: "Kein Zugriff auf Inhalte in diesem Kontext." })}</AdminEmpty>;
  if (page === "admin/legal-pages") return <CmsLanguageWorkspace legal />;
  if (list) return <DashboardList key={page} page={page} list={list} locale={locale} />;
  return null;
}

function renderCell(value: unknown) {
  if (typeof value === "number" || typeof value === "string") return value;
  return value === null || value === undefined ? "–" : String(value);
}

function DashboardList({ page, list, locale }: { page: AdminViewKey; list: List; locale: Locale }) {
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const [term, setTerm] = useState("");
  const [index, setIndex] = useState(1);
  const [cursor, setCursor] = useState<string | null>(null);
  const route=useResourcePage("users");
  const selected=page==="admin/users"?route.id:undefined;
  const setSelected=(value?:string)=>{if(page==="admin/users"&&value)route.open(value);};
  const [status, setStatus] = useState("");
  const [base, query] = list.path.split("?");
  const params = new URLSearchParams(query);
  if (list.search && term) params.set(list.search, term);
  if (list.pagination === "page") params.set("page", String(index));
  if (cursor) params.set("cursor", cursor);
  if (status) params.set("status", status);
  const state = useApi<RecordRow[] | { receipts: RecordRow[] }>(base + (params.size ? "?" + params : ""));
  const payload = state.result?.data;
  const rows = Array.isArray(payload) ? payload : payload && list.collection ? payload[list.collection] : undefined;
  const meta = state.result?.meta;
  const title = page === "admin/biddings" ? t("Biedingen per dossier", "Offers by case", "Angebote nach Vorgang") :
    page === "admin/observability" ? t("Webhookleveringen", "Webhook deliveries", "Webhook-Zustellungen") : undefined;

  if(page==="admin/users" && selected) return <ResourcePage title={t("Gebruikersgegevens", "User details", "Benutzerdetails")} back={route.href()}><RecordDetails page={page} id={selected} locale={locale}/></ResourcePage>;
  return <>
    {page === "admin/users" && rows && <ReferenceMetrics items={[
      {label:t("Gebruikers op deze pagina", "Users on this page", "Benutzer auf dieser Seite"),value:rows.length},
      {label:t("Actief", "Active", "Aktiv"),value:rows.filter(row=>row.status === "active").length},
      {label:t("Geschorst", "Suspended", "Gesperrt"),value:rows.filter(row=>row.status === "suspended").length},
      {label:t("Uitgenodigd", "Invited", "Eingeladen"),value:rows.filter(row=>row.status === "invited").length},
    ]}/>}
    <section className="workspace-panel">
      {title && <h2>{title}</h2>}
      {(list.statusFilter || list.search) && <FilterPanel>{list.statusFilter && <div className="workspace-actions"><label>{t("Status", "Status", "Status")}
        <Select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{listText(list.statusFilter.initial, locale)}</option>
          {list.statusFilter.options.map(([value, label]) => <option key={value} value={value}>{listText(label, locale)}</option>)}
        </Select>
      </label></div>}
      {list.search && <form className="workspace-actions" onSubmit={(event) => {
        event.preventDefault();
        setTerm(String(new FormData(event.currentTarget).get("query")).trim());
        setIndex(1); setCursor(null); setSelected(undefined);
      }}><div className="admin-search"><Search size={17} aria-hidden="true" /><input aria-label={t(`Zoeken in ${adminLabel(page, locale).toLowerCase()}`, `${adminLabel(page, locale)} search`, `${adminLabel(page, locale)} durchsuchen`)}
        type="search" name="query" placeholder={t("Zoeken", "Search records", "Datensätze suchen")} maxLength={100} /></div><button>{t("Zoeken", "Search", "Suchen")}</button></form>}</FilterPanel>}
      <ApiState error={state.error} retry={state.reload}>
        {rows && <>
          {rows.length > 0 ? page === "admin/marketing" ? <div className="admin-module-grid">
            {rows.map((row) => <article key={String(row.id)} className="admin-marketing-headline">
              <AdminStatus value={String(row.status)} /><h2>{renderCell(row.key)}</h2>
              <p>{renderCell(row.path)} · {t("Versie", "Version", "Version")} {renderCell(row.version)}</p>
            </article>)}
          </div> : <div className="workspace-table" tabIndex={0} role="region" aria-label={adminLabel(page, locale)}><table className="admin-table">
            <thead><tr>{list.labelKey && <th>{page === "admin/biddings" ? t("Dossier", "Case", "Vorgang") : t("Naam", "Name", "Name")}</th>}
              {list.columns.map(([key, label]) => <th key={key}>{listText(label, locale)}</th>)}</tr></thead>
            <tbody>{rows.map((row) => <tr key={String(row.id ?? [row.provider, row.connection_ref, row.capability].join(":"))}>
              {list.labelKey && <td><button className="admin-row-link" type="button" aria-pressed={selected === String(row.id)} onClick={() => setSelected(String(row.id))}>{page === "admin/users" ? <span className="reference-person-name"><span className="reference-person-avatar" aria-hidden="true">{String(row[list.labelKey] ?? "?").split(" ").map(part=>part[0]).slice(0,2).join("")}</span>{renderCell(row[list.labelKey])}</span> : renderCell(row[list.labelKey])}</button></td>}
              {list.columns.map(([key]) => {
                const value = row[key];
                return <td key={key}>{typeof value === "string" && ["status", "stage", "severity", "priority"].includes(key)
                  ? <AdminStatus value={value} /> : renderCell(value)}</td>;
              })}
            </tr>)}</tbody>
          </table></div> : <AdminEmpty>{t("Geen records gevonden.", "No records found.", "Keine Datensätze gefunden.")}</AdminEmpty>}
          <div className="workspace-actions">
            {list.pagination === "page" && <>
              <button className="admin-plain-button" type="button" disabled={index <= 1} onClick={() => { setIndex(index - 1); setSelected(undefined); }}>{t("Vorige pagina", "Previous page", "Vorherige Seite")}</button>
              <span>{t("Pagina", "Page", "Seite")} {index}</span>
              <button className="admin-plain-button" type="button" disabled={index >= (meta?.last_page ?? index)} onClick={() => { setIndex(index + 1); setSelected(undefined); }}>{t("Volgende pagina", "Next page", "Nächste Seite")}</button>
            </>}
            {list.pagination === "cursor" && <>
              <button className="admin-plain-button" type="button" disabled={!meta?.prev_cursor} onClick={() => { setCursor(meta?.prev_cursor ?? null); setSelected(undefined); }}>{t("Vorige pagina", "Previous page", "Vorherige Seite")}</button>
              <button className="admin-plain-button" type="button" disabled={!meta?.next_cursor} onClick={() => { setCursor(meta?.next_cursor ?? null); setSelected(undefined); }}>{t("Volgende pagina", "Next page", "Nächste Seite")}</button>
            </>}
          </div>
        </>}
      </ApiState>
    </section>
    {selected && <RecordDetails page={page} id={selected} locale={locale} />}
  </>;
}

function RecordDetails({ page, id, locale }: { page: AdminViewKey; id: string; locale: Locale }) {
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const identifier = encodeURIComponent(id);
  const path = page === "admin/users" ? "/users/" + identifier : "/cases/" + identifier + "/offers";
  const state = useApi<RecordRow | RecordRow[]>(path);
  const result = state.result?.data;

  return <section className="workspace-panel">
    <h2>{page === "admin/users" ? t("Gebruikersgegevens", "User details", "Benutzerdetails") : t("Biedingen in dit dossier", "Case offers", "Angebote zu diesem Vorgang")}</h2>
    <ApiState error={state.error} retry={state.reload}>
      {result && (Array.isArray(result) ? (result.length ? <ul>{result.map((offer) => <li key={String(offer.id)}>
        {renderCell(offer.status)} · {typeof offer.amount_minor === "number" && typeof offer.currency === "string"
          ? new Intl.NumberFormat(undefined, { style: "currency", currency: offer.currency }).format(offer.amount_minor / 100) : "–"}
      </li>)}</ul> : <p>{t("Geen biedingen vastgelegd.", "No offers recorded.", "Keine Angebote erfasst.")}</p>) : <>
          <dl><dt>{t("Naam", "Name", "Name")}</dt><dd>{renderCell(result.name)}</dd><dt>{t("E-mail", "Email", "E-Mail")}</dt><dd>{renderCell(result.email)}</dd><dt>{t("Status", "Status", "Status")}</dt><dd>{renderCell(result.status)}</dd></dl>
          {Array.isArray(result.assignments) && <ul>{(result.assignments as RecordRow[]).map((assignment) => <li key={String(assignment.id)}>
            {renderCell(assignment.role_key)} · {renderCell(assignment.scope_type)}{assignment.revoked_at ? ` · ${t("Ingetrokken", "Revoked", "Widerrufen")}` : ""}
          </li>)}</ul>}
        </>)}
    </ApiState>
  </section>;
}
