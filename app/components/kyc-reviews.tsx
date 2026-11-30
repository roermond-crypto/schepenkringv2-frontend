"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useState, type FormEvent } from "react";
import { errorMessage, mutation, signedApiPath } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { KycResearch } from "./kyc-research";

type QueueItem = { submission_id: string; role_key: string; status: string; submitted_at: string | null };
type Review = QueueItem & {
  version: number;
  reviewer_id: number | string | null;
  schema?: { fields: { key: string; label_i18n?: Record<string, string> }[] };
  answers: { field_key: string; value: unknown }[];
  evidence: { id: string; field_key: string; row_key?: string; status: string }[];
  reviews: { id: string; decision: string; reason_code: string; field_keys: string[]; reviewed_at: string }[];
};

function readable(value: string) {
  return value.replaceAll("_", " ");
}

export function KycReviews() {
  const route=useResourcePage("forms/reviews");
  const selected=route.id;
  const setSelected=(value?:string)=>{if(value)route.open(value);};
  useEffect(() => { const id = new URLSearchParams(window.location.search).get("submission"); if (!selected && id && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) route.saved(id); }, []);
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), per_page: "25" });
  if (role) params.set("role", role);
  if (status) params.set("status", status);
  const list = useApi<QueueItem[]>("/kyc/reviews?" + params);
  const detail = useApi<Review>(selected ? "/kyc/reviews/" + selected : null);

  if(selected) return <ResourcePage title="KYC review" back={route.href()} edit={!route.editing ? route.href(selected,true) : undefined}><ApiState error={detail.error} retry={detail.reload}>{detail.result && <ReviewDetails key={selected+":"+detail.result.data.version} review={detail.result.data} editable={route.editing} reload={detail.reload}/>}</ApiState></ResourcePage>;
  return <>
    <section className="workspace-panel">
      <FilterPanel><div className="workspace-actions">
        <label>Role <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); setSelected(undefined); }}>
          <option value="">All</option><option value="buyer">Buyer</option><option value="seller">Seller</option>
        </select></label>
        <label>Status <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelected(undefined); }}>
          <option value="">All</option><option value="submitted">Submitted</option><option value="under_review">Under review</option>
          <option value="needs_correction">Needs correction</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
        </select></label>
      </div></FilterPanel>
      <ApiState error={list.error} retry={list.reload}>
        {list.result && <>
          {list.result.data.length ? <div className="workspace-table"><table>
            <thead><tr><th>Submission</th><th>Role</th><th>Status</th><th>Submitted</th></tr></thead>
            <tbody>{list.result.data.map((item) => <tr key={item.submission_id}>
              <td><Link href={route.href(item.submission_id)}>{item.submission_id}</Link></td>
              <td>{readable(item.role_key)}</td><td>{readable(item.status)}</td>
              <td>{item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : "–"}</td>
            </tr>)}</tbody>
          </table></div> : <p>No reviews match.</p>}
          <div className="workspace-actions">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous page</button>
            <span>Page {page}</span>
            <button type="button" disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>Next page</button>
          </div>
        </>}
      </ApiState>
    </section>
    {selected && <ApiState error={detail.error} retry={detail.reload}>
      {detail.result && <ReviewDetails key={selected + ":" + detail.result.data.version} review={detail.result.data} reload={() => {
        detail.reload(); list.reload();
      }} />}
    </ApiState>}
  </>;
}

function ReviewDetails({ review, reload, editable=true }: { review: Review; reload: () => void; editable?: boolean }) {
  const { account } = useSession();
  const [revealed, setRevealed] = useState<Review>();
  const [decision, setDecision] = useState("approved");
  const [pending, setPending] = useState(false);
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty);
  const [error, setError] = useState<unknown>();
  const path = "/kyc/reviews/" + review.submission_id;
  const label = (key: string) => {
    const labels = review.schema?.fields.find((field) => field.key === key)?.label_i18n;
    return labels?.en ?? labels?.nl ?? readable(key);
  };
  const canDecide = review.status === "under_review" && String(review.reviewer_id) === account.id;
  const evidenceNotReady = review.evidence.some(item => item.status !== "ready");
  const canReadSensitive = account.capabilities.includes("kyc.sensitive.read") || account.roles.some(({ key }) => key === "super_admin");

  async function act(operation: () => Promise<void>) {
    setPending(true);
    setError(undefined);
    try { await operation(); }
    catch (failure) { setError(failure); }
    finally { setPending(false); }
  }

  function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void act(async () => {
      const expires = String(form.get("expires") ?? "");
      await mutation(path + "/decision", "POST", {
        decision, expected_version: review.version, reason_code: form.get("reason"),
        ...(form.get("notes") ? { notes: form.get("notes") } : {}),
        ...(decision === "needs_correction" ? { field_keys: form.getAll("field_keys") } : {}),
        ...(expires ? { expires_at: new Date(expires).toISOString().replace(/\.\d{3}Z$/, "Z") } : {}),
      }, review.version);
      setDirty(false);reload();
    });
  }

  return <section className="workspace-panel">
    <h2>Review details</h2>
    <p>{readable(review.role_key)} · {readable(review.status)} · revision {review.version}</p>
    <h3>Answers</h3>
    {(revealed ?? review).answers.length ? <dl>{(revealed ?? review).answers.map(({ field_key, value }) =>
      <div key={field_key}><dt>{label(field_key)}</dt><dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd></div>)}</dl> : <p>No readable answers.</p>}
    {canReadSensitive && <div className="workspace-actions">
      {revealed ? <button type="button" onClick={() => setRevealed(undefined)}>Hide sensitive answers</button>
        : <button type="button" disabled={pending} onClick={() => void act(async () => {
          const { data } = await mutation<Review>(path + "/sensitive-read", "POST", { reason_code: "kyc_review" });
          setRevealed(data);
        })}>Reveal for KYC review</button>}
    </div>}
    <h3>Evidence</h3>
    {review.evidence.length ? <ul>{review.evidence.map((item) =>
      <li key={item.id}>{label(item.field_key)}{item.row_key && " · Row " + item.row_key} · {readable(item.status)}{" "}
        {canReadSensitive && item.status === "ready" && <button type="button" disabled={pending} onClick={() => void act(async () => {
          const evidencePath = path + "/evidence/" + item.id;
          const { data } = await mutation<{ download_url: string }>(evidencePath + "/download-intents", "POST", { reason_code: "kyc_review" });
          const link = document.createElement("a");
          link.href = signedApiPath(data.download_url, evidencePath + "/download");
          link.click();
        })}>Download for review</button>}
      </li>)}</ul> : <p>No evidence attached.</p>}
    {review.reviews.length > 0 && <><h3>Decision history</h3><ul>{review.reviews.map((item) => <li key={item.id}>
      {readable(item.decision)} · {readable(item.reason_code)} · {new Date(item.reviewed_at).toLocaleDateString()}
    </li>)}</ul></>}
    {editable && review.status === "submitted" && <button type="button" disabled={pending} onClick={() => void act(async () => {
      await mutation(path + "/claim", "POST", {}, review.version);
      reload();
    })}>Claim review</button>}
    {editable && canDecide && <form className="workspace-fields" onSubmit={decide} onChange={()=>setDirty(true)}>
      <label>Decision <select value={decision} onChange={(event) => setDecision(event.target.value)}>
        <option value="approved">Approve</option><option value="needs_correction">Request correction</option><option value="rejected">Reject</option>
      </select></label>
      <label>Reason <select name="reason" key={decision} required>
        {decision === "approved" ? <option value="verified">Verified</option>
          : ["missing_information", "document_unreadable", "information_mismatch", "not_eligible"].map((reason) => <option value={reason} key={reason}>{readable(reason)}</option>)}
      </select></label>
      {decision === "needs_correction" && review.schema && <fieldset><legend>Fields to correct</legend>
        {review.schema.fields.map((field) => <label className="workspace-checkbox" key={field.key}><input type="checkbox" name="field_keys" value={field.key} />{label(field.key)}</label>)}
      </fieldset>}
      {decision === "approved" && <label>Expiry (optional, local time)<input name="expires" type="datetime-local" /></label>}
      <label>Private notes (optional)<textarea name="notes" maxLength={4000} /></label>
      {evidenceNotReady && decision === "approved" && <p role="status">Approval is blocked until all evidence scans are ready.</p>}
      <button disabled={pending || (decision === "approved" && evidenceNotReady)}>Record decision</button>
    </form>}
    {error !== undefined && <ApiState error={error} retry={reload} />}
    <KycResearch submissionId={review.submission_id} />
  </section>;
}
