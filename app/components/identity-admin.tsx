"use client";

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
import { translate, type Locale } from "../i18n";
import { statusLabel } from "../i18n-terms";

/** English first, then Dutch and German: `t("Save", "Opslaan", "Speichern")`. */
function useCopy() {
  const locale = useLocale();
  return (en: string, nl: string, de: string) => translate(locale, { nl, en, de });
}
const tabNames: Record<string, { nl: string; de: string }> = { Roles: { nl: "Rollen", de: "Rollen" }, Matrix: { nl: "Matrix", de: "Matrix" }, Assignments: { nl: "Toewijzingen", de: "Zuweisungen" }, "Access Preview": { nl: "Toegangsvoorbeeld", de: "Zugriffsvorschau" } };
const scopeNames: Record<string, { nl: string; de: string }> = { platform: { nl: "platform", de: "Plattform" }, organization: { nl: "organisatie", de: "Organisation" }, location: { nl: "locatie", de: "Standort" }, case: { nl: "dossier", de: "Vorgang" } };
const groupNames: Record<string, { nl: string; de: string }> = { buyer: { nl: "koper", de: "Käufer" }, seller: { nl: "verkoper", de: "Verkäufer" }, harbour: { nl: "haven", de: "Hafen" }, broker: { nl: "makelaar", de: "Makler" } };
/** Status-like API values: unchanged in English, translated for Dutch and German. */
const valueLabel = (locale: Locale, value: string) => locale === "en" ? value : statusLabel(locale, value);
const named = (names: Record<string, { nl: string; de: string }>, value: string, locale: Locale) => locale === "nl" || locale === "de" ? names[value]?.[locale] ?? value : value;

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
    <section className="workspace-panel">
      <nav className="workspace-actions" aria-label={t("Identity management", "Identiteitsbeheer", "Identitätsverwaltung")}>
        {tabs.filter((value) => value !== "Assignments" && value !== "Access Preview" || can("users.view")).map((value) =>
          <button data-leave-form key={value} type="button" aria-pressed={tab === value} onClick={() => {if(value==="Matrix")route.open("matrix");else if(value==="Assignments")route.open("assignments");else{setTab(value);if(route.id)route.open();}}}>{named(tabNames, value, locale)}</button>)}
      </nav>
    </section>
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
  return <>
    <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
      event.preventDefault(); setTerm(field(new FormData(event.currentTarget), "search")); setPage(1);
    }}>
      <label>{label} <input type="search" name="search" maxLength={100} /></label><button>{t("Search", "Zoeken", "Suchen")}</button>
    </form></FilterPanel>
    <ApiState error={state.error} retry={state.reload}>
      {state.result && <>
        {state.result.data.length ? children(state.result.data) : <p>{t("No results.", "Geen resultaten.", "Keine Ergebnisse.")}</p>}
        <div className="workspace-actions">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Previous", "Vorige", "Zurück")}</button>
          <span>{t(`Page ${page} of ${state.result.meta?.last_page ?? page}`, `Pagina ${page} van ${state.result.meta?.last_page ?? page}`, `Seite ${page} von ${state.result.meta?.last_page ?? page}`)}</span>
          <button type="button" disabled={page >= (state.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>{t("Next", "Volgende", "Weiter")}</button>
        </div>
      </>}
    </ApiState>
  </>;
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
  return <SearchPages<IdentityRole> path={activeOnly ? "/roles?status=active" : "/roles"} label={t("Search roles", "Rollen zoeken", "Rollen suchen")}>{(rows) =>
    <div className="workspace-table" tabIndex={0} role="region" aria-label={t("Roles", "Rollen", "Rollen")}>
      <table className="admin-table">
        <thead><tr><th>{t("Role", "Rol", "Rolle")}</th><th>{t("Key", "Sleutel", "Schlüssel")}</th><th>{t("Group", "Groep", "Gruppe")}</th><th>{t("Type", "Type", "Typ")}</th><th>{t("Status", "Status", "Status")}</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td><button type="button" className="admin-row-link" aria-pressed={selected === row.id} onClick={() => select(row.id)}>{row.name}</button></td>
          <td><code>{row.key}</code></td><td>{row.role_group ? named(groupNames, row.role_group, locale).replaceAll("_", " ") : "–"}</td><td>{row.is_system_template ? t("System", "Systeem", "System") : t("Custom", "Eigen", "Benutzerdefiniert")}</td>
          <td><AdminStatus value={row.status} /></td>
        </tr>)}</tbody>
      </table>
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
    <label>{t("Portal group", "Portaalgroep", "Portalgruppe")}<select value={group} onChange={event => setGroup(event.target.value)}>
      <option value="">{t("No portal group", "Geen portaalgroep", "Keine Portalgruppe")}</option>{["buyer", "seller", "harbour", "broker"].map(value => <option key={value} value={value}>{named(groupNames, value, locale)}</option>)}
    </select></label>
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
    {!selected && <section className="workspace-panel"><h2>{t("Roles", "Rollen", "Rollen")}</h2><RoleDirectory selected={selected} select={select} />
      {can("roles.create") && <Link className="ns-button ns-primary" href={route.href("new")}>{t("Create a custom role", "Eigen rol aanmaken", "Eigene Rolle erstellen")}</Link>}
    </section>}
    {selected && <section className="workspace-panel">
      <ApiState error={state.error} retry={state.reload}>{role && <>
        <h2>{role.name}</h2><p><code>{role.key}</code> · {t("Version", "Versie", "Version")} {role.version} · {valueLabel(locale, role.status)}</p>
        <p>{t("Portal group", "Portaalgroep", "Portalgruppe")}: {role.role_group ? named(groupNames, role.role_group, locale) : t("None", "Geen", "Keine")}. {t("Verified invitation", "Geverifieerde uitnodiging", "Bestätigte Einladung")}: {(role.effective_restrictions?.requires_invitation ?? role.requires_invitation) ? t("Required", "Verplicht", "Erforderlich") : t("Not required", "Niet verplicht", "Nicht erforderlich")}.
          {" "}{t("Allowed contexts", "Toegestane contexten", "Zulässige Kontexte")}: {role.effective_restrictions?.allowed_scope_types?.map(scope => named(scopeNames, scope, locale)).join(", ") ?? t("All", "Alle", "Alle")}.</p>
        {!role.is_system_template && <p>{t("Restriction settings are set when creating or cloning a role. This API supports display-name edits on existing roles.", "Beperkingen worden ingesteld bij het aanmaken of klonen van een rol. Bij bestaande rollen kun je alleen de weergavenaam wijzigen.", "Einschränkungen werden beim Erstellen oder Klonen einer Rolle festgelegt. Bei bestehenden Rollen kann nur der Anzeigename geändert werden.")}</p>}
        <button type="button" onClick={openMatrix}>{t("Open permission matrix", "Rechtenmatrix openen", "Berechtigungsmatrix öffnen")}</button>
        {role.key === "super_admin" && <p>{t("The Super Admin template is protected.", "Het Super Admin-sjabloon is beveiligd.", "Die Super-Admin-Vorlage ist geschützt.")}</p>}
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
      </>}</ApiState>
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
    {selected?<ResourcePage title={t("Permission matrix", "Rechtenmatrix", "Berechtigungsmatrix")} back={route.href()} edit={!route.editing&&account.capabilities.includes("roles.update")&&role.result?.data.key!=="super_admin"?route.href(selected,true):undefined}><ApiState error={role.error??registry.error} retry={()=>{role.reload();registry.reload();}}>{role.result&&registry.result&&<MatrixEditor key={role.result.data.id} role={role.result.data} modules={registry.result.data.modules} readOnly={!route.editing}/>}</ApiState></ResourcePage>:<section className="workspace-panel"><h2>{t("Permission matrix", "Rechtenmatrix", "Berechtigungsmatrix")}</h2><RoleDirectory selected={selected} select={select} /></section>}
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
    <h3>{role.name} · {t("Version", "Versie", "Version")} {role.version}</h3>
    <p>{editable ? t("Select the record scopes this role can access for each action.", "Kies per actie tot welke records deze rol toegang heeft.", "Wählen Sie pro Aktion, auf welche Datensätze diese Rolle zugreifen darf.") : t("This matrix is read only.", "Deze matrix is alleen-lezen.", "Diese Matrix ist schreibgeschützt.")}</p>
    {draft && draft.version !== role.version && <p role="status">{t("The role changed. The latest matrix is shown; review it before editing again.", "De rol is gewijzigd. De nieuwste matrix wordt getoond; controleer deze voordat je opnieuw bewerkt.", "Die Rolle wurde geändert. Die neueste Matrix wird angezeigt; prüfen Sie sie, bevor Sie erneut bearbeiten.")}</p>}
    <div className="workspace-table" tabIndex={0} role="region" aria-label={t("Permission matrix", "Rechtenmatrix", "Berechtigungsmatrix")}><table className="admin-table">
      <thead><tr><th>{t("Module", "Module", "Modul")}</th><th>{t("Action", "Actie", "Aktion")}</th><th>{t("Risk", "Risico", "Risiko")}</th><th>{t("Resource scopes", "Bereik", "Geltungsbereich")}</th></tr></thead>
      <tbody>{Object.entries(modules).flatMap(([module, entries]) => entries.map((entry) => <tr key={entry.key}>
        <td>{module}</td><td>{entry.action}</td><td>{valueLabel(locale, entry.risk)}</td>
        <td><div className="workspace-actions">{[...new Set([...entry.allowed_scopes, ...(current.find(({ key }) => key === entry.key)?.scopes ?? [])])].map((scope) =>
          <label className="workspace-checkbox" key={scope}><input type="checkbox" aria-label={entry.key + ": " + scope}
            disabled={!editable || !entry.is_assignable || !entry.allowed_scopes.includes(scope)}
            checked={Boolean(current.find(({ key }) => key === entry.key)?.scopes.includes(scope))}
            onChange={(event) => toggle(entry.key, scope, event.target.checked)} />{scope.replaceAll("_", " ")}</label>)}</div>
          {!entry.is_assignable && <small>{t("Compatibility permission", "Compatibiliteitsrecht", "Kompatibilitätsberechtigung")}</small>}
        </td>
      </tr>))}</tbody>
    </table></div>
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
  return <SearchPages<DirectoryUser> path="/users" label={t("Search by name or email", "Zoeken op naam of e-mail", "Nach Name oder E-Mail suchen")}>{(rows) =>
    <ul>{rows.map((row) => <li key={row.id}>
      <button type="button" className="admin-row-link" aria-pressed={selected?.id === row.id} onClick={() => select(row)}>{row.name} · {row.email}</button> · {valueLabel(locale, row.status)}
    </li>)}</ul>}
  </SearchPages>;
}

function ScopeFields({ types = ["platform", "organization", "location", "case"] }: { types?: ScopeType[] }) {
  const [type, setType] = useState<ScopeType>(types[0]);
  const organizations = useApi<ScopeRecord[]>(type === "organization" ? "/organizations" : null);
  const locations = useApi<ScopeRecord[]>(type === "location" ? "/locations" : null);
  const options = type === "organization" ? organizations : locations;
  const locale = useLocale(); const t = useCopy();
  return <>
    <label>{t("Context", "Context", "Kontext")}<select name="scope_type" value={type} onChange={(event) => setType(event.target.value as ScopeType)}>
      {types.map((value) => <option key={value} value={value}>{named(scopeNames, value, locale)}</option>)}
    </select></label>
    {type === "case" && <label>{t("Case ID", "Dossier-ID", "Vorgangs-ID")}<input name="scope_id" key={type} required minLength={26} maxLength={26} /></label>}
    {(type === "organization" || type === "location") && <>
      <label>{type === "organization" ? t("Organization", "Organisatie", "Organisation") : t("Location", "Locatie", "Standort")}<select key={type} name="scope_id" required defaultValue="">
        <option value="">{t("Select a context", "Kies een context", "Kontext wählen")}</option>
        {options.result?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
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
    {!userId&&<section className="workspace-panel"><h2>{t("Role assignments", "Roltoewijzingen", "Rollenzuweisungen")}</h2><UserDirectory selected={user} select={setUser} /></section>}
    {userId&&!user&&<ApiState error={userState.error} retry={userState.reload}>{userState.result&&<p role="alert">{t("User not found.", "Gebruiker niet gevonden.", "Benutzer nicht gefunden.")}</p>}</ApiState>}
    {user && <section className="workspace-panel"><h3>{user.name} · {user.email}</h3>
      <ApiState error={userState.error} retry={userState.reload}>
        {userState.result && (userState.result.data.assignments.length ? <ul>{userState.result.data.assignments.map((assignment) => {
          const expired = !!assignment.expires_at && Date.parse(assignment.expires_at) <= Date.now();
          return <li key={assignment.id}>
            <strong>{assignment.role_key}</strong> · {named(scopeNames, assignment.scope_type, locale)}{assignment.scope_id && " / " + assignment.scope_id}
            {assignment.revoked_at ? ` · ${t("Revoked", "Ingetrokken", "Widerrufen")}` : expired ? ` · ${t("Expired", "Verlopen", "Abgelaufen")}` : ""}
            {assignment.expires_at && <> · {t("Expires", "Verloopt", "Läuft ab")} {new Date(assignment.expires_at).toLocaleString(locale)}</>}
            {route.editing && canGrant && !assignment.revoked_at && <details><summary>{t("Revoke assignment", "Toewijzing intrekken", "Zuweisung widerrufen")}</summary>
              <Action label={t("Revoke", "Intrekken", "Widerrufen")} confirm={t("Revoke this assignment?", "Deze toewijzing intrekken?", "Diese Zuweisung widerrufen?")} perform={async (form, send) => (await send<IdentityChange>("/role-assignments/" + id(assignment.id) + "/revoke", "POST",
                { reason: field(form, "reason") })).data} />
            </details>}
          </li>;
        })}</ul> : <p>{t("No role assignments.", "Geen roltoewijzingen.", "Keine Rollenzuweisungen.")}</p>)}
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
      <label>{t("Preview mode", "Voorbeeldmodus", "Vorschaumodus")}<select value={mode} onChange={event => { setMode(event.target.value); setQuery(""); }}>
        <option value="record">{t("Action on a record", "Actie op een record", "Aktion auf einen Datensatz")}</option><option value="context">{t("Context capabilities", "Rechten in context", "Berechtigungen im Kontext")}</option>
      </select></label>
      <ScopeFields />
      {mode === "record" && <>
        <label>{t("Record type", "Recordtype", "Datensatztyp")}<select value={resource} onChange={event => { setResource(event.target.value); setQuery(""); }}>
          <option value="yacht">{t("Yacht", "Jacht", "Yacht")}</option><option value="case">{t("Case", "Dossier", "Vorgang")}</option><option value="contract">{t("Contract", "Contract", "Vertrag")}</option>
        </select></label>
        <ApiState error={registry.error} retry={registry.reload}>{registry.result && <label>{t("Action", "Actie", "Aktion")}<select name="permission" key={resource} required defaultValue="">
          <option value="">{t("Select an action", "Kies een actie", "Aktion wählen")}</option>{permissions.map(entry => <option key={entry.key} value={entry.key}>{entry.key}</option>)}
        </select></label>}</ApiState>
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
              <label>{t("Decision", "Besluit", "Entscheidung")}<select name="decision" required defaultValue=""><option value="">{t("Choose a decision", "Kies een besluit", "Entscheidung wählen")}</option><option value="approve">{t("Approve", "Goedkeuren", "Freigeben")}</option><option value="reject">{t("Reject", "Afwijzen", "Ablehnen")}</option></select></label>
            </Action>
          </details>}
      </li>)}</ul> : <p>{t("No pending changes.", "Geen openstaande wijzigingen.", "Keine ausstehenden Änderungen.")}</p>)}</ApiState>
  </section>;
}
