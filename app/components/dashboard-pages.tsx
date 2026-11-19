"use client";

import { FinanceWorkspace } from "./finance-workspace";

import { Search } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { adminViews, type AdminViewKey } from "../admin-preview-data";
import { ApiState, useApi } from "./api-state";
import { AdminOverview } from "./admin-overview";
import { AdminEmpty, AdminModule, AdminStatus } from "./admin-module";
import { AdminSchedule } from "./admin-schedule";
import { AdminTasks } from "./admin-tasks";
import { FormsManager } from "./forms-manager";
import { WorkflowManager } from "./workflow-manager";
import { WorkflowReviews } from "./workflow-reviews";
import { KycReviews } from "./kyc-reviews";
import { IdentityAdmin } from "./identity-admin";
import { PortalHome } from "./portal-home";
import { AdminInbox } from "./admin-inbox";
import { AiOffice } from "./ai-office";
import { OfficeAdmin, type OpsView } from "./office-admin";
import { Authenticator, useSession } from "./session-workspace";
import { AuditWorkspace, CmsLanguageWorkspace, HarbourWorkspace, KeywordsWorkspace, SocialWorkspace } from "./remaining-admin-pages";
import { YachtWorkspace } from "./yacht-workspace";
import { ContractStudio } from "./contract-studio";
import { DealWorkspace } from "./deal-workspace";
import { AccountIdentity, ReferenceDashboard, ReferenceMetrics } from "./reference-dashboard";
import { ScreenshotTools } from "./screenshot-actions";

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

export function DashboardHome({ locale = "en" }: { locale?: "en" | "nl" }) {
  const { account, platformAdmin } = useSession();
  return platformAdmin ? <AdminOverview name={account.display_name} locale={locale} /> : <PortalHome locale={locale} />;
}

export function DashboardPageContent({ page, locale = "en" }: { page: AdminViewKey; locale?: "en" | "nl" }) {
  const { platformAdmin, account } = useSession();
  const areas:Partial<Record<AdminViewKey,Parameters<typeof ScreenshotTools>[0]["area"]>>={"admin/users":"users","admin/yachts":"yachts","admin/biddings":"bids","admin/harbors":"harbors","admin/keywords":"keywords","admin/schedule":"appointments",chat:"conversations"};
  const permissions:Partial<Record<AdminViewKey,string>>={"admin/users":"users.view","admin/yachts":"yachts.view","admin/biddings":"cases.view",chat:"conversations.read","admin/schedule":"appointments.view"};
  const area=areas[page];
  return <ReferenceDashboard page={page} locale={locale}>{area&&platformAdmin&&(!permissions[page]||account.capabilities.includes(permissions[page]!))&&<ScreenshotTools area={area}/>}<ExistingDashboardPageContent page={page} locale={locale} /></ReferenceDashboard>;
}

function ExistingDashboardPageContent({ page, locale = "en" }: { page: AdminViewKey; locale?: "en" | "nl" }) {
  if (page === "admin/finance" || page === "invoices") return <Suspense fallback={<ApiState />}><FinanceWorkspace locale={locale} personal={page === "invoices"} /></Suspense>;
  if (page === "admin/contracts" || page === "documents") return <AdminModule title={page === "documents" ? (locale === "nl" ? "Mijn documenten" : "My documents") : "Contract Studio"} description={adminViews[page].description}><Suspense fallback={<ApiState />}><ContractStudio locale={locale} personal={page === "documents"} /></Suspense></AdminModule>;
  if (page === "admin") return <DashboardHome locale={locale} />;
  if (page === "admin/yachts") return <AdminModule title={locale === "nl" ? "Jachten" : "Yachts"}
    description={locale === "nl" ? "Beheer jachtdossiers en advertenties." : "Manage yacht dossiers and listings."}>
    <Suspense fallback={<p role="status">{locale === "nl" ? "Jachten laden…" : "Loading yachts…"}</p>}><YachtPage locale={locale} /></Suspense>
  </AdminModule>;
  if (page === "admin/roles-permissions") return <IdentityAdmin />;
  if (page === "admin/tasks") return <AdminTasks locale={locale} />;
  if (page === "admin/schedule") return <AdminModule title={locale === "nl" ? "Kalender" : "Calendar"}
    description={locale === "nl" ? "Afspraken, bezichtigingen en havenplanning." : "Appointments, viewings and harbour planning."}>
    <Suspense fallback={<ApiState />}><AdminSchedule locale={locale} /></Suspense>
  </AdminModule>;
  if (page === "office") return <AiOffice locale={locale} />;
  if (page === "admin/ops" || page === "admin/ai") return <OfficeAdmin locale={locale} view={page === "admin/ops" ? "overview" : "router"} />;
  if (page.startsWith("admin/ops/")) return <OfficeAdmin locale={locale} view={page.slice("admin/ops/".length) as OpsView} />;
  const { title, description, kind } = adminViews[page];
  return <AdminModule title={title} description={description} kind={kind === "marketing" ? kind : undefined}>
    <DashboardSection page={page} locale={locale} />
  </AdminModule>;
}

function YachtPage({locale}: {locale: "en" | "nl"}) {
  const listing = useSearchParams().get("listing") ?? "";
  const initialListing = /^[0-9a-hjkmnp-tv-z]{26}$/i.test(listing) ? listing : undefined;
  return <YachtWorkspace key={initialListing ?? "registry"} locale={locale} initialListing={initialListing} />;
}

function DashboardSection({ page, locale }: { page: AdminViewKey; locale: "en" | "nl" }) {
  const { account, activeRole } = useSession();
  const list = lists[page];
  if (page === "admin/biddings") return <DealWorkspace locale={locale} />;
  if (page === "account") return <AccountIdentity locale={locale}><Authenticator /></AccountIdentity>;
  if (page === "chat") {
    if (activeRole && ["buyer", "seller"].includes(activeRole.key) && account.readiness[activeRole.key]?.mode !== "full") {
      return <AdminEmpty>{locale === "nl" ? "Voltooi eerst de onboarding voor deze rol." : "Complete onboarding for this role before opening messages."}</AdminEmpty>;
    }
    return account.capabilities.includes("conversations.read")
      ? <AdminInbox locale={locale} key={account.active_context.scope_type + ":" + account.active_context.scope_id} />
      : <AdminEmpty>No message access in this context.</AdminEmpty>;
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
    ? <Link href="/admin/content">{locale === "nl" ? "Vertalingen beheren in Inhoud" : "Manage translations in Content"}</Link>
    : <AdminEmpty>No content access in this context.</AdminEmpty>;
  if (page === "admin/legal-pages") return <CmsLanguageWorkspace legal />;
  if (list) return <DashboardList key={page} page={page} list={list} />;
  return null;
}

function renderCell(value: unknown) {
  if (typeof value === "number" || typeof value === "string") return value;
  return value === null || value === undefined ? "–" : String(value);
}

function DashboardList({ page, list }: { page: AdminViewKey; list: List }) {
  const [term, setTerm] = useState("");
  const [index, setIndex] = useState(1);
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>();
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
  const title = page === "admin/biddings" ? "Offers by case" :
    page === "admin/observability" ? "Webhook deliveries" : undefined;

  return <>
    {page === "admin/users" && rows && <ReferenceMetrics items={[
      {label:"Users on this page",value:rows.length},
      {label:"Active",value:rows.filter(row=>row.status === "active").length},
      {label:"Suspended",value:rows.filter(row=>row.status === "suspended").length},
      {label:"Invited",value:rows.filter(row=>row.status === "invited").length},
    ]}/>}
    <section className="workspace-panel">
      {title && <h2>{title}</h2>}
      {list.statusFilter && <div className="workspace-actions"><label>Status
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{list.statusFilter.initial}</option>
          {list.statusFilter.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label></div>}
      {list.search && <form className="workspace-actions" onSubmit={(event) => {
        event.preventDefault();
        setTerm(String(new FormData(event.currentTarget).get("query")).trim());
        setIndex(1); setCursor(null); setSelected(undefined);
      }}><div className="admin-search"><Search size={17} aria-hidden="true" /><input aria-label={adminViews[page].label + " search"}
        type="search" name="query" placeholder="Search records" maxLength={100} /></div><button>Search</button></form>}
      <ApiState error={state.error} retry={state.reload}>
        {rows && <>
          {rows.length > 0 ? page === "admin/marketing" ? <div className="admin-module-grid">
            {rows.map((row) => <article key={String(row.id)} className="admin-marketing-headline">
              <AdminStatus value={String(row.status)} /><h2>{renderCell(row.key)}</h2>
              <p>{renderCell(row.path)} · Version {renderCell(row.version)}</p>
            </article>)}
          </div> : <div className="workspace-table" tabIndex={0} role="region" aria-label={adminViews[page].label}><table className="admin-table">
            <thead><tr>{list.labelKey && <th>{page === "admin/biddings" ? "Case" : "Name"}</th>}
              {list.columns.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
            <tbody>{rows.map((row) => <tr key={String(row.id ?? [row.provider, row.connection_ref, row.capability].join(":"))}>
              {list.labelKey && <td><button className="admin-row-link" type="button" aria-pressed={selected === String(row.id)} onClick={() => setSelected(String(row.id))}>{page === "admin/users" ? <span className="reference-person-name"><span className="reference-person-avatar" aria-hidden="true">{String(row[list.labelKey] ?? "?").split(" ").map(part=>part[0]).slice(0,2).join("")}</span>{renderCell(row[list.labelKey])}</span> : renderCell(row[list.labelKey])}</button></td>}
              {list.columns.map(([key]) => {
                const value = row[key];
                return <td key={key}>{typeof value === "string" && ["status", "stage", "severity", "priority"].includes(key)
                  ? <AdminStatus value={value} /> : renderCell(value)}</td>;
              })}
            </tr>)}</tbody>
          </table></div> : <AdminEmpty>No records found.</AdminEmpty>}
          <div className="workspace-actions">
            {list.pagination === "page" && <>
              <button className="admin-plain-button" type="button" disabled={index <= 1} onClick={() => { setIndex(index - 1); setSelected(undefined); }}>Previous page</button>
              <span>Page {index}</span>
              <button className="admin-plain-button" type="button" disabled={index >= (meta?.last_page ?? index)} onClick={() => { setIndex(index + 1); setSelected(undefined); }}>Next page</button>
            </>}
            {list.pagination === "cursor" && <>
              <button className="admin-plain-button" type="button" disabled={!meta?.prev_cursor} onClick={() => { setCursor(meta?.prev_cursor ?? null); setSelected(undefined); }}>Previous page</button>
              <button className="admin-plain-button" type="button" disabled={!meta?.next_cursor} onClick={() => { setCursor(meta?.next_cursor ?? null); setSelected(undefined); }}>Next page</button>
            </>}
          </div>
        </>}
      </ApiState>
    </section>
    {selected && <RecordDetails page={page} id={selected} />}
  </>;
}

function RecordDetails({ page, id }: { page: AdminViewKey; id: string }) {
  const identifier = encodeURIComponent(id);
  const path = page === "admin/users" ? "/users/" + identifier : "/cases/" + identifier + "/offers";
  const state = useApi<RecordRow | RecordRow[]>(path);
  const result = state.result?.data;

  return <section className="workspace-panel">
    <h2>{page === "admin/users" ? "User details" : "Case offers"}</h2>
    <ApiState error={state.error} retry={state.reload}>
      {result && (Array.isArray(result) ? (result.length ? <ul>{result.map((offer) => <li key={String(offer.id)}>
        {renderCell(offer.status)} · {typeof offer.amount_minor === "number" && typeof offer.currency === "string"
          ? new Intl.NumberFormat(undefined, { style: "currency", currency: offer.currency }).format(offer.amount_minor / 100) : "–"}
      </li>)}</ul> : <p>No offers recorded.</p>) : <>
          <dl><dt>Name</dt><dd>{renderCell(result.name)}</dd><dt>Email</dt><dd>{renderCell(result.email)}</dd><dt>Status</dt><dd>{renderCell(result.status)}</dd></dl>
          {Array.isArray(result.assignments) && <ul>{(result.assignments as RecordRow[]).map((assignment) => <li key={String(assignment.id)}>
            {renderCell(assignment.role_key)} · {renderCell(assignment.scope_type)}{assignment.revoked_at ? " · Revoked" : ""}
          </li>)}</ul>}
        </>)}
    </ApiState>
  </section>;
}
