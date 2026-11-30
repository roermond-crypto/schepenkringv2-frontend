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
import { useLocale } from "./locale-context";
import { translate } from "../i18n";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string) => translate(locale, { nl, en, de }); };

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
  const t = useT();
  const selected = route.id, creating = route.creating;
  const params = new URLSearchParams({ page: String(page), per_page: "25" });
  if (search) params.set("q", search);
  if (purpose) params.set("purpose", purpose);
  if (status) params.set("status", status);
  const list = useApi<Definition[]>(selected || creating ? null : "/forms?" + params);
  const detail = useApi<Definition>(selected ? "/forms/" + selected : null);
  const selectedForm = detail.result?.data;

  if (creating || selected) return <ResourcePage title={creating ? t("Formulier maken", "Create form", "Formular erstellen") : selectedForm?.name ?? t("Formuliergegevens", "Form details", "Formulardetails")} back={route.href()} edit={selected && !route.editing ? route.href(selected,true) : undefined}>
    {creating ? <FormEditor onSaved={route.saved}/> : <ApiState error={detail.error} retry={detail.reload}>{selectedForm && (route.editing ? <FormEditor key={selectedForm.id+":"+selectedForm.version} form={selectedForm} onSaved={id => {detail.reload();route.saved(id);}}/> : <section className="workspace-panel"><AdminStatus value={selectedForm.status}/><dl className="ns-detail"><div><dt>{t("Sleutel", "Key", "Schlüssel")}</dt><dd>{selectedForm.key}</dd></div><div><dt>{t("Doel", "Purpose", "Zweck")}</dt><dd>{selectedForm.purpose}</dd></div><div><dt>{t("Versie", "Version", "Version")}</dt><dd>{selectedForm.version}</dd></div></dl>{selectedForm.latest_version && <FormPreview formId={selectedForm.id} versionId={selectedForm.latest_version.id}/>}</section>)}</ApiState>}
  </ResourcePage>;
  return <>
    <nav className="workspace-actions" aria-label={t("Formulieren", "Forms workspace", "Formulare")}><a href="/admin/forms">{t("Formulieren", "Forms", "Formulare")}</a><a href="/admin/forms/reviews">{t("KYC-beoordelingen en inzendingen", "KYC reviews and submissions", "KYC-Prüfungen und Einreichungen")}</a></nav>
    <section className="workspace-panel">
      <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
        event.preventDefault();
        const inputs = new FormData(event.currentTarget);
        setSearch(String(inputs.get("search")).trim());
        setPurpose(String(inputs.get("purpose")));
        setStatus(String(inputs.get("status")));
        setPage(1);
      }}>
        <label>{t("Zoeken", "Search", "Suchen")} <input name="search" maxLength={100} /></label>
        <label>{t("Doel", "Purpose", "Zweck")} <select name="purpose"><option value="">{t("Alle", "All", "Alle")}</option><option value="general">{t("Algemeen", "General", "Allgemein")}</option><option value="kyc">KYC</option><option value="yacht_attributes">{t("Jachtkenmerken", "Yacht attributes", "Yachtmerkmale")}</option></select></label>
        <label>Status <select name="status"><option value="">{t("Alle", "All", "Alle")}</option><option value="draft">{t("Concept", "Draft", "Entwurf")}</option><option value="active">{t("Actief", "Active", "Aktiv")}</option><option value="archived">{t("Gearchiveerd", "Archived", "Archiviert")}</option></select></label>
        <button>{t("Filteren", "Filter", "Filtern")}</button>
      </form></FilterPanel>
      <ApiState error={list.error} retry={list.reload}>
        {list.result && <>
          {list.result.data.length ? <div className="workspace-table"><table>
            <thead><tr><th>{t("Naam", "Name", "Name")}</th><th>{t("Doel", "Purpose", "Zweck")}</th><th>Status</th><th>{t("Versie", "Version", "Version")}</th></tr></thead>
            <tbody>{list.result.data.map((form) => <tr key={form.id}><td><Link href={route.href(form.id)}>{form.name}</Link></td>
              <td>{form.purpose.replaceAll("_", " ")}</td><td>{form.status}</td><td>{form.version}</td></tr>)}</tbody>
          </table></div> : <p>{t("Geen formulieren gevonden.", "No forms match.", "Keine passenden Formulare.")}</p>}
          <div className="workspace-actions">
            <Link className="ns-button ns-primary" href={route.href("new")}>{t("Formulier maken", "Create form", "Formular erstellen")}</Link>
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Vorige pagina", "Previous page", "Vorherige Seite")}</button>
            <span>{t("Pagina", "Page", "Seite")} {page}</span>
            <button type="button" disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende pagina", "Next page", "Nächste Seite")}</button>
          </div>
        </>}
      </ApiState>
    </section>
    <KycResearchWorkspace />
  </>;
}

function FormEditor({ form, onSaved }: { form?: Definition; onSaved: (id: string) => void }) {
  const route = useResourcePage("forms");
  const t = useT();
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
    if (action === "archive" && !window.confirm(t("Dit formulier archiveren? Bestaande inzendingen blijven bewaard.", "Archive this form? Existing submissions are retained.", "Dieses Formular archivieren? Bestehende Einreichungen bleiben erhalten."))) return;
    setError(undefined);
    setPending(true);
    try {
      const change_reason = String(inputs.get("reason")).trim();
      if (!change_reason) throw new SyntaxError(t("Vul een reden voor de wijziging in.", "Enter a change reason.", "Geben Sie einen Änderungsgrund ein."));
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
    <h2>{form?.name ?? t("Formulier maken", "Create form", "Formular erstellen")}</h2>
    {form && <>
      <p>{form.key} · {form.status} · {t("revisie", "revision", "Revision")} {form.version}</p>
      {!!form.latest_version?.warnings?.length && <ul>{form.latest_version.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      <div className="workspace-actions">
        <button type="button" onClick={() => setVersionsOpen(!versionsOpen)} aria-expanded={versionsOpen}>{t("Versies", "Versions", "Versionen")}</button>
        {form.latest_version && <button type="button" onClick={() => setPreviewOpen(!previewOpen)}>{t("Voorbeeld per rol", "Role preview", "Rollenvorschau")}</button>}
        {form.status === "active" && <button type="button" onClick={() => setPreviewOpen(!previewOpen)} aria-expanded={previewOpen}>{t("Gepubliceerd schema", "Published schema", "Veröffentlichtes Schema")}</button>}
      </div>
      {versionsOpen && <ApiState error={versions.error} retry={versions.reload}>
        {versions.result && <ul>{versions.result.data.map((version) => <li key={version.id}>{t("Versie", "Version", "Version")} {version.version_no} · {version.status}</li>)}</ul>}
      </ApiState>}
      {previewOpen && <>
        {form.latest_version && <FormPreview formId={form.id} versionId={form.latest_version.id} />}
        <label>{t("Voorbeeldtaal", "Preview language", "Vorschausprache")} <select value={locale} onChange={(event) => setLocale(event.target.value)}>
          <option value="en">{t("Engels", "English", "Englisch")}</option><option value="nl">{t("Nederlands", "Dutch", "Niederländisch")}</option><option value="de">{t("Duits", "German", "Deutsch")}</option>
        </select></label>
        <ApiState error={preview.error} retry={preview.reload}>{preview.result && <pre className="workspace-json">{JSON.stringify(preview.result.data.schema ?? preview.result.data, null, 2)}</pre>}</ApiState>
      </>}
    </>}
    {form?.status !== "archived" && <form className="workspace-fields form-editor" onSubmit={submit} onChange={() => setDirty(true)} aria-busy={pending}>
      {form && <label>{t("Actie", "Action", "Aktion")} <select value={action} onChange={(event) => { setAction(event.target.value); setError(undefined); }}>
        <option value="save">{t("Nieuwe conceptversie opslaan", "Save new draft version", "Neue Entwurfsversion speichern")}</option><option value="clone">{t("Kopiëren", "Clone", "Duplizieren")}</option>
        {form.latest_version?.status === "draft" && <option value="publish">{t("Een conceptversie publiceren", "Publish a draft version", "Eine Entwurfsversion veröffentlichen")}</option>}
        <option value="archive">{t("Archiveren", "Archive", "Archivieren")}</option>
      </select></label>}
      {(action === "create" || action === "clone") && <>
        <label>{t("Formuliernaam", "Form name", "Formularname")}<input name="name" required maxLength={160} /></label>
        <label>{t("Formuliersleutel", "Form key", "Formularschlüssel")}<input name="key" required pattern="[a-z][a-z0-9_]*" maxLength={64} /></label>
      </>}
      {action === "create" && <>
        <label>{t("Doel", "Purpose", "Zweck")}<select name="purpose"><option value="general">{t("Algemeen", "General", "Allgemein")}</option><option value="kyc">KYC</option><option value="yacht_attributes">{t("Jachtkenmerken", "Yacht attributes", "Yachtmerkmale")}</option></select></label>
        <label>{t("Doelgroep", "Target", "Zielobjekt")}<select name="target"><option value="user">{t("Persoon", "Person", "Person")}</option><option value="organization">{t("Organisatie", "Organization", "Organisation")}</option><option value="yacht">{t("Jacht", "Yacht", "Yacht")}</option></select></label>
      </>}
      {(action === "save" || action === "create") && <FormBuilder schema={schema} onChange={next => {setSchema(next);setDirty(true);}} />}
      {action === "publish" && <label>{t("Conceptversie", "Draft version", "Entwurfsversion")}<select name="version_id" required>
        {form?.latest_version?.status === "draft" && <option value={form.latest_version.id}>{t("Versie", "Version", "Version")} {form.latest_version.version_no}</option>}
        {versions.result?.data.filter((version) => version.status === "draft" && version.id !== form?.latest_version?.id).map((version) => <option key={version.id} value={version.id}>{t("Versie", "Version", "Version")} {version.version_no}</option>)}
      </select></label>}
      <label>{t("Reden van wijziging", "Change reason", "Änderungsgrund")}<input name="reason" required maxLength={250} /></label>
      <FieldErrors failure={error}/>
      {form && error instanceof ApiError && error.status === 409 && <button type="button" onClick={() => onSaved(form.id)}>{t("Laatste formulier laden (wijzigingen verwerpen)", "Load latest form (discard edits)", "Neuestes Formular laden (Änderungen verwerfen)")}</button>}
      <div className="ns-form-actions"><Link className="ns-button" href={route.href(form?.id)}>{t("Annuleren", "Cancel", "Abbrechen")}</Link><button disabled={pending}>{({ save: t("Concept opslaan", "Save draft", "Entwurf speichern"), create: t("Aanmaken", "Create", "Erstellen"), clone: t("Kopiëren", "Clone", "Duplizieren"), publish: t("Publiceren", "Publish", "Veröffentlichen"), archive: t("Archiveren", "Archive", "Archivieren") } as Record<string, string>)[action] ?? action}</button></div>
    </form>}
  </section>;
}
