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

const tabs = ["Roles", "Matrix", "Assignments", "Access Preview"] as const;
const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const reason = <label>Reason<input name="reason" required minLength={3} maxLength={500} /></label>;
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
  if (!platformAdmin || !can("roles.view")) return <section className="workspace-panel"><p role="alert">You don’t have access to manage roles and permissions.</p></section>;

  return <AdminModule title="Roles & permissions" description="Manage access to this platform.">
    <section className="workspace-panel">
      <nav className="workspace-actions" aria-label="Identity management">
        {tabs.filter((value) => value !== "Assignments" && value !== "Access Preview" || can("users.view")).map((value) =>
          <button data-leave-form key={value} type="button" aria-pressed={tab === value} onClick={() => {if(value==="Matrix")route.open("matrix");else if(value==="Assignments")route.open("assignments");else{setTab(value);if(route.id)route.open();}}}>{value}</button>)}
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
  return <>
    <FilterPanel><form className="workspace-actions" onSubmit={(event) => {
      event.preventDefault(); setTerm(field(new FormData(event.currentTarget), "search")); setPage(1);
    }}>
      <label>{label} <input type="search" name="search" maxLength={100} /></label><button>Search</button>
    </form></FilterPanel>
    <ApiState error={state.error} retry={state.reload}>
      {state.result && <>
        {state.result.data.length ? children(state.result.data) : <p>No results.</p>}
        <div className="workspace-actions">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {state.result.meta?.last_page ?? page}</span>
          <button type="button" disabled={page >= (state.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </>}
    </ApiState>
  </>;
}

function Action({ label, perform, children, done, disabled = false }: {
  label: string; perform: (values: FormData, send: Send) => Promise<IdentityChange | void>; children?: ReactNode; done?: string; disabled?: boolean;
}) {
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
    if(["Archive role","Revoke"].includes(label) && !window.confirm(label==="Revoke"?"Revoke this assignment?":"Archive this role and remove its effective access?")) return;
    setBusy(true); setFailure(undefined); setNotice(""); setResult(undefined);
    try {
      const change = await perform(new FormData(form), send);
      retry.current = null;
      setDirty(false);
      setResult(change ?? undefined);
      setNotice(change?.status === "pending_approval"
        ? "Submitted for independent administrator approval. Access is unchanged."
        : done ?? "Saved.");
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
        {children}{reason}<button disabled={disabled}>{busy ? "Saving…" : label}</button>
      </fieldset>
    </form>
    {notice && <p role="status">{notice}{result?.impact && ` Affected users: ${result.impact.users}.`}</p>}
    {result?.change_request_id && <p>Request ID: <code>{result.change_request_id}</code></p>}
    {result?.diff && <GrantDiff before={result.diff.before} after={result.diff.after} />}
    {failure instanceof ApiError && failure.code === "MFA_REQUIRED" ? <MfaRedirect /> : failure != null && <p role="alert">{errorMessage(failure)} {details.join(" ")}</p>}
  </>;
}

function RoleDirectory({ selected, select, activeOnly = false }: { selected: string; select: (id: string) => void; activeOnly?: boolean }) {
  return <SearchPages<IdentityRole> path={activeOnly ? "/roles?status=active" : "/roles"} label="Search roles">{(rows) =>
    <div className="workspace-table" tabIndex={0} role="region" aria-label="Roles">
      <table className="admin-table">
        <thead><tr><th>Role</th><th>Key</th><th>Group</th><th>Type</th><th>Status</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td><button type="button" className="admin-row-link" aria-pressed={selected === row.id} onClick={() => select(row.id)}>{row.name}</button></td>
          <td><code>{row.key}</code></td><td>{row.role_group?.replaceAll("_", " ") ?? "–"}</td><td>{row.is_system_template ? "System" : "Custom"}</td>
          <td><AdminStatus value={row.status} /></td>
        </tr>)}</tbody>
      </table>
    </div>}
  </SearchPages>;
}

function RoleForm({ source, select }: { source?: IdentityRole; select: (value: string) => void }) {
  const [group, setGroup] = useState(source?.role_group ?? "");
  const [scopes, setScopes] = useState<ScopeType[]>(source?.allowed_scope_types ?? ["platform", "organization", "location", "case"]);
  return <Action label={source ? "Clone role" : "Create role"} perform={async (form, send) => {
    if (!scopes.length) throw new ApiError(422, "SCOPE_REQUIRED", "Select at least one assignment context.");
    const { data } = await send<IdentityRole>(source ? "/roles/" + id(source.id) + "/clone" : "/roles", "POST",
      { key: field(form, "key"), name: field(form, "name"), reason: field(form, "reason"), role_group: group || null,
        requires_invitation: form.get("requires_invitation") === "on", allowed_scope_types: scopes });
    select(data.id);
  }}>
    <label>Machine key<input name="key" required pattern="[a-z][a-z0-9_]*" maxLength={64} /></label>
    <label>Display name<input name="name" defaultValue={source ? source.name + " copy" : ""} required maxLength={255} /></label>
    <label>Portal group<select value={group} onChange={event => setGroup(event.target.value)}>
      <option value="">No portal group</option>{["buyer", "seller", "harbour", "broker"].map(value => <option key={value} value={value}>{value}</option>)}
    </select></label>
    <label className="workspace-checkbox"><input name="requires_invitation" type="checkbox" defaultChecked={source?.requires_invitation} />Require verified invitation</label>
    <fieldset><legend>Allowed assignment contexts</legend>{(["platform", "organization", "location", "case"] as ScopeType[]).map(scope =>
      <label key={scope} className="workspace-checkbox"><input type="checkbox" checked={scopes.includes(scope)} onChange={event =>
        setScopes(event.target.checked ? [...scopes, scope] : scopes.filter(value => value !== scope))} />{scope}</label>)}</fieldset>
    <p>Harbour and broker groups require invitations. The server can further restrict contexts and invitations based on permissions.</p>
  </Action>;
}

function Roles({ selected, select, openMatrix }: { selected: string; select: (value: string) => void; openMatrix: () => void }) {
  const route=useResourcePage("roles-permissions");
  const { account } = useSession();
  const state = useApi<IdentityRole>(selected ? "/roles/" + id(selected) : null);
  const role = state.result?.data;
  const can = (key: string) => account.capabilities.includes(key);
  if(route.creating) return <ResourcePage title="Create role" back={route.href()}>{can("roles.create") ? <RoleForm select={select}/> : <p role="alert">No permission to create roles.</p>}</ResourcePage>;
  return <>
    {selected && <div className="ns-form-actions"><Link className="ns-button" href={route.href()}>Back to roles</Link>{!route.editing && can("roles.update") && <Link className="ns-button ns-primary" href={route.href(selected,true)}>Edit role</Link>}{route.editing && <Link className="ns-button" href={route.href(selected)}>Cancel</Link>}</div>}
    {!selected && <section className="workspace-panel"><h2>Roles</h2><RoleDirectory selected={selected} select={select} />
      {can("roles.create") && <Link className="ns-button ns-primary" href={route.href("new")}>Create a custom role</Link>}
    </section>}
    {selected && <section className="workspace-panel">
      <ApiState error={state.error} retry={state.reload}>{role && <>
        <h2>{role.name}</h2><p><code>{role.key}</code> · Version {role.version} · {role.status}</p>
        <p>Portal group: {role.role_group ?? "None"}. Verified invitation: {(role.effective_restrictions?.requires_invitation ?? role.requires_invitation) ? "Required" : "Not required"}.
          {" "}Allowed contexts: {role.effective_restrictions?.allowed_scope_types?.join(", ") ?? "All"}.</p>
        {!role.is_system_template && <p>Restriction settings are set when creating or cloning a role. This API supports display-name edits on existing roles.</p>}
        <button type="button" onClick={openMatrix}>Open permission matrix</button>
        {role.key === "super_admin" && <p>The Super Admin template is protected.</p>}
        {route.editing && role.key !== "super_admin" && can("roles.update") && <details open><summary>Edit display name</summary>
          <Action key={role.id} label="Save role" perform={async (form, send) =>
            (await send<IdentityChange>("/roles/" + id(role.id), "PATCH", { name: field(form, "name"), reason: field(form, "reason") }, role.version)).data}>
            <label>Display name<input key={role.version} name="name" defaultValue={role.name} maxLength={255} required /></label>
          </Action>
        </details>}
        {route.editing && role.key !== "super_admin" && can("roles.create") && <details><summary>Clone role</summary><RoleForm key={role.id} source={role} select={select} /></details>}
        {route.editing && role.key !== "super_admin" && can(role.status === "active" ? "roles.deactivate" : "roles.update") && <details>
          <summary>{role.status === "active" ? "Archive role" : "Restore role"}</summary>
          {role.status === "active" && <p>Archiving removes this role from effective access.</p>}
          <Action key={role.id} label={role.status === "active" ? "Archive role" : "Restore role"} perform={async (form, send) =>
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
  if (!rows.length) return null;
  return <div className="workspace-table" tabIndex={0} role="region" aria-label="Permission changes"><table className="admin-table">
    <thead><tr><th>Permission</th><th>Before</th><th>After</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.key}><td>{row.key}</td><td>{row.before || "–"}</td><td>{row.after || "–"}</td></tr>)}</tbody>
  </table></div>;
}

function Matrix() {
  const {account}=useSession();
  const route=useResourcePage("roles-permissions/matrix");
  const selected=route.id??"",select=(value:string)=>route.open(value);
  const role = useApi<IdentityRole>(selected ? "/roles/" + id(selected) : null);
  const registry = useApi<{ modules: Record<string, Permission[]> }>(selected ? "/permissions" : null);
  return <>
    {selected?<ResourcePage title="Permission matrix" back={route.href()} edit={!route.editing&&account.capabilities.includes("roles.update")&&role.result?.data.key!=="super_admin"?route.href(selected,true):undefined}><ApiState error={role.error??registry.error} retry={()=>{role.reload();registry.reload();}}>{role.result&&registry.result&&<MatrixEditor key={role.result.data.id} role={role.result.data} modules={registry.result.data.modules} readOnly={!route.editing}/>}</ApiState></ResourcePage>:<section className="workspace-panel"><h2>Permission matrix</h2><RoleDirectory selected={selected} select={select} /></section>}
    <Approvals />
  </>;
}

function MatrixEditor({ role, modules, readOnly=false }: { role: IdentityRole; modules: Record<string, Permission[]>; readOnly?: boolean }) {
  const { account, revision, refresh } = useSession();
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
    <h3>{role.name} · Version {role.version}</h3>
    <p>{editable ? "Select the record scopes this role can access for each action." : "This matrix is read only."}</p>
    {draft && draft.version !== role.version && <p role="status">The role changed. The latest matrix is shown; review it before editing again.</p>}
    <div className="workspace-table" tabIndex={0} role="region" aria-label="Permission matrix"><table className="admin-table">
      <thead><tr><th>Module</th><th>Action</th><th>Risk</th><th>Resource scopes</th></tr></thead>
      <tbody>{Object.entries(modules).flatMap(([module, entries]) => entries.map((entry) => <tr key={entry.key}>
        <td>{module}</td><td>{entry.action}</td><td>{entry.risk}</td>
        <td><div className="workspace-actions">{[...new Set([...entry.allowed_scopes, ...(current.find(({ key }) => key === entry.key)?.scopes ?? [])])].map((scope) =>
          <label className="workspace-checkbox" key={scope}><input type="checkbox" aria-label={entry.key + ": " + scope}
            disabled={!editable || !entry.is_assignable || !entry.allowed_scopes.includes(scope)}
            checked={Boolean(current.find(({ key }) => key === entry.key)?.scopes.includes(scope))}
            onChange={(event) => toggle(entry.key, scope, event.target.checked)} />{scope.replaceAll("_", " ")}</label>)}</div>
          {!entry.is_assignable && <small>Compatibility permission</small>}
        </td>
      </tr>))}</tbody>
    </table></div>
    {editable && <Action label="Save permission matrix" disabled={!reviewed} perform={async (form, send) => {
      if (!dirty) throw new ApiError(422, "NO_CHANGE", "Change at least one scope before saving.");
      if (!reviewed) throw new ApiError(422, "PREVIEW_REQUIRED", "Review the current change impact before saving.");
      return (await send<IdentityChange>("/roles/" + id(role.id) + "/permissions", "PUT",
        { grants: assignable, reason: field(form, "reason") }, role.version)).data;
    }}>
      {dirty && <GrantDiff before={baseline} after={assignable} />}
      {dirty && <ApiState error={preview?.error} retry={() => { setImpact(undefined); setAttempt(value => value + 1); }}>
        {preview?.data && <div role="status">
          <p>Affected users: {preview.data.impact.users}.</p>
          <p>Assignments by context: {Object.entries(preview.data.impact.assignments_by_scope).map(([scope, count]) => `${scope}: ${count}`).join(", ") || "None"}.</p>
          {preview.data.version !== role.version && <p>The role changed. <button type="button" onClick={refresh}>Reload latest matrix</button></p>}
          {preview.data.blockers.length > 0 && <p>Cannot apply: {preview.data.blockers.map(code => code.toLowerCase().replaceAll("_", " ")).join("; ")}.</p>}
          {preview.data.requires_approval && <p>Independent approval and fresh MFA are required.</p>}
        </div>}
      </ApiState>}
      {dirty && current.length !== assignable.length && <p>Saving replaces the full matrix. Existing nonassignable permissions shown in the diff will be removed.</p>}
      {dirty && critical && <p>A second administrator must approve this change with fresh MFA.</p>}
    </Action>}
  </>;
}

function UserDirectory({ selected, select }: { selected?: DirectoryUser; select: (value: DirectoryUser) => void }) {
  return <SearchPages<DirectoryUser> path="/users" label="Search by name or email">{(rows) =>
    <ul>{rows.map((row) => <li key={row.id}>
      <button type="button" className="admin-row-link" aria-pressed={selected?.id === row.id} onClick={() => select(row)}>{row.name} · {row.email}</button> · {row.status}
    </li>)}</ul>}
  </SearchPages>;
}

function ScopeFields({ types = ["platform", "organization", "location", "case"] }: { types?: ScopeType[] }) {
  const [type, setType] = useState<ScopeType>(types[0]);
  const organizations = useApi<ScopeRecord[]>(type === "organization" ? "/organizations" : null);
  const locations = useApi<ScopeRecord[]>(type === "location" ? "/locations" : null);
  const options = type === "organization" ? organizations : locations;
  return <>
    <label>Context<select name="scope_type" value={type} onChange={(event) => setType(event.target.value as ScopeType)}>
      {types.map((value) => <option key={value} value={value}>{value}</option>)}
    </select></label>
    {type === "case" && <label>Case ID<input name="scope_id" key={type} required minLength={26} maxLength={26} /></label>}
    {(type === "organization" || type === "location") && <>
      <label>{type === "organization" ? "Organization" : "Location"}<select key={type} name="scope_id" required defaultValue="">
        <option value="">Select a context</option>
        {options.result?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <ApiState error={options.error} retry={options.reload}>
        {options.result && <span>{options.result.data.length === 0 ? "No contexts are available." : ""}</span>}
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

  return <>
    <div className="ns-form-actions"><Link className="ns-button" href={route.href()}>Back to assignments</Link>{!route.creating&&canInvite&&<Link className="ns-button ns-primary" href={route.href("new",false,user?{user_id:String(user.id)}:undefined)}>New assignment or invitation</Link>}{user&&!route.creating&&!route.editing&&canGrant&&<Link className="ns-button" href={route.href(String(user.id),true)}>Manage assignments</Link>}</div>
    {!userId&&<section className="workspace-panel"><h2>Role assignments</h2><UserDirectory selected={user} select={setUser} /></section>}
    {userId&&!user&&<ApiState error={userState.error} retry={userState.reload}>{userState.result&&<p role="alert">User not found.</p>}</ApiState>}
    {user && <section className="workspace-panel"><h3>{user.name} · {user.email}</h3>
      <ApiState error={userState.error} retry={userState.reload}>
        {userState.result && (userState.result.data.assignments.length ? <ul>{userState.result.data.assignments.map((assignment) => {
          const expired = !!assignment.expires_at && Date.parse(assignment.expires_at) <= Date.now();
          return <li key={assignment.id}>
            <strong>{assignment.role_key}</strong> · {assignment.scope_type}{assignment.scope_id && " / " + assignment.scope_id}
            {assignment.revoked_at ? " · Revoked" : expired ? " · Expired" : ""}
            {assignment.expires_at && <> · Expires {new Date(assignment.expires_at).toLocaleString()}</>}
            {route.editing && canGrant && !assignment.revoked_at && <details><summary>Revoke assignment</summary>
              <Action label="Revoke" perform={async (form, send) => (await send<IdentityChange>("/role-assignments/" + id(assignment.id) + "/revoke", "POST",
                { reason: field(form, "reason") })).data} />
            </details>}
          </li>;
        })}</ul> : <p>No role assignments.</p>)}
      </ApiState>
    </section>}
    {route.creating && (canGrant || canInvite) && <section className="workspace-panel"><h3>Choose a role to grant or invite</h3>
      <RoleDirectory selected={role} select={setRole} activeOnly />
      {role && <ApiState error={roleState.error} retry={roleState.reload}>{currentRole && <div key={currentRole.id}>
        <h3>{currentRole.name}</h3>
        {inviteOnly && <p>This role requires a verified invitation.</p>}
        {!hasContexts && <p role="alert">This role has no allowed assignment contexts. Review its restrictions before granting or inviting.</p>}
        {currentRole.key === "super_admin" && <p>Super Admin access requires an independent approval and fresh MFA.</p>}
        {hasContexts && canGrant && user && !inviteOnly && <details key={"grant:"+user.id}><summary>Grant to {user.name}</summary>
          <Action label="Grant role" perform={async (form, send) => {
            const expiry = field(form, "expiry");
            return (await send<IdentityChange>("/users/" + id(user.id) + "/role-assignments", "POST", {
              role_id: role, scope_type: field(form, "scope_type"), scope_id: field(form, "scope_id") || null,
              expires_at: expiry ? new Date(expiry).toISOString() : null, reason: field(form, "reason"),
            })).data;
          }}>
            <ScopeFields types={types} />
            {currentRole.key !== "super_admin" && <label>Expires at (local time)<input type="datetime-local" name="expiry" /></label>}
          </Action>
        </details>}
        {hasContexts && canInvite && <details key={"invite:"+(user?.id ?? "new")}><summary>Invite by email</summary>
          <Action label="Create invitation" done="Invitation queued for delivery." perform={async (form, send) =>
            (await send<IdentityChange>("/invitations", "POST", { role_id: role, scope_type: field(form, "scope_type"),
              scope_id: field(form, "scope_id") || null, email: field(form, "email"), reason: field(form, "reason") })).data}>
            <label>Email<input type="email" name="email" defaultValue={user?.email} required maxLength={255} /></label><ScopeFields types={types} />
          </Action>
        </details>}
      </div>}</ApiState>}
    </section>}
  </>;
}

function Preview() {
  const [user, setUser] = useState<DirectoryUser>();
  return <>
    <section className="workspace-panel"><h2>Access preview</h2><UserDirectory selected={user} select={setUser} /></section>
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
  return <section className="workspace-panel"><h3>{user.name}</h3>
    <p>Check a specific action through the record policy, or inspect effective capabilities in a context.</p>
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
      <label>Preview mode<select value={mode} onChange={event => { setMode(event.target.value); setQuery(""); }}>
        <option value="record">Action on a record</option><option value="context">Context capabilities</option>
      </select></label>
      <ScopeFields />
      {mode === "record" && <>
        <label>Record type<select value={resource} onChange={event => { setResource(event.target.value); setQuery(""); }}>
          <option value="yacht">Yacht</option><option value="case">Case</option><option value="contract">Contract</option>
        </select></label>
        <ApiState error={registry.error} retry={registry.reload}>{registry.result && <label>Action<select name="permission" key={resource} required defaultValue="">
          <option value="">Select an action</option>{permissions.map(entry => <option key={entry.key} value={entry.key}>{entry.key}</option>)}
        </select></label>}</ApiState>
        <label>Record ID<input name="resource_id" required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" minLength={26} maxLength={26} /></label>
      </>}
      <button disabled={mode === "record" && !registry.result}>Check access</button></form>
    {query && <ApiState error={response.error} retry={response.reload}>{preview && <>
      {preview.decision ? <div role="status">
        <p><strong>{preview.decision.allowed ? "ALLOW" : "DENY"}</strong> · {preview.decision.reason_code.toLowerCase().replaceAll("_", " ")}</p>
        <p>{preview.decision.permission} · {preview.decision.resource_type} · {preview.decision.resource_id}</p>
        {preview.decision.requires_fresh_mfa && <p>This action requires fresh MFA when performed.</p>}
        {preview.decision.matched_grants.length > 0 && <ul>{preview.decision.matched_grants.map((grant, index) =>
          <li key={index}>{grant.role_key} · {grant.scope_type}{grant.scope_id && " / " + grant.scope_id} · {grant.scope_rules.join(", ")}</li>)}</ul>}
      </div> : <p role="status">{new URLSearchParams(query).has("permission") ? "No record policy decision was returned. Access has not been confirmed." :
        "Context capabilities only: " + preview.reason_codes.map((code) => code.toLowerCase().replaceAll("_", " ")).join("; ")}</p>}
      {preview.permission_version !== undefined && <p>Permission version {preview.permission_version}</p>}
      {preview.capabilities.length > 0 && <ul>{preview.capabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>}
    </>}</ApiState>}
  </section>;
}

function Approvals() {
  const { account } = useSession();
  const allowed = account.capabilities.includes("users.assign_roles");
  const state = useApi<Approval[]>(allowed ? "/permission-change-requests" : null);
  if (!allowed) return null;
  return <section className="workspace-panel"><h3>Pending approvals</h3>
    <ApiState error={state.error} retry={state.reload}>{state.result && (state.result.data.length ? <ul>{state.result.data.map((entry) =>
      <li key={entry.id}><p><strong>{entry.operation}</strong> · Role {entry.role_id}{entry.target_user_id ? " · User " + entry.target_user_id : ""} · {entry.reason}</p>
        <p>Request <code>{entry.id}</code> · Expires {entry.expires_at}</p>
        {String(entry.requester_id) === account.id || String(entry.target_user_id) === account.id
          ? <p>Another administrator must decide this request.</p>
          : <details><summary>Review request</summary>
            <p>Use the request ID to verify the proposed changes with the requester before approving.</p>
            <Action label="Record decision" perform={async (form, send) => (await send<IdentityChange>(
              "/permission-change-requests/" + id(entry.id) + "/decide", "POST", { approve: field(form, "decision") === "approve", reason: field(form, "reason") })).data}>
              <label>Decision<select name="decision" required defaultValue=""><option value="">Choose a decision</option><option value="approve">Approve</option><option value="reject">Reject</option></select></label>
            </Action>
          </details>}
      </li>)}</ul> : <p>No pending changes.</p>)}</ApiState>
  </section>;
}
