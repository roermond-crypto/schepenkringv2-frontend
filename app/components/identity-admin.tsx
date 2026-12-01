"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError, errorMessage, type ScopeType } from "../api-client";
import type { ResourceAccessPreview, MatrixPreview, Approval, Assignment, DirectoryUser, Grant, IdentityChange, IdentityRole, Permission, ScopeRecord } from "../identity-types";
import { ApiState, useApi } from "./api-state";
import { AdminModule, AdminStatus } from "./admin-module";
import { useSession } from "./session-workspace";
import { MfaRedirect } from "./mfa-redirect";
import { useLocale } from "./locale-context";
import { intlLocale, translate, type Locale } from "../i18n";
import { humanize, statusLabel } from "../i18n-terms";
import { Anchor, Briefcase, ChevronRight, Handshake, Info, KeyRound, Search, Ship, ShieldCheck, UserCog, Users } from "lucide-react";
import { Avatar, EmptyState, Meta, Skeleton, StatusBadge, statusTone } from "./ui";
import "../admin-center.css";

/** English first, then Dutch, German and French: `t("Save", "Opslaan", "Speichern", "Enregistrer")`. */
function useCopy() {
  const locale = useLocale();
  return (en: string, nl: string, de: string, fr?: string) => translate(locale, { nl, en, de, fr });
}
type Names = Record<string, { nl: string; de: string; fr?: string }>;
const tabNames: Names = { Roles: { nl: "Rollen", de: "Rollen", fr: "Rôles" }, Matrix: { nl: "Rechtenmatrix", de: "Berechtigungsmatrix", fr: "Matrice des droits" }, Assignments: { nl: "Toewijzingen", de: "Zuweisungen", fr: "Attributions" }, "Access Preview": { nl: "Toegang testen", de: "Zugriff testen", fr: "Tester l’accès" } };
const scopeNames: Names = { platform: { nl: "platform", de: "Plattform", fr: "plateforme" }, organization: { nl: "organisatie", de: "Organisation", fr: "organisation" }, location: { nl: "locatie", de: "Standort", fr: "site" }, case: { nl: "dossier", de: "Vorgang", fr: "dossier" }, own: { nl: "eigen records", de: "eigene Datensätze", fr: "ses propres dossiers" }, assigned: { nl: "toegewezen", de: "zugewiesen", fr: "attribués" }, office: { nl: "kantoor", de: "Büro", fr: "agence" }, case_participant: { nl: "deelnemer dossier", de: "Vorgangsbeteiligte", fr: "participant au dossier" } };
const groupNames: Names = { buyer: { nl: "koper", de: "Käufer", fr: "acheteur" }, seller: { nl: "verkoper", de: "Verkäufer", fr: "vendeur" }, harbour: { nl: "haven", de: "Hafen", fr: "port" }, broker: { nl: "makelaar", de: "Makler", fr: "courtier" } };
const actionNames: Record<string, { nl: string; en: string; de: string; fr: string }> = {
  view: { nl: "Bekijken", en: "View", de: "Ansehen", fr: "Consulter" }, create: { nl: "Aanmaken", en: "Create", de: "Erstellen", fr: "Créer" },
  update: { nl: "Bewerken", en: "Edit", de: "Bearbeiten", fr: "Modifier" }, delete: { nl: "Verwijderen", en: "Delete", de: "Löschen", fr: "Supprimer" },
  manage: { nl: "Beheren", en: "Manage", de: "Verwalten", fr: "Gérer" }, approve: { nl: "Goedkeuren", en: "Approve", de: "Freigeben", fr: "Approuver" },
  publish: { nl: "Publiceren", en: "Publish", de: "Veröffentlichen", fr: "Publier" }, assign: { nl: "Toewijzen", en: "Assign", de: "Zuweisen", fr: "Attribuer" },
  invite: { nl: "Uitnodigen", en: "Invite", de: "Einladen", fr: "Inviter" }, review: { nl: "Beoordelen", en: "Review", de: "Prüfen", fr: "Examiner" },
  act: { nl: "Uitvoeren", en: "Act", de: "Ausführen", fr: "Exécuter" }, export: { nl: "Exporteren", en: "Export", de: "Exportieren", fr: "Exporter" },
  submit: { nl: "Indienen", en: "Submit", de: "Einreichen", fr: "Soumettre" }, archive: { nl: "Archiveren", en: "Archive", de: "Archivieren", fr: "Archiver" },
  deactivate: { nl: "Deactiveren", en: "Deactivate", de: "Deaktivieren", fr: "Désactiver" }, send: { nl: "Versturen", en: "Send", de: "Senden", fr: "Envoyer" },
};
const roleIcons: Record<string, typeof Users> = { buyer: Handshake, seller: Ship, harbour: Anchor, broker: Briefcase };
const roleTones: Record<string, string> = { buyer: "sky", seller: "emerald", harbour: "accent", broker: "violet" };
const riskNames: Record<string, { nl: string; en: string; de: string; fr: string }> = { low: { nl: "laag", en: "low", de: "niedrig", fr: "faible" }, standard: { nl: "normaal", en: "standard", de: "normal", fr: "normal" }, medium: { nl: "gemiddeld", en: "medium", de: "mittel", fr: "moyen" }, elevated: { nl: "verhoogd", en: "elevated", de: "erhöht", fr: "élevé" }, high: { nl: "hoog", en: "high", de: "hoch", fr: "élevé" }, critical: { nl: "kritiek", en: "critical", de: "kritisch", fr: "critique" } };
const moduleLabel = (module: string) => humanize(module).replace(/^Ai\b/, "AI").replace(/\bKyc\b/i, "KYC").replace(/\bCms\b/i, "CMS");
const riskTone = (risk: string) => risk === "elevated" ? "warning" : risk === "critical" || risk === "high" ? "danger" : risk === "medium" ? "warning" : "neutral";
/** Status-like API values: unchanged in English, translated for Dutch and German. */
const valueLabel = (locale: Locale, value: string) => locale === "en" ? value : statusLabel(locale, value);
const named = (names: Names, value: string, locale: Locale) => locale === "nl" || locale === "de" || locale === "fr" ? names[value]?.[locale] ?? humanize(value).toLowerCase() : value.replaceAll("_", " ");
/** Readable permission action, e.g. "listings.publish" → "Publiceren". */
const actionLabel = (entry: Permission, locale: Locale) => { const verb = entry.action.split(/[._]/).at(-1) ?? entry.action; const known = actionNames[verb]; return known ? translate(locale, known) + (entry.action.includes("_") || entry.action.includes(".") ? " · " + humanize(entry.action.replace(/[._]?[a-z]+$/, "")).toLowerCase() : "") : humanize(entry.action); };

const tabs = ["Roles", "Matrix", "Assignments", "Access Preview"] as const;
const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
function ReasonField() {
  const t = useCopy();
  return <label>{t("Reason", "Reden", "Grund")}<input name="reason" required minLength={3} maxLength={500} /></label>;
}
const id = encodeURIComponent;
type Send = <T>(path: string, method: "POST" | "PATCH" | "PUT", body: unknown, version?: number) => ReturnType<typeof api<T>>;

export function IdentityAdmin() {
  const { account, platformAdmin } = useSession();
  const [localTab, setTab] = useState<typeof tabs[number]>("Roles");
  const route=useResourcePage("roles-permissions");
  const tab=route.id==="matrix"?"Matrix":route.id==="assignments"?"Assignments":localTab;
  const role=["matrix","assignments"].includes(route.id??"")?"":route.id ?? "";
  const setRole=(value:string)=>route.open(value || undefined);
  const can = (key: string) => account.capabilities.includes(key);
  const locale = useLocale(); const t = useCopy();
  if (!platformAdmin || !can("roles.view")) return <section className="workspace-panel"><p role="alert">{t("You don’t have access to manage roles and permissions.", "Je hebt geen toegang om rollen en rechten te beheren.", "Sie haben keinen Zugriff auf die Verwaltung von Rollen und Berechtigungen.")}</p></section>;

  return <AdminModule title={t("Roles & permissions", "Rollen en rechten", "Rollen und Berechtigungen")} description={t("Manage access to this platform.", "Beheer de toegang tot dit platform.", "Den Zugriff auf diese Plattform verwalten.")}>
    <nav className="ag-seg" aria-label={t("Identity management", "Identiteitsbeheer", "Identitätsverwaltung", "Gestion des identités")} style={{ marginBottom: 20 }}>
      {tabs.filter((value) => value !== "Assignments" && value !== "Access Preview" || can("users.view")).map((value) => { const Icon = { Roles: ShieldCheck, Matrix: KeyRound, Assignments: UserCog, "Access Preview": Search }[value];
        return <button data-leave-form key={value} type="button" aria-pressed={tab === value} onClick={() => {if(value==="Matrix")route.open("matrix");else if(value==="Assignments")route.open("assignments");else{setTab(value);if(route.id)route.open();}}}><Icon size={15} aria-hidden="true" />{named(tabNames, value, locale)}</button>; })}
    </nav>
    {tab === "Roles" && <Roles selected={role} select={setRole} openMatrix={() => route.open("matrix")} />}
    {tab === "Matrix" && <Matrix />}
    {tab === "Assignments" && can("users.view") && <Assignments />}
    {tab === "Access Preview" && can("users.view") && <Preview />}
  </AdminModule>;
}

function SearchPages<T>({ path, label, children }: { path: string; label: string; children: (rows: T[]) => ReactNode }) {
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ page: String(page), per_page: "20" });
  if (term) query.set("search", term);
  const state = useApi<T[]>(path + (path.includes("?") ? "&" : "?") + query);
  const t = useCopy();
  const last = state.result?.meta?.last_page ?? page;
  return <div className="ag-stack">
    <form className="ag-toolbar" role="search" onSubmit={(event) => {
      event.preventDefault(); setTerm(field(new FormData(event.currentTarget), "search")); setPage(1);
    }}>
      <label className="ag-search"><Search size={16} aria-hidden="true" /><input type="search" name="search" maxLength={100} placeholder={label} aria-label={label} /></label>
      <button className="ag-btn">{t("Search", "Zoeken", "Suchen", "Rechercher")}</button>
      {term && <button type="button" className="ag-btn ag-btn-ghost" onClick={() => { setTerm(""); setPage(1); }}>{t("Clear", "Wissen", "Zurücksetzen", "Effacer")}</button>}
    </form>
    <ApiState error={state.error} retry={state.reload}>
      {!state.result && !state.error && <Skeleton rows={4} height={44} />}
      {state.result && <>
        {state.result.data.length ? children(state.result.data) : <EmptyState icon={<Search size={22} />} title={t("No results", "Geen resultaten", "Keine Ergebnisse", "Aucun résultat")}>{t("Try a different search term.", "Probeer een andere zoekterm.", "Versuchen Sie einen anderen Suchbegriff.", "Essayez un autre terme de recherche.")}</EmptyState>}
        {last > 1 && <div className="ag-pager">
          <button type="button" className="ag-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Previous", "Vorige", "Zurück", "Précédent")}</button>
          <span>{t(`Page ${page} of ${last}`, `Pagina ${page} van ${last}`, `Seite ${page} von ${last}`, `Page ${page} sur ${last}`)}</span>
          <button type="button" className="ag-btn" disabled={page >= last} onClick={() => setPage(page + 1)}>{t("Next", "Volgende", "Weiter", "Suivant")}</button>
        </div>}
      </>}
    </ApiState>
  </div>;
}

function Action({ label, perform, children, done, disabled = false, confirm }: {
  label: string; perform: (values: FormData, send: Send) => Promise<IdentityChange | void>; children?: ReactNode; done?: string; disabled?: boolean; confirm?: string;
}) {
  const t = useCopy();
  const { refresh } = useSession();
  const [dirty,setDirty]=useState(false);
  useUnsavedChanges(dirty);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<IdentityChange>();
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState<unknown>();
  const retry = useRef<{ signature: string; key: string }>(null);
  const send: Send = (path, method, body, version) => {
    const signature = JSON.stringify([method, path, body, version]);
    if (retry.current?.signature !== signature) retry.current = { signature, key: crypto.randomUUID() };
    return api(path, { method, body, version, idempotencyKey: retry.current.key });
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if(confirm && !window.confirm(confirm)) return;
    setBusy(true); setFailure(undefined); setNotice(""); setResult(undefined);
    try {
      const change = await perform(new FormData(form), send);
      retry.current = null;
      setDirty(false);
      setResult(change ?? undefined);
      setNotice(change?.status === "pending_approval"
        ? t("Submitted for independent administrator approval. Access is unchanged.", "Ingediend ter goedkeuring door een onafhankelijke beheerder. De toegang is ongewijzigd.", "Zur Freigabe durch einen unabhängigen Administrator eingereicht. Der Zugriff ist unverändert.")
        : done ?? t("Saved.", "Opgeslagen.", "Gespeichert."));
      const input = form.elements.namedItem("reason");
      if (input instanceof HTMLInputElement) input.value = "";
      refresh();
    } catch (error) {
      setFailure(error);
      if (error instanceof ApiError && error.status < 500 && error.status !== 429) retry.current = null;
      if (error instanceof ApiError && [401, 403, 409].includes(error.status) && error.code !== "MFA_REQUIRED") refresh();
    } finally { setBusy(false); }
  }
  const details = failure instanceof ApiError && failure.status === 422 && failure.details && typeof failure.details === "object"
    ? Object.values(failure.details).flat().filter((value): value is string => typeof value === "string") : [];
  return <>
    <form className="workspace-fields" onSubmit={submit} onChange={()=>setDirty(true)} aria-busy={busy}>
      <fieldset disabled={busy} className="identity-fields">
        {children}<ReasonField /><button disabled={disabled}>{busy ? t("Saving…", "Opslaan…", "Wird gespeichert…") : label}</button>
      </fieldset>
    </form>
    {notice && <p role="status">{notice}{result?.impact && ` ${t("Affected users", "Betrokken gebruikers", "Betroffene Benutzer")}: ${result.impact.users}.`}</p>}
    {result?.change_request_id && <p>{t("Request ID", "Verzoek-ID", "Anfrage-ID")}: <code>{result.change_request_id}</code></p>}
    {result?.diff && <GrantDiff before={result.diff.before} after={result.diff.after} />}
    {failure instanceof ApiError && failure.code === "MFA_REQUIRED" ? <MfaRedirect /> : failure != null && <p role="alert">{errorMessage(failure)} {details.join(" ")}</p>}
  </>;
}

function RoleDirectory({ selected, select, activeOnly = false }: { selected: string; select: (id: string) => void; activeOnly?: boolean }) {
  const locale = useLocale(); const t = useCopy();
  return <SearchPages<IdentityRole> path={activeOnly ? "/roles?status=active" : "/roles"} label={t("Search roles", "Rollen zoeken", "Rollen suchen", "Rechercher des rôles")}>{(rows) =>
    <div className="ag-role-grid" role="list" aria-label={t("Roles", "Rollen", "Rollen", "Rôles")}>
      {rows.map((row) => { const Icon = roleIcons[row.role_group ?? ""] ?? (row.key === "super_admin" ? KeyRound : ShieldCheck); const tone = roleTones[row.role_group ?? ""] ?? (row.key === "super_admin" ? "rose" : "amber");
        return <button key={row.id} role="listitem" type="button" className="ag-role-card ui-rise" aria-pressed={selected === row.id} onClick={() => select(row.id)}>
          <span className="ag-role-card-top"><span className={`ag-tile-icon ui-chip-${tone}`} aria-hidden="true"><Icon size={19} /></span><span style={{ minWidth: 0 }}><strong>{row.name}</strong><br /><span className="ag-code" title={t("Technical key", "Technische sleutel", "Technischer Schlüssel", "Clé technique")}>{row.key}</span></span></span>
          <span className="ag-badges">
            {row.role_group && <StatusBadge tone="accent" dot={false}>{humanize(named(groupNames, row.role_group, locale))}</StatusBadge>}
            <StatusBadge tone={row.is_system_template ? "neutral" : "brass"} dot={false}>{row.is_system_template ? t("System template", "Systeemsjabloon", "Systemvorlage", "Modèle système") : t("Custom role", "Eigen rol", "Eigene Rolle", "Rôle personnalisé")}</StatusBadge>
          </span>
          <span className="ag-role-card-foot"><StatusBadge tone={statusTone(row.status)}>{statusLabel(locale, row.status)}</StatusBadge><ChevronRight size={16} className="ag-chevron" aria-hidden="true" /></span>
        </button>; })}
    </div>}
  </SearchPages>;
}

function RoleForm({ source, select }: { source?: IdentityRole; select: (value: string) => void }) {
  const [group, setGroup] = useState(source?.role_group ?? "");
  const [scopes, setScopes] = useState<ScopeType[]>(source?.allowed_scope_types ?? ["platform", "organization", "location", "case"]);
  const locale = useLocale(); const t = useCopy();
  return <Action label={source ? t("Clone role", "Rol klonen", "Rolle klonen") : t("Create role", "Rol aanmaken", "Rolle erstellen")} perform={async (form, send) => {
    if (!scopes.length) throw new ApiError(422, "SCOPE_REQUIRED", t("Select at least one assignment context.", "Kies minimaal één toewijzingscontext.", "Wählen Sie mindestens einen Zuweisungskontext."));
    const { data } = await send<IdentityRole>(source ? "/roles/" + id(source.id) + "/clone" : "/roles", "POST",
      { key: field(form, "key"), name: field(form, "name"), reason: field(form, "reason"), role_group: group || null,
        requires_invitation: form.get("requires_invitation") === "on", allowed_scope_types: scopes });
    select(data.id);
  }}>
    <label>{t("Machine key", "Technische sleutel", "Technischer Schlüssel")}<input name="key" required pattern="[a-z][a-z0-9_]*" maxLength={64} /></label>
    <label>{t("Display name", "Weergavenaam", "Anzeigename")}<input name="name" defaultValue={source ? source.name + t(" copy", " kopie", " Kopie") : ""} required maxLength={255} /></label>
    <label>{t("Portal group", "Portaalgroep", "Portalgruppe")}<Select value={group} onChange={event => setGroup(event.target.value)}>
      <option value="">{t("No portal group", "Geen portaalgroep", "Keine Portalgruppe")}</option>{["buyer", "seller", "harbour", "broker"].map(value => <option key={value} value={value}>{named(groupNames, value, locale)}</option>)}
    </Select></label>
    <label className="workspace-checkbox"><input name="requires_invitation" type="checkbox" defaultChecked={source?.requires_invitation} />{t("Require verified invitation", "Geverifieerde uitnodiging verplicht", "Bestätigte Einladung erforderlich")}</label>
    <fieldset><legend>{t("Allowed assignment contexts", "Toegestane toewijzingscontexten", "Zulässige Zuweisungskontexte")}</legend>{(["platform", "organization", "location", "case"] as ScopeType[]).map(scope =>
      <label key={scope} className="workspace-checkbox"><input type="checkbox" checked={scopes.includes(scope)} onChange={event =>
        setScopes(event.target.checked ? [...scopes, scope] : scopes.filter(value => value !== scope))} />{named(scopeNames, scope, locale)}</label>)}</fieldset>
    <p>{t("Harbour and broker groups require invitations. The server can further restrict contexts and invitations based on permissions.", "Haven- en makelaarsgroepen vereisen een uitnodiging. De server kan contexten en uitnodigingen verder beperken op basis van rechten.", "Hafen- und Maklergruppen erfordern eine Einladung. Der Server kann Kontexte und Einladungen anhand von Berechtigungen weiter einschränken.")}</p>
  </Action>;
}

function Roles({ selected, select, openMatrix }: { selected: string; select: (value: string) => void; openMatrix: () => void }) {
  const route=useResourcePage("roles-permissions");
  const { account } = useSession();
  const state = useApi<IdentityRole>(selected ? "/roles/" + id(selected) : null);
  const role = state.result?.data;
  const can = (key: string) => account.capabilities.includes(key);
  const locale = useLocale(); const t = useCopy();
  if(route.creating) return <ResourcePage title={t("Create role", "Rol aanmaken", "Rolle erstellen")} back={route.href()}>{can("roles.create") ? <RoleForm select={select}/> : <p role="alert">{t("No permission to create roles.", "Geen recht om rollen aan te maken.", "Keine Berechtigung zum Erstellen von Rollen.")}</p>}</ResourcePage>;
  return <>
    {selected && <div className="ns-form-actions"><Link className="ns-button" href={route.href()}>{t("Back to roles", "Terug naar rollen", "Zurück zu den Rollen")}</Link>{!route.editing && can("roles.update") && <Link className="ns-button ns-primary" href={route.href(selected,true)}>{t("Edit role", "Rol bewerken", "Rolle bearbeiten")}</Link>}{route.editing && <Link className="ns-button" href={route.href(selected)}>{t("Cancel", "Annuleren", "Abbrechen")}</Link>}</div>}
    {!selected && <div className="ag-stack">
      <div className="ag-row"><div><p className="ag-sub" style={{ marginTop: 0 }}>{t("Each role bundles permissions. Open a role to see who it is for and what it may do.", "Elke rol bundelt rechten. Open een rol om te zien voor wie die is en wat die mag.", "Jede Rolle bündelt Berechtigungen. Öffnen Sie eine Rolle, um zu sehen, für wen sie gilt und was sie darf.", "Chaque rôle regroupe des droits. Ouvrez un rôle pour voir à qui il s’adresse et ce qu’il permet.")}</p></div><span className="ag-spacer" />
        {can("roles.create") && <Link className="ag-btn ag-btn-primary" href={route.href("new")}>{t("Create a custom role", "Eigen rol aanmaken", "Eigene Rolle erstellen", "Créer un rôle")}</Link>}</div>
      <RoleDirectory selected={selected} select={select} />
    </div>}
    {selected && <section>
      <ApiState error={state.error} retry={state.reload}>{!role && !state.error && <Skeleton rows={3} height={22} />}{role && <div className="ag-stack">
        {(() => { const Icon = roleIcons[role.role_group ?? ""] ?? (role.key === "super_admin" ? KeyRound : ShieldCheck); const tone = roleTones[role.role_group ?? ""] ?? (role.key === "super_admin" ? "rose" : "amber");
          return <div className="ag-hero"><span className={`ag-hero-icon ui-chip-${tone}`} aria-hidden="true"><Icon size={24} /></span>
            <div className="ag-hero-main"><h2 className="ag-title">{role.name}</h2>
              <div className="ag-hero-meta"><StatusBadge tone={statusTone(role.status)}>{statusLabel(locale, role.status)}</StatusBadge><StatusBadge tone={role.is_system_template ? "neutral" : "brass"} dot={false}>{role.is_system_template ? t("System template", "Systeemsjabloon", "Systemvorlage", "Modèle système") : t("Custom role", "Eigen rol", "Eigene Rolle", "Rôle personnalisé")}</StatusBadge><span className="ag-code">{role.key}</span><span className="ag-muted">{t("Version", "Versie", "Version", "Version")} {role.version}</span></div></div>
            <button type="button" className="ag-btn ag-btn-primary" onClick={openMatrix}><KeyRound size={16} aria-hidden="true" />{t("Open permission matrix", "Rechtenmatrix openen", "Berechtigungsmatrix öffnen", "Ouvrir la matrice des droits")}</button></div>; })()}
        <dl className="ag-meta-grid ui-card" style={{ padding: 20 }}>
          <Meta label={t("Portal group", "Portaalgroep", "Portalgruppe", "Groupe de portail")}>{role.role_group ? humanize(named(groupNames, role.role_group, locale)) : t("None", "Geen", "Keine", "Aucun")}</Meta>
          <Meta label={t("Verified invitation", "Geverifieerde uitnodiging", "Bestätigte Einladung", "Invitation vérifiée")}>{(role.effective_restrictions?.requires_invitation ?? role.requires_invitation) ? t("Required", "Verplicht", "Erforderlich", "Obligatoire") : t("Not required", "Niet verplicht", "Nicht erforderlich", "Non requise")}</Meta>
          <Meta label={t("Allowed contexts", "Toegestane contexten", "Zulässige Kontexte", "Contextes autorisés")}>{role.effective_restrictions?.allowed_scope_types?.map(scope => named(scopeNames, scope, locale)).join(", ") ?? t("All", "Alle", "Alle", "Tous")}</Meta>
        </dl>
        {!role.is_system_template && <p className="ag-note"><Info size={16} aria-hidden="true" />{t("Restriction settings are set when creating or cloning a role. This API supports display-name edits on existing roles.", "Beperkingen worden ingesteld bij het aanmaken of klonen van een rol. Bij bestaande rollen kun je alleen de weergavenaam wijzigen.", "Einschränkungen werden beim Erstellen oder Klonen einer Rolle festgelegt. Bei bestehenden Rollen kann nur der Anzeigename geändert werden.", "Les restrictions sont définies à la création ou à la duplication d’un rôle. Pour un rôle existant, seul le nom affiché peut être modifié.")}</p>}
        {role.key === "super_admin" && <p className="ag-note ag-note-warn"><ShieldCheck size={16} aria-hidden="true" />{t("The Super Admin template is protected.", "Het Super Admin-sjabloon is beveiligd.", "Die Super-Admin-Vorlage ist geschützt.", "Le modèle Super Admin est protégé.")}</p>}
        {route.editing && role.key !== "super_admin" && can("roles.update") && <details open><summary>{t("Edit display name", "Weergavenaam bewerken", "Anzeigenamen bearbeiten")}</summary>
          <Action key={role.id} label={t("Save role", "Rol opslaan", "Rolle speichern")} perform={async (form, send) =>
            (await send<IdentityChange>("/roles/" + id(role.id), "PATCH", { name: field(form, "name"), reason: field(form, "reason") }, role.version)).data}>
            <label>{t("Display name", "Weergavenaam", "Anzeigename")}<input key={role.version} name="name" defaultValue={role.name} maxLength={255} required /></label>
          </Action>
        </details>}
        {route.editing && role.key !== "super_admin" && can("roles.create") && <details><summary>{t("Clone role", "Rol klonen", "Rolle klonen")}</summary><RoleForm key={role.id} source={role} select={select} /></details>}
        {route.editing && role.key !== "super_admin" && can(role.status === "active" ? "roles.deactivate" : "roles.update") && <details>
          <summary>{role.status === "active" ? t("Archive role", "Rol archiveren", "Rolle archivieren") : t("Restore role", "Rol herstellen", "Rolle wiederherstellen")}</summary>
          {role.status === "active" && <p>{t("Archiving removes this role from effective access.", "Archiveren haalt deze rol uit de geldende toegang.", "Durch das Archivieren wird diese Rolle aus dem wirksamen Zugriff entfernt.")}</p>}
          <Action key={role.id} confirm={role.status === "active" ? t("Archive this role and remove its effective access?", "Deze rol archiveren en de geldende toegang intrekken?", "Diese Rolle archivieren und ihren wirksamen Zugriff entfernen?") : undefined} label={role.status === "active" ? t("Archive role", "Rol archiveren", "Rolle archivieren") : t("Restore role", "Rol herstellen", "Rolle wiederherstellen")} perform={async (form, send) =>
            (await send<IdentityChange>("/roles/" + id(role.id) + (role.status === "active" ? "/deactivate" : "/restore"),
              "POST", { reason: field(form, "reason") }, role.version)).data} />
        </details>}
      </div>}</ApiState>
    </section>}
  </>;
}

function GrantDiff({ before, after }: { before: Grant[]; after: Grant[] }) {
  const scopes = (grants: Grant[], key: string) => (grants.find((grant) => grant.key === key)?.scopes ?? []).toSorted().join(", ");
  const rows = [...new Set([...before, ...after].map(({ key }) => key))].sort().map((key) =>
    ({ key, before: scopes(before, key), after: scopes(after, key) })).filter((row) => row.before !== row.after);
  const t = useCopy();
  if (!rows.length) return null;
  return <div className="workspace-table" tabIndex={0} role="region" aria-label={t("Permission changes", "Wijzigingen in rechten", "Änderungen an Berechtigungen")}><table className="admin-table">
    <thead><tr><th>{t("Permission", "Recht", "Berechtigung")}</th><th>{t("Before", "Voor", "Vorher")}</th><th>{t("After", "Na", "Nachher")}</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.key}><td>{row.key}</td><td>{row.before || "–"}</td><td>{row.after || "–"}</td></tr>)}</tbody>
  </table></div>;
}

function Matrix() {
  const {account}=useSession();
  const route=useResourcePage("roles-permissions/matrix");
  const selected=route.id??"",select=(value:string)=>route.open(value);
  const role = useApi<IdentityRole>(selected ? "/roles/" + id(selected) : null);
  const registry = useApi<{ modules: Record<string, Permission[]> }>(selected ? "/permissions" : null);
  const t = useCopy();
  return <>
    {selected?<ResourcePage title={t("Permission matrix", "Rechtenmatrix", "Berechtigungsmatrix")} back={route.href()} edit={!route.editing&&account.capabilities.includes("roles.update")&&role.result?.data.key!=="super_admin"?route.href(selected,true):undefined}><ApiState error={role.error??registry.error} retry={()=>{role.reload();registry.reload();}}>{role.result&&registry.result&&<MatrixEditor key={role.result.data.id} role={role.result.data} modules={registry.result.data.modules} readOnly={!route.editing}/>}</ApiState></ResourcePage>:<section className="ag-stack"><p className="ag-note"><KeyRound size={16} aria-hidden="true" />{t("Choose a role to see and edit its permissions per module.", "Kies een rol om de rechten per onderdeel te bekijken en te wijzigen.", "Wählen Sie eine Rolle, um ihre Berechtigungen je Modul zu sehen und zu ändern.", "Choisissez un rôle pour voir et modifier ses droits par module.")}</p><RoleDirectory selected={selected} select={select} /></section>}
    <Approvals />
  </>;
}

function MatrixEditor({ role, modules, readOnly=false }: { role: IdentityRole; modules: Record<string, Permission[]>; readOnly?: boolean }) {
  const { account, revision, refresh } = useSession();
  const locale = useLocale(); const t = useCopy();
  const [draft, setDraft] = useState<{ version: number; grants: Grant[] }>();
  const [impact, setImpact] = useState<{ signature: string; data?: MatrixPreview; error?: unknown }>();
  const [attempt, setAttempt] = useState(0);
  const baseline = role.grants ?? [];
  const entries = Object.values(modules).flat();
  const current = draft?.version === role.version ? draft.grants : baseline;
  const assignable = current.filter(({ key }) => entries.some((item) => item.key === key && item.is_assignable));
  const editable = !readOnly && role.key !== "super_admin" && account.capabilities.includes("roles.update");
  const comparable = (grants: Grant[]) => JSON.stringify(grants.map(({ key, scopes }) => [key, ...scopes.toSorted()]).sort());
  const dirty = editable && comparable(current) !== comparable(baseline);
  useUnsavedChanges(dirty);
  const signature = JSON.stringify([role.id, role.version, revision, assignable]);
  const preview = impact?.signature === signature ? impact : undefined;
  const reviewed = dirty && preview?.data?.version === role.version && preview.data.blockers.length === 0;
  useEffect(() => {
    if (!dirty) return;
    const controller = new AbortController();
    const [, version, , grants] = JSON.parse(signature) as [string, number, number, Grant[]];
    const timer = window.setTimeout(() => {
      api<MatrixPreview>("/roles/" + id(role.id) + "/permissions/preview", {
        method: "POST", body: { grants }, version, idempotencyKey: crypto.randomUUID(), signal: controller.signal,
      }).then(({ data }) => {
        if (!controller.signal.aborted) setImpact({ signature, data });
      }).catch(error => {
        if (!controller.signal.aborted) setImpact({ signature, error });
      });
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [dirty, signature, role.id, attempt]);
  const critical = [...baseline, ...assignable].some(({ key }) => entries.some((entry) => entry.key === key && entry.risk === "critical"));
  function toggle(key: string, scope: string, checked: boolean) {
    const scopes = current.find((grant) => grant.key === key)?.scopes ?? [];
    const next = checked ? [...scopes, scope] : scopes.filter((value) => value !== scope);
    setDraft({ version: role.version, grants: [...current.filter((grant) => grant.key !== key), ...(next.length ? [{ key, scopes: next }] : [])] });
  }

  return <>
    <div className="ag-row" style={{ marginBottom: 6 }}><h3 className="ag-title" style={{ fontSize: 17 }}>{role.name}</h3><span className="ag-muted">{t("Version", "Versie", "Version", "Version")} {role.version}</span>{!editable && <StatusBadge dot={false}>{t("Read only", "Alleen-lezen", "Schreibgeschützt", "Lecture seule")}</StatusBadge>}</div>
    <p className="ag-sub" style={{ marginBottom: 14 }}>{editable ? t("Select the record scopes this role can access for each action.", "Kies per actie tot welke records deze rol toegang heeft.", "Wählen Sie pro Aktion, auf welche Datensätze diese Rolle zugreifen darf.") : t("This matrix is read only.", "Deze matrix is alleen-lezen.", "Diese Matrix ist schreibgeschützt.")}</p>
    {draft && draft.version !== role.version && <p role="status">{t("The role changed. The latest matrix is shown; review it before editing again.", "De rol is gewijzigd. De nieuwste matrix wordt getoond; controleer deze voordat je opnieuw bewerkt.", "Die Rolle wurde geändert. Die neueste Matrix wird angezeigt; prüfen Sie sie, bevor Sie erneut bearbeiten.")}</p>}
    <div className="ag-matrix" role="region" aria-label={t("Permission matrix", "Rechtenmatrix", "Berechtigungsmatrix", "Matrice des droits")}>
      {Object.entries(modules).map(([module, entries], index) => {
        const granted = entries.filter((entry) => current.some(({ key }) => key === entry.key)).length;
        return <details key={module} open={index < 3}>
          <summary>{moduleLabel(module)}<span className="ag-count">{granted} / {entries.length} {t("granted", "toegekend", "erteilt", "accordés")}</span></summary>
          {entries.map((entry) => <div className="ag-perm" key={entry.key}>
            <div className="ag-perm-name"><strong title={entry.key}>{actionLabel(entry, locale)}</strong>{!entry.is_assignable && <span className="ag-muted">{t("Compatibility permission", "Compatibiliteitsrecht", "Kompatibilitätsberechtigung", "Droit de compatibilité")}</span>}</div>
            <div><StatusBadge tone={riskTone(entry.risk)} dot={false}>{t("Risk", "Risico", "Risiko", "Risque")}: {riskNames[entry.risk] ? translate(locale, riskNames[entry.risk]) : valueLabel(locale, entry.risk)}</StatusBadge></div>
            <div className="ag-perm-scopes">{[...new Set([...entry.allowed_scopes, ...(current.find(({ key }) => key === entry.key)?.scopes ?? [])])].map((scope) =>
              <label className="ag-toggle" key={scope} title={entry.key + " · " + scope}><input type="checkbox" aria-label={actionLabel(entry, locale) + " (" + moduleLabel(module) + "): " + named(scopeNames, scope, locale)}
                disabled={!editable || !entry.is_assignable || !entry.allowed_scopes.includes(scope)}
                checked={Boolean(current.find(({ key }) => key === entry.key)?.scopes.includes(scope))}
                onChange={(event) => toggle(entry.key, scope, event.target.checked)} />{named(scopeNames, scope, locale)}</label>)}</div>
          </div>)}
        </details>;
      })}
    </div>
    {editable && <Action label={t("Save permission matrix", "Rechtenmatrix opslaan", "Berechtigungsmatrix speichern")} disabled={!reviewed} perform={async (form, send) => {
      if (!dirty) throw new ApiError(422, "NO_CHANGE", t("Change at least one scope before saving.", "Wijzig minimaal één bereik voordat je opslaat.", "Ändern Sie vor dem Speichern mindestens einen Geltungsbereich."));
      if (!reviewed) throw new ApiError(422, "PREVIEW_REQUIRED", t("Review the current change impact before saving.", "Controleer de impact van de wijziging voordat je opslaat.", "Prüfen Sie vor dem Speichern die Auswirkungen der Änderung."));
      return (await send<IdentityChange>("/roles/" + id(role.id) + "/permissions", "PUT",
        { grants: assignable, reason: field(form, "reason") }, role.version)).data;
    }}>
      {dirty && <GrantDiff before={baseline} after={assignable} />}
      {dirty && <ApiState error={preview?.error} retry={() => { setImpact(undefined); setAttempt(value => value + 1); }}>
        {preview?.data && <div role="status">
          <p>{t("Affected users", "Betrokken gebruikers", "Betroffene Benutzer")}: {preview.data.impact.users}.</p>
          <p>{t("Assignments by context", "Toewijzingen per context", "Zuweisungen nach Kontext")}: {Object.entries(preview.data.impact.assignments_by_scope).map(([scope, count]) => `${named(scopeNames, scope, locale)}: ${count}`).join(", ") || t("None", "Geen", "Keine")}.</p>
          {preview.data.version !== role.version && <p>{t("The role changed.", "De rol is gewijzigd.", "Die Rolle wurde geändert.")} <button type="button" onClick={refresh}>{t("Reload latest matrix", "Nieuwste matrix laden", "Neueste Matrix laden")}</button></p>}
          {preview.data.blockers.length > 0 && <p>{t("Cannot apply", "Kan niet worden toegepast", "Kann nicht angewendet werden")}: {preview.data.blockers.map(code => code.toLowerCase().replaceAll("_", " ")).join("; ")}.</p>}
          {preview.data.requires_approval && <p>{t("Independent approval and fresh MFA are required.", "Onafhankelijke goedkeuring en een nieuwe MFA-bevestiging zijn vereist.", "Eine unabhängige Freigabe und eine erneute MFA-Bestätigung sind erforderlich.")}</p>}
        </div>}
      </ApiState>}
      {dirty && current.length !== assignable.length && <p>{t("Saving replaces the full matrix. Existing nonassignable permissions shown in the diff will be removed.", "Opslaan vervangt de volledige matrix. Bestaande niet-toewijsbare rechten in het overzicht worden verwijderd.", "Beim Speichern wird die gesamte Matrix ersetzt. Bestehende nicht zuweisbare Berechtigungen in der Übersicht werden entfernt.")}</p>}
      {dirty && critical && <p>{t("A second administrator must approve this change with fresh MFA.", "Een tweede beheerder moet deze wijziging goedkeuren met een nieuwe MFA-bevestiging.", "Ein zweiter Administrator muss diese Änderung mit erneuter MFA-Bestätigung freigeben.")}</p>}
    </Action>}
  </>;
}

function UserDirectory({ selected, select }: { selected?: DirectoryUser; select: (value: DirectoryUser) => void }) {
  const locale = useLocale(); const t = useCopy();
  return <SearchPages<DirectoryUser> path="/users" label={t("Search by name or email", "Zoeken op naam of e-mail", "Nach Name oder E-Mail suchen", "Rechercher par nom ou e-mail")}>{(rows) =>
    <div className="ag-list" style={{ ["--ag-cols" as string]: "minmax(0,2fr) 120px 24px" }}>
      {rows.map((row) => <button key={row.id} type="button" className="ag-list-row" aria-pressed={selected?.id === row.id} onClick={() => select(row)}>
        <span className="ag-person"><Avatar name={row.name} /><span style={{ minWidth: 0 }}><strong>{row.name}</strong><span className="ag-muted">{row.email}</span></span></span>
        <span><StatusBadge tone={statusTone(row.status)}>{statusLabel(locale, row.status)}</StatusBadge></span>
        <ChevronRight size={16} className="ag-chevron" aria-hidden="true" />
      </button>)}
    </div>}
  </SearchPages>;
}

/** Users page in the Administration Center: searchable directory with a dedicated detail screen. */
export function UsersDirectory() {
  const route = useResourcePage("users");
  const locale = useLocale(); const t = useCopy();
  const { account } = useSession();
  if (route.id) return <UserDetail id={route.id} back={route.href()} />;
  return <div className="ag-stack">
    <div className="ag-row"><div><p className="ag-sub" style={{ marginTop: 0 }}>{t("Everyone with an account. Open a person to see their roles and access.", "Iedereen met een account. Open een persoon om rollen en toegang te zien.", "Alle Personen mit Konto. Öffnen Sie eine Person, um Rollen und Zugriff zu sehen.", "Toutes les personnes ayant un compte. Ouvrez une personne pour voir ses rôles et accès.")}</p></div><span className="ag-spacer" />
      {account.capabilities.includes("users.invite") && <Link className="ag-btn ag-btn-primary" href={`/${locale}/dashboard/admin/roles-permissions/assignments/new`}>{t("Invite user", "Gebruiker uitnodigen", "Benutzer einladen", "Inviter un utilisateur")}</Link>}</div>
    <UserList open={(user) => route.open(String(user.id))} />
  </div>;
}

function UserList({ open }: { open: (user: DirectoryUser) => void }) {
  const locale = useLocale(); const t = useCopy();
  return <SearchPages<DirectoryUser> path="/users" label={t("Search by name or email", "Zoeken op naam of e-mail", "Nach Name oder E-Mail suchen", "Rechercher par nom ou e-mail")}>{(rows) =>
    <div className="ag-list" style={{ ["--ag-cols" as string]: "minmax(0,2fr) minmax(0,1.6fr) 130px 24px" }}>
      <div className="ag-list-head" aria-hidden="true"><span>{t("Name", "Naam", "Name", "Nom")}</span><span>{t("Email", "E-mail", "E-Mail", "E-mail")}</span><span>{t("Status", "Status", "Status", "Statut")}</span><span /></div>
      {rows.map((row) => <button key={row.id} type="button" className="ag-list-row" onClick={() => open(row)}>
        <span className="ag-person"><Avatar name={row.name} /><span style={{ minWidth: 0 }}><strong>{row.name}</strong><span className="ag-muted">#{row.id}</span></span></span>
        <span className="ag-cell">{row.email}</span>
        <span><StatusBadge tone={statusTone(row.status)}>{statusLabel(locale, row.status)}</StatusBadge></span>
        <ChevronRight size={16} className="ag-chevron" aria-hidden="true" />
      </button>)}
    </div>}
  </SearchPages>;
}

function UserDetail({ id: userId, back }: { id: string; back: string }) {
  const locale = useLocale(); const t = useCopy();
  const { account } = useSession();
  const state = useApi<DirectoryUser & { assignments: (Assignment & { role_id?: string })[] }>("/users/" + id(userId));
  const user = state.result?.data;
  const date = new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", year: "numeric" });
  const active = user?.assignments.filter((assignment) => !assignment.revoked_at && !(assignment.expires_at && Date.parse(assignment.expires_at) <= Date.now())) ?? [];
  const past = user?.assignments.filter((assignment) => !active.includes(assignment)) ?? [];
  return <div className="ag-stack">
    <div className="ag-row"><Link className="ag-btn" href={back}>← {t("All users", "Alle gebruikers", "Alle Benutzer", "Tous les utilisateurs")}</Link></div>
    <ApiState error={state.error} retry={state.reload}>
      {!user && !state.error && <Skeleton rows={3} height={24} />}
      {user && <>
        <div className="ag-hero"><Avatar name={user.name} size={56} />
          <div className="ag-hero-main"><h2 className="ag-title">{user.name}</h2><div className="ag-hero-meta"><span className="ag-cell">{user.email}</span><StatusBadge tone={statusTone(user.status)}>{statusLabel(locale, user.status)}</StatusBadge><span className="ag-code">#{user.id}</span></div></div>
          {(account.capabilities.includes("roles.assign") || account.capabilities.includes("users.invite")) && <Link className="ag-btn ag-btn-primary" href={`/${locale}/dashboard/admin/roles-permissions/assignments/${encodeURIComponent(user.id)}/edit`}><UserCog size={16} aria-hidden="true" />{t("Manage access", "Toegang beheren", "Zugriff verwalten", "Gérer l’accès")}</Link>}
        </div>
        <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><ShieldCheck size={17} /></span><div className="ui-card-titles"><h2>{t("Roles and access", "Rollen en toegang", "Rollen und Zugriff", "Rôles et accès")}</h2><p>{t("Active role assignments and where they apply.", "Actieve roltoewijzingen en waar ze gelden.", "Aktive Rollenzuweisungen und wo sie gelten.", "Attributions de rôles actives et leur portée.")}</p></div></header>
          <div className="ui-card-body">{active.length ? active.map((assignment) => <div className="ag-assign" key={assignment.id}>
            <span className={`ag-tile-icon ui-chip-${roleTones[assignment.role_key] ?? "amber"}`} aria-hidden="true">{(() => { const Icon = roleIcons[assignment.role_key] ?? ShieldCheck; return <Icon size={18} />; })()}</span>
            <span style={{ minWidth: 0, flex: 1 }}><strong>{humanize(assignment.role_key)}</strong><br /><span className="ag-muted">{humanize(named(scopeNames, assignment.scope_type, locale))}{assignment.scope_id ? " · " + assignment.scope_id : ""}</span></span>
            {assignment.expires_at && <StatusBadge tone="warning" dot={false}>{t("Expires", "Verloopt", "Läuft ab", "Expire le")} {date.format(new Date(assignment.expires_at))}</StatusBadge>}
            <StatusBadge tone="success">{t("Active", "Actief", "Aktiv", "Actif")}</StatusBadge>
          </div>) : <EmptyState icon={<ShieldCheck size={22} />} title={t("No active roles", "Geen actieve rollen", "Keine aktiven Rollen", "Aucun rôle actif")}>{t("This person cannot use any workspace module yet.", "Deze persoon kan nog geen onderdelen van de werkruimte gebruiken.", "Diese Person kann noch keine Bereiche des Arbeitsbereichs nutzen.", "Cette personne ne peut encore utiliser aucun module.")}</EmptyState>}
            {past.length > 0 && <details style={{ marginTop: 14 }}><summary className="ag-muted" style={{ cursor: "pointer" }}>{t("Revoked or expired", "Ingetrokken of verlopen", "Widerrufen oder abgelaufen", "Révoqués ou expirés")} ({past.length})</summary>
              {past.map((assignment) => <div className="ag-assign" key={assignment.id} style={{ marginTop: 10, opacity: .75 }}><span style={{ flex: 1 }}><strong>{humanize(assignment.role_key)}</strong> · <span className="ag-muted">{humanize(named(scopeNames, assignment.scope_type, locale))}</span></span><StatusBadge tone="danger">{assignment.revoked_at ? t("Revoked", "Ingetrokken", "Widerrufen", "Révoqué") : t("Expired", "Verlopen", "Abgelaufen", "Expiré")}</StatusBadge></div>)}
            </details>}
          </div></section>
      </>}
    </ApiState>
  </div>;
}

function ScopeFields({ types = ["platform", "organization", "location", "case"] }: { types?: ScopeType[] }) {
  const [type, setType] = useState<ScopeType>(types[0]);
  const organizations = useApi<ScopeRecord[]>(type === "organization" ? "/organizations" : null);
  const locations = useApi<ScopeRecord[]>(type === "location" ? "/locations" : null);
  const options = type === "organization" ? organizations : locations;
  const locale = useLocale(); const t = useCopy();
  return <>
    <label>{t("Context", "Context", "Kontext")}<Select name="scope_type" value={type} onChange={(event) => setType(event.target.value as ScopeType)}>
      {types.map((value) => <option key={value} value={value}>{named(scopeNames, value, locale)}</option>)}
    </Select></label>
    {type === "case" && <label>{t("Case ID", "Dossier-ID", "Vorgangs-ID")}<input name="scope_id" key={type} required minLength={26} maxLength={26} /></label>}
    {(type === "organization" || type === "location") && <>
      <label>{type === "organization" ? t("Organization", "Organisatie", "Organisation") : t("Location", "Locatie", "Standort")}<Select key={type} name="scope_id" required defaultValue="">
        <option value="">{t("Select a context", "Kies een context", "Kontext wählen")}</option>
        {options.result?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Select></label>
      <ApiState error={options.error} retry={options.reload}>
        {options.result && <span>{options.result.data.length === 0 ? t("No contexts are available.", "Er zijn geen contexten beschikbaar.", "Es sind keine Kontexte verfügbar.") : ""}</span>}
      </ApiState>
    </>}
  </>;
}

function Assignments() {
  const { account } = useSession();
  const route=useResourcePage("roles-permissions/assignments"),query=useSearchParams();
  const userId=route.creating?query.get("user_id"):route.id;
  const userState = useApi<DirectoryUser & {assignments:Assignment[]}>(userId?"/users/"+id(userId):null);
  const user=userState.result?.data;
  const setUser=(value:DirectoryUser)=>route.open(route.creating?"new":String(value.id),false,route.creating?{user_id:String(value.id)}:undefined);
  const role=query.get("role_id")??"";
  const setRole=(value:string)=>route.open("new",false,{role_id:value,...(user?{user_id:String(user.id)}:{})});
  const roleState = useApi<IdentityRole>(role ? "/roles/" + id(role) : null);
  const currentRole = roleState.result?.data;
  const canGrant = ["roles.assign", "users.assign_roles"].every((key) => account.capabilities.includes(key));
  const canInvite = account.capabilities.includes("users.invite");
  const restrictions = currentRole?.effective_restrictions;
  const inviteOnly = restrictions?.requires_invitation ?? currentRole?.requires_invitation ?? false;
  const types: ScopeType[] | undefined = currentRole?.key === "super_admin" ? ["platform"]
    : restrictions?.allowed_scope_types ?? currentRole?.allowed_scope_types ?? undefined;
  const hasContexts = types === undefined || types.length > 0;
  const locale = useLocale(); const t = useCopy();

  return <>
    <div className="ns-form-actions"><Link className="ns-button" href={route.href()}>{t("Back to assignments", "Terug naar toewijzingen", "Zurück zu den Zuweisungen")}</Link>{!route.creating&&canInvite&&<Link className="ns-button ns-primary" href={route.href("new",false,user?{user_id:String(user.id)}:undefined)}>{t("New assignment or invitation", "Nieuwe toewijzing of uitnodiging", "Neue Zuweisung oder Einladung")}</Link>}{user&&!route.creating&&!route.editing&&canGrant&&<Link className="ns-button" href={route.href(String(user.id),true)}>{t("Manage assignments", "Toewijzingen beheren", "Zuweisungen verwalten")}</Link>}</div>
    {!userId&&<section className="ag-stack"><p className="ag-sub" style={{ marginTop: 0 }}>{t("Choose a person to see and change their role assignments.", "Kies een persoon om roltoewijzingen te bekijken en te wijzigen.", "Wählen Sie eine Person, um ihre Rollenzuweisungen zu sehen und zu ändern.", "Choisissez une personne pour voir et modifier ses attributions de rôles.")}</p><UserDirectory selected={user} select={setUser} /></section>}
    {userId&&!user&&<ApiState error={userState.error} retry={userState.reload}>{userState.result&&<p role="alert">{t("User not found.", "Gebruiker niet gevonden.", "Benutzer nicht gefunden.")}</p>}</ApiState>}
    {user && <section className="ag-stack" style={{ marginTop: 16 }}><div className="ag-hero"><Avatar name={user.name} size={48} /><div className="ag-hero-main"><h3 className="ag-title" style={{ fontSize: 18 }}>{user.name}</h3><div className="ag-hero-meta"><span className="ag-cell">{user.email}</span><StatusBadge tone={statusTone(user.status)}>{statusLabel(locale, user.status)}</StatusBadge></div></div></div>
      <ApiState error={userState.error} retry={userState.reload}>
        {userState.result && (userState.result.data.assignments.length ? <div>{userState.result.data.assignments.map((assignment) => {
          const expired = !!assignment.expires_at && Date.parse(assignment.expires_at) <= Date.now();
          const Icon = roleIcons[assignment.role_key] ?? ShieldCheck;
          return <div className="ag-assign" key={assignment.id} style={{ marginTop: 10, opacity: assignment.revoked_at || expired ? .7 : 1 }}>
            <span className={`ag-tile-icon ui-chip-${roleTones[assignment.role_key] ?? "amber"}`} aria-hidden="true"><Icon size={18} /></span>
            <span style={{ flex: 1, minWidth: 0 }}><strong>{humanize(assignment.role_key)}</strong><br /><span className="ag-muted">{humanize(named(scopeNames, assignment.scope_type, locale))}{assignment.scope_id && " · " + assignment.scope_id}{assignment.expires_at && <> · {t("Expires", "Verloopt", "Läuft ab", "Expire le")} {new Date(assignment.expires_at).toLocaleString(intlLocale[locale])}</>}</span></span>
            <StatusBadge tone={assignment.revoked_at || expired ? "danger" : "success"}>{assignment.revoked_at ? t("Revoked", "Ingetrokken", "Widerrufen", "Révoqué") : expired ? t("Expired", "Verlopen", "Abgelaufen", "Expiré") : t("Active", "Actief", "Aktiv", "Actif")}</StatusBadge>
            {route.editing && canGrant && !assignment.revoked_at && <details><summary>{t("Revoke assignment", "Toewijzing intrekken", "Zuweisung widerrufen")}</summary>
              <Action label={t("Revoke", "Intrekken", "Widerrufen")} confirm={t("Revoke this assignment?", "Deze toewijzing intrekken?", "Diese Zuweisung widerrufen?")} perform={async (form, send) => (await send<IdentityChange>("/role-assignments/" + id(assignment.id) + "/revoke", "POST",
                { reason: field(form, "reason") })).data} />
            </details>}
          </div>;
        })}</div> : <EmptyState icon={<ShieldCheck size={22} />} title={t("No role assignments.", "Geen roltoewijzingen.", "Keine Rollenzuweisungen.", "Aucune attribution de rôle.")} />)}
      </ApiState>
    </section>}
    {route.creating && (canGrant || canInvite) && <section className="workspace-panel"><h3>{t("Choose a role to grant or invite", "Kies een rol om toe te kennen of voor uit te nodigen", "Rolle zum Zuweisen oder Einladen wählen")}</h3>
      <RoleDirectory selected={role} select={setRole} activeOnly />
      {role && <ApiState error={roleState.error} retry={roleState.reload}>{currentRole && <div key={currentRole.id}>
        <h3>{currentRole.name}</h3>
        {inviteOnly && <p>{t("This role requires a verified invitation.", "Voor deze rol is een geverifieerde uitnodiging nodig.", "Für diese Rolle ist eine bestätigte Einladung erforderlich.")}</p>}
        {!hasContexts && <p role="alert">{t("This role has no allowed assignment contexts. Review its restrictions before granting or inviting.", "Deze rol heeft geen toegestane toewijzingscontexten. Controleer de beperkingen voordat je toekent of uitnodigt.", "Diese Rolle hat keine zulässigen Zuweisungskontexte. Prüfen Sie die Einschränkungen, bevor Sie zuweisen oder einladen.")}</p>}
        {currentRole.key === "super_admin" && <p>{t("Super Admin access requires an independent approval and fresh MFA.", "Super Admin-toegang vereist onafhankelijke goedkeuring en een nieuwe MFA-bevestiging.", "Super-Admin-Zugriff erfordert eine unabhängige Freigabe und eine erneute MFA-Bestätigung.")}</p>}
        {hasContexts && canGrant && user && !inviteOnly && <details key={"grant:"+user.id}><summary>{t(`Grant to ${user.name}`, `Toekennen aan ${user.name}`, `${user.name} zuweisen`)}</summary>
          <Action label={t("Grant role", "Rol toekennen", "Rolle zuweisen")} perform={async (form, send) => {
            const expiry = field(form, "expiry");
            return (await send<IdentityChange>("/users/" + id(user.id) + "/role-assignments", "POST", {
              role_id: role, scope_type: field(form, "scope_type"), scope_id: field(form, "scope_id") || null,
              expires_at: expiry ? new Date(expiry).toISOString() : null, reason: field(form, "reason"),
            })).data;
          }}>
            <ScopeFields types={types} />
            {currentRole.key !== "super_admin" && <label>{t("Expires at (local time)", "Verloopt op (lokale tijd)", "Läuft ab am (Ortszeit)")}<input type="datetime-local" name="expiry" /></label>}
          </Action>
        </details>}
        {hasContexts && canInvite && <details key={"invite:"+(user?.id ?? "new")}><summary>{t("Invite by email", "Uitnodigen per e-mail", "Per E-Mail einladen")}</summary>
          <Action label={t("Create invitation", "Uitnodiging aanmaken", "Einladung erstellen")} done={t("Invitation queued for delivery.", "Uitnodiging staat klaar voor verzending.", "Einladung zur Zustellung eingeplant.")} perform={async (form, send) =>
            (await send<IdentityChange>("/invitations", "POST", { role_id: role, scope_type: field(form, "scope_type"),
              scope_id: field(form, "scope_id") || null, email: field(form, "email"), reason: field(form, "reason") })).data}>
            <label>{t("Email", "E-mail", "E-Mail")}<input type="email" name="email" defaultValue={user?.email} required maxLength={255} /></label><ScopeFields types={types} />
          </Action>
        </details>}
      </div>}</ApiState>}
    </section>}
  </>;
}

function Preview() {
  const [user, setUser] = useState<DirectoryUser>();
  const t = useCopy();
  return <>
    <section className="workspace-panel"><h2>{t("Access preview", "Toegangsvoorbeeld", "Zugriffsvorschau")}</h2><UserDirectory selected={user} select={setUser} /></section>
    {user && <PreviewContext key={user.id} user={user} />}
  </>;
}

function PreviewContext({ user }: { user: DirectoryUser }) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("record");
  const [resource, setResource] = useState("yacht");
  const registry = useApi<{ modules: Record<string, Permission[]> }>("/permissions");
  const module = { yacht: "yachts", case: "cases", contract: "contracts" }[resource];
  const permissions = Object.values(registry.result?.data.modules ?? {}).flat().filter(entry => entry.key.startsWith(module + "."));
  const response = useApi<ResourceAccessPreview>(query ? "/access/preview?" + query : null);
  const preview = response.result?.data;
  const t = useCopy();
  return <section className="workspace-panel"><h3>{user.name}</h3>
    <p>{t("Check a specific action through the record policy, or inspect effective capabilities in a context.", "Controleer een specifieke actie via het recordbeleid, of bekijk de geldende rechten in een context.", "Prüfen Sie eine bestimmte Aktion über die Datensatzrichtlinie oder sehen Sie die wirksamen Berechtigungen in einem Kontext.")}</p>
    <form className="workspace-fields" onSubmit={(event) => {
      event.preventDefault(); const form = new FormData(event.currentTarget);
      const params = new URLSearchParams({ user_id: user.id, context_type: field(form, "scope_type") });
      const context = field(form, "scope_id");
      if (context) params.set("context_id", context);
      if (mode === "record") {
        params.set("permission", field(form, "permission"));
        params.set("resource_type", resource);
        params.set("resource_id", field(form, "resource_id"));
      }
      if (query === params.toString()) response.reload(); else setQuery(params.toString());
    }}>
      <label>{t("Preview mode", "Voorbeeldmodus", "Vorschaumodus")}<Select value={mode} onChange={event => { setMode(event.target.value); setQuery(""); }}>
        <option value="record">{t("Action on a record", "Actie op een record", "Aktion auf einen Datensatz")}</option><option value="context">{t("Context capabilities", "Rechten in context", "Berechtigungen im Kontext")}</option>
      </Select></label>
      <ScopeFields />
      {mode === "record" && <>
        <label>{t("Record type", "Recordtype", "Datensatztyp")}<Select value={resource} onChange={event => { setResource(event.target.value); setQuery(""); }}>
          <option value="yacht">{t("Yacht", "Jacht", "Yacht")}</option><option value="case">{t("Case", "Dossier", "Vorgang")}</option><option value="contract">{t("Contract", "Contract", "Vertrag")}</option>
        </Select></label>
        <ApiState error={registry.error} retry={registry.reload}>{registry.result && <label>{t("Action", "Actie", "Aktion")}<Select name="permission" key={resource} required defaultValue="">
          <option value="">{t("Select an action", "Kies een actie", "Aktion wählen")}</option>{permissions.map(entry => <option key={entry.key} value={entry.key}>{entry.key}</option>)}
        </Select></label>}</ApiState>
        <label>{t("Record ID", "Record-ID", "Datensatz-ID")}<input name="resource_id" required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" minLength={26} maxLength={26} /></label>
      </>}
      <button disabled={mode === "record" && !registry.result}>{t("Check access", "Toegang controleren", "Zugriff prüfen")}</button></form>
    {query && <ApiState error={response.error} retry={response.reload}>{preview && <>
      {preview.decision ? <div role="status">
        <p><strong>{preview.decision.allowed ? t("ALLOW", "TOEGESTAAN", "ERLAUBT") : t("DENY", "GEWEIGERD", "VERWEIGERT")}</strong> · {preview.decision.reason_code.toLowerCase().replaceAll("_", " ")}</p>
        <p>{preview.decision.permission} · {preview.decision.resource_type} · {preview.decision.resource_id}</p>
        {preview.decision.requires_fresh_mfa && <p>{t("This action requires fresh MFA when performed.", "Voor deze actie is een nieuwe MFA-bevestiging nodig.", "Für diese Aktion ist eine erneute MFA-Bestätigung erforderlich.")}</p>}
        {preview.decision.matched_grants.length > 0 && <ul>{preview.decision.matched_grants.map((grant, index) =>
          <li key={index}>{grant.role_key} · {grant.scope_type}{grant.scope_id && " / " + grant.scope_id} · {grant.scope_rules.join(", ")}</li>)}</ul>}
      </div> : <p role="status">{new URLSearchParams(query).has("permission") ? t("No record policy decision was returned. Access has not been confirmed.", "Er is geen besluit van het recordbeleid ontvangen. Toegang is niet bevestigd.", "Es wurde keine Entscheidung der Datensatzrichtlinie zurückgegeben. Der Zugriff ist nicht bestätigt.") :
        t("Context capabilities only: ", "Alleen rechten in context: ", "Nur Berechtigungen im Kontext: ") + preview.reason_codes.map((code) => code.toLowerCase().replaceAll("_", " ")).join("; ")}</p>}
      {preview.permission_version !== undefined && <p>{t("Permission version", "Versie rechten", "Berechtigungsversion")} {preview.permission_version}</p>}
      {preview.capabilities.length > 0 && <ul>{preview.capabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>}
    </>}</ApiState>}
  </section>;
}

function Approvals() {
  const { account } = useSession();
  const allowed = account.capabilities.includes("users.assign_roles");
  const state = useApi<Approval[]>(allowed ? "/permission-change-requests" : null);
  const t = useCopy();
  if (!allowed) return null;
  return <section className="workspace-panel"><h3>{t("Pending approvals", "Openstaande goedkeuringen", "Ausstehende Freigaben")}</h3>
    <ApiState error={state.error} retry={state.reload}>{state.result && (state.result.data.length ? <ul>{state.result.data.map((entry) =>
      <li key={entry.id}><p><strong>{entry.operation}</strong> · {t("Role", "Rol", "Rolle")} {entry.role_id}{entry.target_user_id ? ` · ${t("User", "Gebruiker", "Benutzer")} ` + entry.target_user_id : ""} · {entry.reason}</p>
        <p>{t("Request", "Verzoek", "Anfrage")} <code>{entry.id}</code> · {t("Expires", "Verloopt", "Läuft ab")} {entry.expires_at}</p>
        {String(entry.requester_id) === account.id || String(entry.target_user_id) === account.id
          ? <p>{t("Another administrator must decide this request.", "Een andere beheerder moet over dit verzoek beslissen.", "Ein anderer Administrator muss über diese Anfrage entscheiden.")}</p>
          : <details><summary>{t("Review request", "Verzoek beoordelen", "Anfrage prüfen")}</summary>
            <p>{t("Use the request ID to verify the proposed changes with the requester before approving.", "Controleer de voorgestelde wijzigingen met de aanvrager aan de hand van het verzoek-ID voordat je goedkeurt.", "Prüfen Sie die vorgeschlagenen Änderungen anhand der Anfrage-ID mit dem Antragsteller, bevor Sie freigeben.")}</p>
            <Action label={t("Record decision", "Besluit vastleggen", "Entscheidung erfassen")} perform={async (form, send) => (await send<IdentityChange>(
              "/permission-change-requests/" + id(entry.id) + "/decide", "POST", { approve: field(form, "decision") === "approve", reason: field(form, "reason") })).data}>
              <label>{t("Decision", "Besluit", "Entscheidung")}<Select name="decision" required defaultValue=""><option value="">{t("Choose a decision", "Kies een besluit", "Entscheidung wählen")}</option><option value="approve">{t("Approve", "Goedkeuren", "Freigeben")}</option><option value="reject">{t("Reject", "Afwijzen", "Ablehnen")}</option></Select></label>
            </Action>
          </details>}
      </li>)}</ul> : <p>{t("No pending changes.", "Geen openstaande wijzigingen.", "Keine ausstehenden Änderungen.")}</p>)}</ApiState>
  </section>;
}
