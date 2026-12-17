"use client";

import { Select } from "./ui-select";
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
import { statusLabel } from "../i18n-terms";
import { BadgeCheck, ChevronRight, FileText, Plus, Search, Ship } from "lucide-react";
import { EmptyState, Meta, Skeleton, StatusBadge, statusTone } from "./ui";
import "../admin-center.css";

const useT = () => { const locale = useLocale(); return (nl: string, en: string, de: string, fr?: string) => translate(locale, { nl, en, de, fr }); };
const purposeNames: Record<string, [string, string, string, string]> = { general: ["Algemeen", "General", "Allgemein", "Général"], kyc: ["KYC / identiteit", "KYC / identity", "KYC / Identität", "KYC / identité"], yacht_attributes: ["Jachtkenmerken", "Yacht attributes", "Yachtmerkmale", "Caractéristiques du yacht"] };
const purposeIcon = (purpose: string) => purpose === "kyc" ? BadgeCheck : purpose === "yacht_attributes" ? Ship : FileText;
const purposeTone = (purpose: string) => purpose === "kyc" ? "violet" : purpose === "yacht_attributes" ? "accent" : "amber";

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
  const t = useT(); const uiLocale = useLocale();
  const selected = route.id, creating = route.creating;
  const params = new URLSearchParams({ page: String(page), per_page: "25" });
  if (search) params.set("q", search);
  if (purpose) params.set("purpose", purpose);
  if (status) params.set("status", status);
  const list = useApi<Definition[]>(selected || creating ? null : "/forms?" + params);
  const detail = useApi<Definition>(selected ? "/forms/" + selected : null);
  const selectedForm = detail.result?.data;

  if (creating || selected) return <ResourcePage title={creating ? t("Formulier maken", "Create form", "Formular erstellen", "Créer un formulaire") : selectedForm?.name ?? t("Formuliergegevens", "Form details", "Formulardetails", "Détails du formulaire")} back={route.href()} edit={selected && !route.editing ? route.href(selected,true) : undefined}>
    {creating ? <FormEditor onSaved={route.saved}/> : <ApiState error={detail.error} retry={detail.reload}>{selectedForm && (route.editing ? <FormEditor key={selectedForm.id+":"+selectedForm.version} form={selectedForm} onSaved={id => {detail.reload();route.saved(id);}}/> : <div className="ag-stack"><FormHero form={selectedForm} />{selectedForm.latest_version && <FormPreview formId={selectedForm.id} versionId={selectedForm.latest_version.id}/>}</div>)}</ApiState>}
  </ResourcePage>;
  const purposes = ["", "general", "kyc", "yacht_attributes"];
  return <div className="ag-stack">
    <div className="ag-row"><span className="ag-spacer" />
      <Link className="ag-btn ag-btn-primary" href={route.href("new")}><Plus size={16} aria-hidden="true" />{t("Formulier maken", "Create form", "Formular erstellen", "Créer un formulaire")}</Link></div>
    <form className="ag-toolbar" role="search" onSubmit={(event) => { event.preventDefault(); setSearch(String(new FormData(event.currentTarget).get("search")).trim()); setPage(1); }}>
      <label className="ag-search"><Search size={16} aria-hidden="true" /><input type="search" name="search" maxLength={100} defaultValue={search} placeholder={t("Zoek een formulier…", "Search forms…", "Formular suchen…", "Rechercher un formulaire…")} aria-label={t("Zoeken", "Search", "Suchen", "Rechercher")} /></label>
      <nav className="ag-seg" aria-label={t("Doel", "Purpose", "Zweck", "Finalité")}>{purposes.map(value => <button key={value || "all"} type="button" aria-pressed={purpose === value} onClick={() => { setPurpose(value); setPage(1); }}>{value ? t(...purposeNames[value]) : t("Alle", "All", "Alle", "Tous")}</button>)}</nav>
      <Select className="ag-select" value={status} aria-label={t("Status", "Status", "Status", "Statut")} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">{t("Alle statussen", "All statuses", "Alle Status", "Tous les statuts")}</option><option value="draft">{t("Concept", "Draft", "Entwurf", "Brouillon")}</option><option value="active">{t("Actief", "Active", "Aktiv", "Actif")}</option><option value="archived">{t("Gearchiveerd", "Archived", "Archiviert", "Archivé")}</option></Select>
    </form>
    <ApiState error={list.error} retry={list.reload}>
      {!list.result && !list.error && <Skeleton rows={3} height={60} />}
      {list.result && <>
        {list.result.data.length ? <div className="ag-card-grid">{list.result.data.map((form) => { const Icon = purposeIcon(form.purpose);
          return <Link key={form.id} className="ag-doc-card ui-rise" href={route.href(form.id)}>
            <span className="ag-doc-card-top"><span className={`ag-tile-icon ui-chip-${purposeTone(form.purpose)}`} aria-hidden="true"><Icon size={19} /></span><span style={{ minWidth: 0, flex: 1 }}><strong>{form.name}</strong><br /><span className="ag-muted">{purposeNames[form.purpose] ? t(...purposeNames[form.purpose]) : form.purpose.replaceAll("_", " ")}</span></span><ChevronRight size={16} className="ag-chevron" aria-hidden="true" /></span>
            <span className="ag-doc-card-foot"><StatusBadge tone={statusTone(form.status)}>{statusLabel(uiLocale, form.status)}</StatusBadge>{form.latest_version && <span>{t("Versie", "Version", "Version", "Version")} {form.latest_version.version_no}{form.latest_version.status === "draft" ? " · " + t("concept klaar", "draft pending", "Entwurf offen", "brouillon en attente") : ""}</span>}<span className="ag-spacer" /><span className="ag-code">{form.key}</span></span>
          </Link>; })}</div>
          : <EmptyState icon={<FileText size={22} />} title={t("Geen formulieren gevonden", "No forms match", "Keine passenden Formulare", "Aucun formulaire trouvé")} action={<Link className="ag-btn ag-btn-primary" href={route.href("new")}>{t("Formulier maken", "Create form", "Formular erstellen", "Créer un formulaire")}</Link>}>{t("Pas je zoekopdracht of filters aan.", "Adjust your search or filters.", "Passen Sie Suche oder Filter an.", "Ajustez la recherche ou les filtres.")}</EmptyState>}
        {(list.result.meta?.last_page ?? 1) > 1 && <div className="ag-pager ui-card">
          <button type="button" className="ag-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Vorige", "Previous", "Zurück", "Précédent")}</button>
          <span>{t("Pagina", "Page", "Seite", "Page")} {page} / {list.result.meta?.last_page}</span>
          <button type="button" className="ag-btn" disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Volgende", "Next", "Weiter", "Suivant")}</button>
        </div>}
      </>}
    </ApiState>
    <KycResearchWorkspace />
  </div>;
}

const targetNames: Record<string, [string, string, string, string]> = { user: ["Persoon", "Person", "Person", "Personne"], organization: ["Organisatie", "Organisation", "Organisation", "Organisation"], yacht: ["Jacht", "Yacht", "Yacht", "Yacht"] };

/** Groups "missing translation" warnings per language instead of listing every field path. */
function FormWarnings({ warnings }: { warnings: string[] }) {
  const t = useT();
  const missing: Record<string, number> = {};
  const other: string[] = [];
  for (const warning of warnings) { const match = /label_i18n\.([a-z]{2})$/.exec(warning); if (match) missing[match[1]] = (missing[match[1]] ?? 0) + 1; else other.push(warning); }
  const names: Record<string, string> = { nl: t("Nederlandse", "Dutch", "niederländische", "néerlandaises"), en: t("Engelse", "English", "englische", "anglaises"), de: t("Duitse", "German", "deutsche", "allemandes"), fr: t("Franse", "French", "französische", "françaises") };
  return <div className="ag-note ag-note-warn" style={{ display: "grid", gap: 6 }}>
    {Object.entries(missing).map(([locale, count]) => <span key={locale}>{t(`${count} ${names[locale] ?? locale} vertalingen ontbreken; het formulier toont dan de standaardtaal.`, `${count} ${names[locale] ?? locale} translations are missing; the form falls back to the default language.`, `${count} ${names[locale] ?? locale} Übersetzungen fehlen; das Formular zeigt dann die Standardsprache.`, `${count} traductions ${names[locale] ?? locale} manquent ; le formulaire utilise la langue par défaut.`)}</span>)}
    {other.length > 0 && <details><summary style={{ cursor: "pointer" }}>{other.length} {t("andere meldingen", "other notices", "weitere Hinweise", "autres remarques")}</summary><span className="ag-muted">{other.join(" · ")}</span></details>}
  </div>;
}

function FormHero({ form }: { form: Definition }) {
  const t = useT(); const locale = useLocale();
  const Icon = purposeIcon(form.purpose);
  const fields = form.latest_version?.schema?.fields.length, sections = form.latest_version?.schema?.sections.length;
  return <div className="ag-stack">
    <div className="ag-hero"><span className={`ag-hero-icon ui-chip-${purposeTone(form.purpose)}`} aria-hidden="true"><Icon size={24} /></span>
      <div className="ag-hero-main"><h2 className="ag-title">{form.name}</h2><div className="ag-hero-meta"><StatusBadge tone={statusTone(form.status)}>{statusLabel(locale, form.status)}</StatusBadge>{form.latest_version && <StatusBadge tone={statusTone(form.latest_version.status)} dot={false}>{t("Laatste versie", "Latest version", "Neueste Version", "Dernière version")} {form.latest_version.version_no} · {statusLabel(locale, form.latest_version.status)}</StatusBadge>}<span className="ag-code">{form.key}</span></div></div></div>
    <dl className="ag-meta-grid ui-card" style={{ padding: 20 }}>
      <Meta label={t("Doel", "Purpose", "Zweck", "Finalité")}>{purposeNames[form.purpose] ? t(...purposeNames[form.purpose]) : form.purpose}</Meta>
      <Meta label={t("Voor", "Target", "Zielobjekt", "Cible")}>{targetNames[form.target_type] ? t(...targetNames[form.target_type]) : form.target_type}</Meta>
      {sections !== undefined && <Meta label={t("Secties", "Sections", "Abschnitte", "Sections")}>{sections}</Meta>}
      {fields !== undefined && <Meta label={t("Velden", "Fields", "Felder", "Champs")}>{fields}</Meta>}
      <Meta label={t("Revisie", "Revision", "Revision", "Révision")}>{form.version}</Meta>
    </dl>
    {!!form.latest_version?.warnings?.length && <FormWarnings warnings={form.latest_version.warnings} />}
  </div>;
}

function FormEditor({ form, onSaved }: { form?: Definition; onSaved: (id: string) => void }) {
  const route = useResourcePage("forms");
  const t = useT(); const uiLocale = useLocale();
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
    if (action === "archive" && !window.confirm(t("Dit formulier archiveren? Bestaande inzendingen blijven bewaard.", "Archive this form? Existing submissions are retained.", "Dieses Formular archivieren? Bestehende Einreichungen bleiben erhalten.", "Archiver ce formulaire ? Les soumissions existantes sont conservées."))) return;
    setError(undefined);
    setPending(true);
    try {
      const change_reason = String(inputs.get("reason")).trim();
      if (!change_reason) throw new SyntaxError(t("Vul een reden voor de wijziging in.", "Enter a change reason.", "Geben Sie einen Änderungsgrund ein.", "Saisissez un motif de modification."));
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

  return <section className="ag-stack">
    {!form && <h2 className="ag-title">{t("Formulier maken", "Create form", "Formular erstellen", "Créer un formulaire")}</h2>}
    {form && <>
      <FormHero form={form} />
      <div className="ag-row">
        <button type="button" className="ag-btn" onClick={() => setVersionsOpen(!versionsOpen)} aria-expanded={versionsOpen}>{t("Versiegeschiedenis", "Version history", "Versionsverlauf", "Historique des versions")}</button>
        {form.latest_version && <button type="button" className="ag-btn" onClick={() => setPreviewOpen(!previewOpen)} aria-expanded={previewOpen}>{t("Voorbeeld per rol", "Role preview", "Rollenvorschau", "Aperçu par rôle")}</button>}
      </div>
      {versionsOpen && <ApiState error={versions.error} retry={versions.reload}>
        {versions.result && <div className="ag-list" style={{ ["--ag-cols" as string]: "minmax(0,1fr) 140px" }}>{versions.result.data.map((version) => <div className="ag-list-row" key={version.id}><span className="ag-person"><span className="ag-tile-icon ui-chip-neutral" aria-hidden="true">v{version.version_no}</span><strong>{t("Versie", "Version", "Version", "Version")} {version.version_no}{version.id === form.active_version_id ? " · " + t("live", "live", "live", "en ligne") : ""}</strong></span><span><StatusBadge tone={statusTone(version.status)}>{statusLabel(uiLocale, version.status)}</StatusBadge></span></div>)}</div>}
      </ApiState>}
      {previewOpen && <>
        {form.latest_version && <FormPreview formId={form.id} versionId={form.latest_version.id} />}
        <label>{t("Voorbeeldtaal", "Preview language", "Vorschausprache", "Langue de l’aperçu")} <Select value={locale} onChange={(event) => setLocale(event.target.value)}>
          <option value="en">{t("Engels", "English", "Englisch", "Anglais")}</option><option value="nl">{t("Nederlands", "Dutch", "Niederländisch", "Néerlandais")}</option><option value="de">{t("Duits", "German", "Deutsch", "Allemand")}</option><option value="fr">{t("Frans", "French", "Französisch", "Français")}</option>
        </Select></label>
        <ApiState error={preview.error} retry={preview.reload}>{preview.result && <pre className="workspace-json">{JSON.stringify(preview.result.data.schema ?? preview.result.data, null, 2)}</pre>}</ApiState>
      </>}
    </>}
    {form?.status !== "archived" && <form className="workspace-fields form-editor" onSubmit={submit} onChange={() => setDirty(true)} aria-busy={pending}>
      {form && <label>{t("Actie", "Action", "Aktion", "Action")} <Select value={action} onChange={(event) => { setAction(event.target.value); setError(undefined); }}>
        <option value="save">{t("Nieuwe conceptversie opslaan", "Save new draft version", "Neue Entwurfsversion speichern", "Enregistrer une nouvelle version brouillon")}</option><option value="clone">{t("Kopiëren", "Clone", "Duplizieren", "Dupliquer")}</option>
        {form.latest_version?.status === "draft" && <option value="publish">{t("Een conceptversie publiceren", "Publish a draft version", "Eine Entwurfsversion veröffentlichen", "Publier une version brouillon")}</option>}
        <option value="archive">{t("Archiveren", "Archive", "Archivieren", "Archiver")}</option>
      </Select></label>}
      {(action === "create" || action === "clone") && <>
        <label>{t("Formuliernaam", "Form name", "Formularname", "Nom du formulaire")}<input name="name" required maxLength={160} /></label>
        <label>{t("Formuliersleutel", "Form key", "Formularschlüssel", "Clé du formulaire")}<input name="key" required pattern="[a-z][a-z0-9_]*" maxLength={64} /></label>
      </>}
      {action === "create" && <>
        <label>{t("Doel", "Purpose", "Zweck", "Finalité")}<Select name="purpose"><option value="general">{t("Algemeen", "General", "Allgemein", "Général")}</option><option value="kyc">KYC</option><option value="yacht_attributes">{t("Jachtkenmerken", "Yacht attributes", "Yachtmerkmale", "Caractéristiques du yacht")}</option></Select></label>
        <label>{t("Doelgroep", "Target", "Zielobjekt", "Cible")}<Select name="target"><option value="user">{t("Persoon", "Person", "Person", "Personne")}</option><option value="organization">{t("Organisatie", "Organization", "Organisation", "Organisation")}</option><option value="yacht">{t("Jacht", "Yacht", "Yacht", "Yacht")}</option></Select></label>
      </>}
      {(action === "save" || action === "create") && <FormBuilder schema={schema} onChange={next => {setSchema(next);setDirty(true);}} />}
      {action === "publish" && <label>{t("Conceptversie", "Draft version", "Entwurfsversion", "Version brouillon")}<Select name="version_id" required>
        {form?.latest_version?.status === "draft" && <option value={form.latest_version.id}>{t("Versie", "Version", "Version", "Version")} {form.latest_version.version_no}</option>}
        {versions.result?.data.filter((version) => version.status === "draft" && version.id !== form?.latest_version?.id).map((version) => <option key={version.id} value={version.id}>{t("Versie", "Version", "Version", "Version")} {version.version_no}</option>)}
      </Select></label>}
      <label>{t("Reden van wijziging", "Change reason", "Änderungsgrund", "Motif de modification")}<input name="reason" required maxLength={250} /></label>
      <FieldErrors failure={error}/>
      {form && error instanceof ApiError && error.status === 409 && <button type="button" onClick={() => onSaved(form.id)}>{t("Laatste formulier laden (wijzigingen verwerpen)", "Load latest form (discard edits)", "Neuestes Formular laden (Änderungen verwerfen)", "Recharger le dernier formulaire (annuler les modifications)")}</button>}
      <div className="ns-form-actions"><Link className="ns-button" href={route.href(form?.id)}>{t("Annuleren", "Cancel", "Abbrechen", "Annuler")}</Link><button disabled={pending}>{({ save: t("Concept opslaan", "Save draft", "Entwurf speichern", "Enregistrer le brouillon"), create: t("Aanmaken", "Create", "Erstellen", "Créer"), clone: t("Kopiëren", "Clone", "Duplizieren", "Dupliquer"), publish: t("Publiceren", "Publish", "Veröffentlichen", "Publier"), archive: t("Archiveren", "Archive", "Archivieren", "Archiver") } as Record<string, string>)[action] ?? action}</button></div>
    </form>}
  </section>;
}
