"use client";

import { Select } from "./ui-select";
import { useState } from "react";
import { api, mutation } from "../api-client";
import { externalProofUrl, feedPath, reviewFeedError, type FeedError, type FeedReport, type ProviderEvidence } from "../feed-api";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useYachtAction, YachtActionState, type Locale } from "./yacht-actions";
import { ModalAction } from "./modal-action";

const stamp = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";
const ulid = "[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}";
const field = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

export function FeedErrorWorkspace({connectionId, listingId, locale = "en"}: {connectionId: string; listingId?: string; locale?: Locale}) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const action = useYachtAction();
  const query = new URLSearchParams({page: String(page)});
  if (listingId) query.set("listing_id", listingId);
  if (status) query.set("status", status);
  const state = useApi<FeedError[]>(feedPath(connectionId) + "/errors?" + query);
  return <section className="feed-detail" aria-label="Feed errors">
    <h4>{locale === "nl" ? "Feedfouten en herstel" : "Feed errors & recovery"}</h4>
    <label>{locale === "nl" ? "Filter op status" : "Filter by status"}<Select value={status} onChange={event => {setPage(1);setStatus(event.target.value);}}><option value="">All</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></Select></label>
    <ApiState error={state.error} retry={state.reload}>{state.result && <>
      {!state.result.data.length && <p>No recorded errors. This does not confirm external publication.</p>}
      {state.result.data.map(error => <ErrorReview key={error.id + ":" + error.version} error={error} connectionId={connectionId} locale={locale} reload={state.reload}/>)}
      <Pages page={page} count={state.result.data.length} onPage={setPage}/>
    </>}</ApiState>
    <ModalAction label="Record a mapping, media or partner failure">{close => <><form onSubmit={event => {
      event.preventDefault();const data = new FormData(event.currentTarget);
      void action.run(async () => {await mutation(feedPath(connectionId) + "/errors", "POST", {build_id: field(data,"build"), listing_id: field(data,"listing"), code: field(data,"code"), source_field: field(data,"source"), target_xpath: field(data,"xpath") || null, severity: field(data,"severity")});close();state.reload();});
    }}><fieldset className="workspace-form" disabled={action.busy}><legend>New error</legend>
      <label>Build ID<input name="build" required pattern={ulid}/></label><label>Listing ID<input name="listing" required pattern={ulid} defaultValue={listingId} readOnly={!!listingId}/></label>
      <label>Category<Select name="code"><option>MAPPING_REVIEW_REQUIRED</option><option>MEDIA_RIGHTS_REQUIRED</option><option>PARTNER_REJECTION</option></Select></label>
      <label>Source field<input name="source" required maxLength={120} placeholder="engine.fuel"/></label><label>Target XPath<input name="xpath" maxLength={200} placeholder="Use the verified mapping path"/></label>
      <label>Severity<Select name="severity"><option value="error">Blocking error</option><option value="warning">Warning</option></Select></label><button>Record failure</button>
    </fieldset></form><YachtActionState action={action} locale={locale} quiet/></>}</ModalAction><YachtActionState action={action} locale={locale} reload={state.reload}/>
  </section>;
}

function ErrorReview({connectionId, error, locale, reload}: {connectionId: string; error: FeedError; locale: Locale; reload: () => void}) {
  const action = useYachtAction();
  const [status, setStatus] = useState(error.status);
  return <details className="feed-error"><summary><strong>{error.code}</strong> · {error.source_field ?? "Connection"} · {error.status} · {error.attempt_count} attempt(s)</summary>
    <dl className="feed-facts"><div><dt>Source field</dt><dd>{error.source_field ?? "—"}</dd></div><div><dt>Target XPath</dt><dd><code>{error.target_xpath ?? "Not supplied"}</code></dd></div><div><dt>Listing</dt><dd>{error.listing_id ?? "Connection-wide"}</dd></div><div><dt>Build / mapping version</dt><dd>{error.build_id} / {error.mapping_version ?? "—"}</dd></div><div><dt>Severity / origin</dt><dd>{error.severity} / {error.origin}</dd></div><div><dt>Recorded / reviewed</dt><dd>{stamp(error.created_at)} / {stamp(error.reviewed_at)}</dd></div><div><dt>Review reason</dt><dd>{error.reason_code ?? "—"}</dd></div></dl>
    <p>Correct the source field or destination mapping, then prepare this connection again. Resolution requires a newer valid build that includes this listing and clears the failure. Review annotations preserve the original failure.</p>
    <form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {await reviewFeedError(connectionId, error, status, field(data,"reason"), field(data,"verified"));reload();});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Review failure</legend>
      <label>Status<Select value={status} onChange={event => setStatus(event.target.value)}><option value="open">Open</option><option value="resolved">Resolved after verification</option>{error.origin === "manual" && <option value="dismissed">Dismissed</option>}</Select></label>
      <label>Audit reason code<input name="reason" required pattern="[A-Z][A-Z0-9_]+" maxLength={64} defaultValue={error.reason_code ?? ""} placeholder="SOURCE_CORRECTED"/></label>
      {status === "resolved" && <label>Newer verification build ID<input name="verified" required pattern={ulid}/></label>}<button>Save review</button>
    </fieldset></form><YachtActionState action={action} locale={locale} reload={reload}/>
  </details>;
}

export function FeedBuildInspector({connectionId, report, locale}: {connectionId: string; report: FeedReport; locale: Locale}) {
  const action = useYachtAction();
  const [diff, setDiff] = useState<{changes: {line: number; before: string | null; after: string | null}[]; truncated: boolean}>();
  const validation = report.validation ?? report.report?.validation;
  const blockers = [...new Set([...(report.blockers ?? []), ...(report.report?.blockers ?? [])])];
  return <section className="feed-detail"><h4>Build inspection</h4><dl className="feed-facts"><div><dt>Build ID</dt><dd>{report.id ?? "Preview only"}</dd></div><div><dt>Schema validation</dt><dd>{validation ? validation.valid ? "Valid" : "Invalid" : "Not reported"}</dd></div><div><dt>Adverts</dt><dd>{report.advert_count ?? "—"}</dd></div><div><dt>SHA-256</dt><dd>{report.xml_sha256 ?? "—"}</dd></div></dl>
    <p>Export and partner confirmation are separate milestones.</p>
    {blockers.length > 0 && <ul>{blockers.map(code => <li key={code}>{code}</li>)}</ul>}
    {!!validation?.errors?.length && <pre>{JSON.stringify(validation.errors,null,2)}</pre>}
    {report.xml && <details><summary>Inspect generated XML</summary><pre>{report.xml}</pre></details>}
    {report.id && (report.xml || report.xml_sha256) && <><a href={`/api/v1${feedPath(connectionId)}/builds/${encodeURIComponent(report.id)}/xml`} download>Download XML snapshot</a>
      <form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {setDiff(undefined);const result = await api<NonNullable<typeof diff>>(feedPath(connectionId) + "/builds/" + encodeURIComponent(report.id!) + "/diff?" + new URLSearchParams({compare_to: field(data,"previous")}));setDiff(result.data);});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Compare XML snapshots</legend><label>Previous build ID<input name="previous" required pattern={ulid}/></label><button>Load XML diff</button></fieldset></form>
      {diff && <div role="status">{!diff.changes.length && <p>No XML differences.</p>}{diff.changes.map(change => <div key={change.line}><strong>Line {change.line}</strong><pre className="feed-diff-before">− {change.before ?? ""}</pre><pre className="feed-diff-after">+ {change.after ?? ""}</pre></div>)}{diff.truncated && <p>Diff truncated by API. Download snapshots for full review.</p>}</div>}
    </>}<YachtActionState action={action} locale={locale}/>
  </section>;
}

export function FeedEvidenceWorkspace({connectionId, listingId, locale = "en"}: {connectionId: string; listingId?: string; locale?: Locale}) {
  const [page, setPage] = useState(1);
  const state = useApi<ProviderEvidence[]>(feedPath(connectionId) + "/provider-evidence?page=" + page);
  const action = useYachtAction();
  const {account} = useSession();
  return <section className="feed-detail"><h4>Partner receipts & publication evidence</h4><p>Only independently reviewed external proof confirms a partner milestone. Earlier snapshots and unverified reports do not establish current publication.</p>
    <ApiState error={state.error} retry={state.reload}>{state.result && <>
      <ul className="feed-evidence">{state.result.data.filter(row => !listingId || row.listing_id === listingId).map(row => <li key={row.id}>
        <strong>{row.status}</strong> · {row.kind} · {row.active_snapshot ? "Active snapshot" : "Earlier snapshot"}<p>Listing {row.listing_id} · Build {row.build_id}</p><p>External ID: {row.external_listing_id ?? "—"} · Confirmed: {stamp(row.confirmed_at)}</p>
        {externalProofUrl(row.external_url) && <a href={externalProofUrl(row.external_url)!} target="_blank" rel="noopener noreferrer">Inspect partner proof</a>}
        {!row.confirmed_at && String(row.reported_by) !== String(account.id) && <form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {await mutation(feedPath(connectionId) + "/provider-evidence/" + encodeURIComponent(row.id) + "/confirm", "POST", {inspected_evidence_sha256: field(data,"digest"), proof_inspected: true});state.reload();});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Independent proof review</legend><label>SHA-256 of inspected original evidence<input name="digest" required pattern="[a-f0-9]{64}"/></label><label><input type="checkbox" required/> I inspected the original external proof and verified this listing and build.</label><button>Confirm partner milestone</button></fieldset></form>}
      </li>)}</ul>
      {!state.result.data.some(row => !listingId || row.listing_id === listingId) && <p>No evidence on this page. External publication remains unconfirmed.</p>}<Pages page={page} count={state.result.data.length} onPage={setPage}/>
    </>}</ApiState>
    <ModalAction label="Record external partner proof">{close => <><form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {const url = externalProofUrl(field(data,"url"));if (!url) throw new Error("Use a clean HTTPS partner URL.");await mutation(feedPath(connectionId) + "/provider-evidence", "POST", {listing_id: field(data,"listing"), build_id: field(data,"build"), kind: field(data,"kind"), external_listing_id: field(data,"external") || null, external_url: url, evidence_ref: field(data,"reference"), evidence_sha256: field(data,"digest")});close();state.reload();});}}><fieldset className="workspace-form" disabled={action.busy}><legend>External evidence report</legend>
      <label>Listing ID<input name="listing" required pattern={ulid} defaultValue={listingId} readOnly={!!listingId}/></label><label>Exported build ID<input name="build" required pattern={ulid}/></label><label>Milestone<Select name="kind"><option>PARTNER_RECEIVED</option><option>PUBLISHED</option><option>WITHDRAWN</option></Select></label><label>External listing ID (required for published / withdrawn)<input name="external" maxLength={128} pattern="[A-Za-z0-9_-]+"/></label><label>Partner proof URL<input name="url" type="url" required pattern="https://.*" maxLength={1000}/></label><label>Evidence reference<input name="reference" required minLength={5} maxLength={200}/></label><label>Evidence SHA-256<input name="digest" required pattern="[a-f0-9]{64}"/></label><p>Use an approved provider host. An independent administrator must review this evidence before confirmation.</p><button>Submit for independent review</button>
    </fieldset></form><YachtActionState action={action} locale={locale} quiet/></>}</ModalAction><YachtActionState action={action} locale={locale} reload={state.reload}/>
  </section>;
}

function Pages({page, count, onPage}: {page: number; count: number; onPage: (value: number) => void}) {
  return page > 1 || count === 100 ? <nav className="workspace-actions" aria-label="Feed result pages"><button type="button" disabled={page === 1} onClick={() => onPage(page-1)}>Previous</button><span>Page {page}</span><button type="button" disabled={count < 100} onClick={() => onPage(page+1)}>Next</button></nav> : null;
}
