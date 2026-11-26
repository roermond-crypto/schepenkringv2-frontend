"use client";

import {FilterPanel} from "./filter-panel";
import { useState, type FormEvent } from "react";
import { ApiError, errorMessage, mutation } from "../api-client";
import Link from "next/link";
import {ResourcePage, useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import {FieldErrors} from "./task-pages";
import {AdminStatus} from "./admin-module";
import { ApiState, useApi } from "./api-state";
import { FormBuilder, FormPreview, type FormSchema } from "./form-builder";
import { KycResearchWorkspace } from "./kyc-research";

type Version = { id: string; version_no: number; status: string; schema?: FormSchema; warnings?: string[] };
type Definition = {
  id: string; key: string; name: string; purpose: string; target_type: string; status: string;
  version: number; latest_version?: Version; active_version_id?: string | null;
};
const initialSchema: FormSchema = {
  default_locale: "nl",
  sections: [{ key: "details", label_i18n: { nl: "Gegevens", en: "Details" } }],
  fields: [{ key: "name", section_key: "details", type: "short_text", classification: "personal", label_i18n: { nl: "Naam", en: "Name" } }],
};

export function FormsManager() {
  const [search, setSearch] = useState("");
  const [purpose, setPurpose] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const route = useResourcePage("forms");
  const selected = route.id, creating = route.creating;
  const params = new URLSearchParams({ page: String(page), per_page: "25" });
  if (search) params.set("q", search);
  if (purpose) params.set("purpose", purpose);
  if (status) params.set("status", status);
  const list = useApi<Definition[]>(selected || creating ? null : "/forms?" + params);
  const detail = useApi<Definition>(selected ? "/forms/" + selected : null);
  const selectedForm = detail.result?.data;

  if (creating || selected) return <ResourcePage title={creating ? "Create form" : selectedForm?.name ?? "Form details"} back={route.href()} edit={selected && !route.editing ? route.href(selected,true) : undefined}>
    {creating ? <FormEditor onSaved={route.saved}/> : <ApiState error={detail.error} retry={detail.reload}>{selectedForm && (route.editing ? <FormEditor key={selectedForm.id+":"+selectedForm.version} form={selectedForm} onSaved={id => {detail.reload();route.saved(id);}}/> : <section className="workspace-panel"><AdminStatus value={selectedForm.status}/><dl className="ns-detail"><div><dt>Key</dt><dd>{selectedForm.key}</dd></div><div><dt>Purpose</dt><dd>{selectedForm.purpose}</dd></div><div><dt>Version</dt><dd>{selectedForm.version}</dd></div></dl>{selectedForm.latest_version && <FormPreview formId={selectedForm.id} versionId={selectedForm.latest_version.id}/>}</section>)}</ApiState>}
  </ResourcePage>;
  return <>
    <nav className="workspace-actions" aria-label="Forms workspace"><a href="/admin/forms">Forms</a><a href="/admin/forms/reviews">KYC reviews and submissions</a></nav>
    <section className="workspace-panel">
      <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
        event.preventDefault();
        const inputs = new FormData(event.currentTarget);
        setSearch(String(inputs.get("search")).trim());
        setPurpose(String(inputs.get("purpose")));
        setStatus(String(inputs.get("status")));
        setPage(1);
      }}>
        <label>Search <input name="search" maxLength={100} /></label>
        <label>Purpose <select name="purpose"><option value="">All</option><option value="general">General</option><option value="kyc">KYC</option><option value="yacht_attributes">Yacht attributes</option></select></label>
        <label>Status <select name="status"><option value="">All</option><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></select></label>
        <button>Filter</button>
      </form></FilterPanel>
      <ApiState error={list.error} retry={list.reload}>
        {list.result && <>
          {list.result.data.length ? <div className="workspace-table"><table>
            <thead><tr><th>Name</th><th>Purpose</th><th>Status</th><th>Version</th></tr></thead>
            <tbody>{list.result.data.map((form) => <tr key={form.id}><td><Link href={route.href(form.id)}>{form.name}</Link></td>
              <td>{form.purpose.replaceAll("_", " ")}</td><td>{form.status}</td><td>{form.version}</td></tr>)}</tbody>
          </table></div> : <p>No forms match.</p>}
          <div className="workspace-actions">
            <Link className="ns-button ns-primary" href={route.href("new")}>Create form</Link>
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous page</button>
            <span>Page {page}</span>
            <button type="button" disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>Next page</button>
          </div>
        </>}
      </ApiState>
    </section>
    <KycResearchWorkspace />
  </>;
}

function FormEditor({ form, onSaved }: { form?: Definition; onSaved: (id: string) => void }) {
  const route = useResourcePage("forms");
  const [dirty,setDirty] = useState(false);
  useUnsavedChanges(dirty,route.locale === "nl");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const [action, setAction] = useState(form ? "save" : "create");
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [locale, setLocale] = useState("en");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [schema, setSchema] = useState<FormSchema>(form?.latest_version?.schema ?? initialSchema);
  const path = form ? "/forms/" + form.id : "/forms";
  const versions = useApi<Version[]>(form && versionsOpen ? path + "/versions" : null);
  const preview = useApi<{ schema: unknown }>(form?.status === "active" && previewOpen ? path + "/schema?locale=" + locale : null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inputs = new FormData(event.currentTarget);
    if (action === "archive" && !window.confirm("Archive this form? Existing submissions are retained.")) return;
    setError(undefined);
    setPending(true);
    try {
      const change_reason = String(inputs.get("reason")).trim();
      if (!change_reason) throw new SyntaxError("Enter a change reason.");
      const name = inputs.get("name");
      const key = inputs.get("key");
      const schema = action === "save" || action === "create" ? JSON.parse(String(inputs.get("schema"))) : undefined;
      const payload = action === "create" ? { name, key, purpose: inputs.get("purpose"), target_type: inputs.get("target"), schema, change_reason }
        : action === "save" ? { schema, change_reason }
          : action === "clone" ? { name, key, change_reason }
          : action === "publish" ? { version_id: inputs.get("version_id"), expected_version: form?.version, change_reason } : { change_reason };
      const url = action === "save" || action === "create" ? path : path + "/" + action;
      const { data } = await mutation<Definition>(url, action === "save" ? "PATCH" : "POST", payload, form?.version);
      setDirty(false);
      onSaved(data.id);
    } catch (failure) {
      setError(failure instanceof SyntaxError ? failure.message : failure);
    } finally {
      setPending(false);
    }
  }

  return <section className="workspace-panel">
    <h2>{form?.name ?? "Create form"}</h2>
    {form && <>
      <p>{form.key} · {form.status} · revision {form.version}</p>
      {!!form.latest_version?.warnings?.length && <ul>{form.latest_version.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      <div className="workspace-actions">
        <button type="button" onClick={() => setVersionsOpen(!versionsOpen)} aria-expanded={versionsOpen}>Versions</button>
        {form.latest_version && <button type="button" onClick={() => setPreviewOpen(!previewOpen)}>Role preview</button>}
        {form.status === "active" && <button type="button" onClick={() => setPreviewOpen(!previewOpen)} aria-expanded={previewOpen}>Published schema</button>}
      </div>
      {versionsOpen && <ApiState error={versions.error} retry={versions.reload}>
        {versions.result && <ul>{versions.result.data.map((version) => <li key={version.id}>Version {version.version_no} · {version.status}</li>)}</ul>}
      </ApiState>}
      {previewOpen && <>
        {form.latest_version && <FormPreview formId={form.id} versionId={form.latest_version.id} />}
        <label>Preview language <select value={locale} onChange={(event) => setLocale(event.target.value)}>
          <option value="en">English</option><option value="nl">Dutch</option><option value="de">German</option>
        </select></label>
        <ApiState error={preview.error} retry={preview.reload}>{preview.result && <pre className="workspace-json">{JSON.stringify(preview.result.data.schema ?? preview.result.data, null, 2)}</pre>}</ApiState>
      </>}
    </>}
    {form?.status !== "archived" && <form className="workspace-fields form-editor" onSubmit={submit} onChange={() => setDirty(true)} aria-busy={pending}>
      {form && <label>Action <select value={action} onChange={(event) => { setAction(event.target.value); setError(undefined); }}>
        <option value="save">Save new draft version</option><option value="clone">Clone</option>
        {form.latest_version?.status === "draft" && <option value="publish">Publish a draft version</option>}
        <option value="archive">Archive</option>
      </select></label>}
      {(action === "create" || action === "clone") && <>
        <label>Form name<input name="name" required maxLength={160} /></label>
        <label>Form key<input name="key" required pattern="[a-z][a-z0-9_]*" maxLength={64} /></label>
      </>}
      {action === "create" && <>
        <label>Purpose<select name="purpose"><option value="general">General</option><option value="kyc">KYC</option><option value="yacht_attributes">Yacht attributes</option></select></label>
        <label>Target<select name="target"><option value="user">Person</option><option value="organization">Organization</option><option value="yacht">Yacht</option></select></label>
      </>}
      {(action === "save" || action === "create") && <FormBuilder schema={schema} onChange={next => {setSchema(next);setDirty(true);}} />}
      {action === "publish" && <label>Draft version<select name="version_id" required>
        {form?.latest_version?.status === "draft" && <option value={form.latest_version.id}>Version {form.latest_version.version_no}</option>}
        {versions.result?.data.filter((version) => version.status === "draft" && version.id !== form?.latest_version?.id).map((version) => <option key={version.id} value={version.id}>Version {version.version_no}</option>)}
      </select></label>}
      <label>Change reason<input name="reason" required maxLength={250} /></label>
      <FieldErrors failure={error}/>
      {form && error instanceof ApiError && error.status === 409 && <button type="button" onClick={() => onSaved(form.id)}>Load latest form (discard edits)</button>}
      <div className="ns-form-actions"><Link className="ns-button" href={route.href(form?.id)}>Cancel</Link><button disabled={pending}>{action === "save" ? "Save draft" : action.charAt(0).toUpperCase() + action.slice(1)}</button></div>
    </form>}
  </section>;
}
