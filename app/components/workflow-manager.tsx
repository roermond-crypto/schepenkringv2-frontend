"use client";

import {FilterPanel} from "./filter-panel";
import Link from "next/link";
import {ResourcePage, useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, GitBranch, Mail, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { api, ApiError, errorMessage } from "../api-client";
import { type Definition, type Edge, type Graph, type MailSchema, type Revision, type Step, type Validation, initialGraph, initialMail, orderGraph, roles, stepTypes, validationIssues, variables } from "../workflows";
import { ApiState, useApi } from "./api-state";
import { SectionsEditor } from "./cms-sections";
import { ActionEditor, ConditionEditor, RevisionComparison } from "./workflow-controls";
import { DeliveryRecovery } from "./workflow-delivery";
import { ContractWorkflowBinding } from "./contract-draft";
import { useSession } from "./session-workspace";
import "../cms.css";
import "../workflows.css";

type Kind = "workflows" | "email-templates";
type Preview = { rendered: { subject: string; html: string; text: string }; impact?: Validation["impact"] };

export function WorkflowManager({ kind = "workflows" }: { kind?: Kind }) {
  const { account, scopeQuery, revision } = useSession();
  return <Catalog key={kind + scopeQuery + revision} kind={kind} capabilities={account.capabilities} scopeQuery={scopeQuery} />;
}

function Catalog({ kind, capabilities, scopeQuery }: {kind: Kind; capabilities: string[]; scopeQuery: string}) {
  const email = kind === "email-templates";
  const route = useResourcePage(kind);
  const selected = route.id, creating = route.creating;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const permission = email ? "email_templates.manage" : "workflows.view";
  const canEdit = capabilities.includes(email ? "email_templates.manage" : "workflows.manage");
  const query = new URLSearchParams(scopeQuery);
  query.set("page", String(page)); query.set("per_page", "25");
  if (search) query.set("q", search);
  if (status) query.set("status", status);
  const list = useApi<Definition[]>(capabilities.includes(permission) && !selected && !creating ? `/${kind}?${query}` : null);
  const detail = useApi<Definition>(selected ? `/${kind}/${selected}` : null);
  const record = detail.result?.data;
  if (!capabilities.includes(permission)) return <p role="status">You do not have access to this catalog in the selected role.</p>;
  if (selected || creating) return <ResourcePage title={creating ? (email ? "New template" : "New workflow") : record?.name ?? "Details"} back={route.href()} edit={selected && !route.editing && canEdit ? route.href(selected,true) : undefined}>
    {creating ? canEdit ? <Studio kind={kind} canEdit={canEdit} canPublish={false} scopeQuery={scopeQuery} saved={route.saved}/> : <p role="alert">No permission to create in this catalog.</p> : <ApiState error={detail.error} retry={detail.reload}>{record && <Studio key={record.id+record.version} kind={kind} record={record} canEdit={route.editing && canEdit} canPublish={route.editing && capabilities.includes(email ? "email_templates.publish" : "workflows.publish")} scopeQuery={scopeQuery} saved={id => {detail.reload();route.saved(id);}}/>}</ApiState>}
  </ResourcePage>;
  return <div className="flow-workspace">
    <div className="flow-heading"><div><span className="flow-eyebrow">{email ? "COMMUNICATION" : "JOURNEY DESIGN"}</span><h2>{email ? "Email template library" : "Workflow studio"}</h2><p>{email ? "Consistent messages. The right moment. Your brand." : "Design every step from first contact to ready to sail."}</p></div>
      {canEdit && <Link className="ns-button ns-primary" href={route.href("new")}><Plus size={16} />{email ? "New template" : "New workflow"}</Link>}</div>
    <nav className="flow-tabs" aria-label="Workflow tools"><a aria-current={!email ? "page" : undefined} href="/admin/workflows"><GitBranch size={16} /> Workflows</a><a aria-current={email ? "page" : undefined} href="/admin/email-templates"><Mail size={16} /> Email templates</a><a href="/admin/workflows/reviews"><ShieldCheck size={16} /> Approval queue</a></nav>
    <section className="flow-catalog"><FilterPanel><form className="workspace-actions" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); setSearch(String(f.get("q"))); setStatus(String(f.get("status"))); setPage(1); }}>
      <label>Search<input name="q" placeholder={email ? "Find a template…" : "Find a workflow…"} /></label><label>Status<select name="status"><option value="">All statuses</option>{["draft", "active", "archived"].map(s => <option key={s}>{s}</option>)}</select></label><button>Apply filters</button></form></FilterPanel>
      <ApiState error={list.error} retry={list.reload}>{list.result && <><div className="flow-cards">{list.result.data.map(row => <Link key={row.id} className="flow-card" href={route.href(row.id)}>
        <span className="flow-card-icon">{email ? <Mail size={22} /> : <GitBranch size={22} />}</span><span className="flow-badge">{row.status}</span><strong>{row.name}</strong><span>{row.target_role_group ?? row.purpose} · Version {row.latest_version?.version_no ?? row.version}</span><small>{row.key}</small></Link>)}</div>
        {!list.result.data.length && <p>No {email ? "templates" : "workflows"} match. Create one to get started.</p>}
        <div className="workspace-actions"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous page</button><span>Page {page}</span><button disabled={page >= (list.result.meta?.last_page ?? page)} onClick={() => setPage(page + 1)}>Next page</button></div></>}</ApiState>
    </section>
  </div>;
}

function Studio({ kind, record, canEdit, canPublish, scopeQuery, saved }: {kind: Kind; record?: Definition; canEdit: boolean; canPublish: boolean; scopeQuery: string; saved: (id: string) => void}) {
  const route = useResourcePage(kind);
  const studio = useRef<HTMLElement>(null);
  const intent = useRef<{fingerprint: string; key: string} | null>(null);
  const email = kind === "email-templates";
  const [graph, setGraph] = useState<Graph>(() => orderGraph(!email && record?.latest_version?.schema ? record.latest_version.schema as Graph : initialGraph()));
  const [mail, setMail] = useState<MailSchema>(() => email && record?.latest_version?.schema ? record.latest_version.schema as MailSchema : initialMail);
  const [name, setName] = useState(record?.name ?? "");
  const [key, setKey] = useState("");
  const [group, setGroup] = useState(record?.target_role_group ?? "buyer");
  const [purpose, setPurpose] = useState(record?.purpose ?? "onboarding");
  const [reason, setReason] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [validation, setValidation] = useState<Validation>();
  const [preview, setPreview] = useState<Preview>();
  const [simulation, setSimulation] = useState<unknown>();
  const [facts, setFacts] = useState('{"email_verified":true}');
  const [versionId, setVersionId] = useState(record?.latest_version?.id ?? "");
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [locale, setLocale] = useState(email ? mail.default_locale : graph.locale);
  const [delivery, setDelivery] = useState<string>();
  const versions = useApi<Revision[]>(record && versionsOpen ? `/${kind}/${record.id}/versions?per_page=100` : null);
  const deliveryState = useApi<{status: string; reason_code?: string; version: number; can_retry: boolean}>(delivery ? `/email-deliveries/${delivery}` : null);
  const path = `/${kind}${record ? "/" + record.id : ""}`;
  const editable = canEdit && record?.status !== "archived";
  const impact = email ? preview?.impact : validation?.impact;
  const changed = () => { setDirty(true); setValidation(undefined); setPreview(undefined); setSimulation(undefined); };
  useUnsavedChanges(dirty,route.locale === "nl");

  async function action(action: string) {
    if (busy) return;
    if (action === "archive" && !window.confirm("Archive this definition? Existing pinned versions are retained.")) return;
    setBusy(true); setError(undefined); setNotice("");
    try {
      if (["save", "validate"].includes(action)) for (const input of studio.current?.querySelectorAll<HTMLTextAreaElement>("textarea") ?? []) {
        if (!input.reportValidity()) throw new Error("Correct the highlighted JSON before continuing.");
      }
      if (!["validate", "simulate", "preview"].includes(action) && reason.trim().length < 3) throw new Error("Enter a change reason (at least 3 characters).");
      if (action === "save" && !record && (!name.trim() || !/^[a-z][a-z0-9_]*$/.test(key))) throw new Error("Enter a name and a valid unique key before saving.");
      let body: Record<string, unknown> = { change_reason: reason };
      let target = path + "/" + action;
      let expectedVersion = record?.version;
      if (action === "save") {
        target = path; const schema = email ? mail : graph;
        const scope = new URLSearchParams(scopeQuery);
        const location = scope.get("location_id"), organization = scope.get("organization_id");
        body = record ? { schema, change_reason: reason } : { key, name, schema, change_reason: reason, scope_type: location ? "location" : organization ? "organization" : "platform", scope_id: location ?? organization ?? null, ...(email ? { purpose } : { category: "onboarding", target_role_group: group }) };
      } else if (action === "validate") body = dirty ? { schema: graph } : { version_id: versionId };
      else if (action === "simulate") { if (dirty) throw new Error("Save the draft before running a simulation."); body = { version_id: versionId, facts: JSON.parse(facts) }; }
      else if (action === "preview") { if (dirty) throw new Error("Save the draft before previewing."); body = { version_id: versionId, locale }; }
      else if (action === "publish" || action === "rollback") { if (dirty || !impact?.token) throw new Error("Save and preview the current revision first."); body = { ...body, version_id: versionId, impact_token: impact.token }; }
      else if (action === "clone") { if (!key || !name) throw new Error("Enter a new name and key for the clone."); body = { ...body, key, name }; }
      else if (action === "test-send") body = { ...body, version_id: versionId, locale };
      else if (action === "retry-delivery") { target = `/email-deliveries/${delivery}/retry`; expectedVersion = deliveryState.result?.data.version; }
      const method = action === "save" && record ? "PATCH" : "POST";
      const fingerprint = JSON.stringify([target, method, body, expectedVersion]);
      if (intent.current?.fingerprint !== fingerprint) intent.current = {fingerprint, key: crypto.randomUUID()};
      const { data } = await api<unknown>(target, {method, body, version: expectedVersion, idempotencyKey: intent.current.key});
      intent.current = null;
      if (action === "validate") setValidation(data as Validation);
      else if (action === "preview") setPreview(data as Preview);
      else if (action === "simulate") setSimulation(data);
      else if (action === "test-send") { setDelivery((data as {id: string}).id); setNotice("Test delivery requested for your verified account. Check its status below."); }
      else if (action === "retry-delivery") { deliveryState.reload(); setNotice("Delivery retry requested. Check its status below."); }
      else {setDirty(false);saved((data as Definition).id ?? record!.id);}
    } catch (failure) { setError(failure); if (failure instanceof ApiError && failure.status === 409) { setPreview(undefined); setValidation(undefined); } }
    finally { setBusy(false); }
  }
  return <section ref={studio} className="flow-studio" aria-label={email ? "Email editor" : "Workflow editor"}>
    <div className="flow-studio-heading"><div><span className="flow-eyebrow">{record ? `${record.status} / revision ${record.version}` : "NEW DRAFT"}</span><h3>{record?.name ?? (email ? "Create email template" : "Create onboarding workflow")}</h3></div><span className="flow-badge">{dirty ? "Unsaved changes" : "Saved"}</span></div>
    <fieldset disabled={busy || !editable} className="flow-fieldset" onChange={changed}><div className="flow-fields">
      <label>Name<input value={name} onChange={e => setName(e.target.value)} maxLength={160} /></label><label>{record ? "New key for clone" : "Unique key"}<input value={key} onChange={e => setKey(e.target.value)} placeholder="buyer_onboarding" pattern="[a-z][a-z0-9_]*" /></label>
      {!record && (email ? <label>Purpose<input value={purpose} onChange={e => setPurpose(e.target.value)} /></label> : <label>Portal group<select value={group} onChange={e => { setGroup(e.target.value); setGraph(initialGraph(e.target.value === "harbour" ? "location_staff" : e.target.value)); changed(); }}>{["buyer", "seller", "broker", "harbour", "super_admin"].map(r => <option key={r}>{r}</option>)}</select></label>)}
    </div>
    {email ? <MailEditor schema={mail} locale={locale} selectLocale={setLocale} update={next => { setMail(next); changed(); }} /> : <GraphEditor graph={graph} locale={locale} selectLocale={setLocale} update={next => { setGraph(next); changed(); }} issues={validation} scopeQuery={scopeQuery} />}
    <label>Change reason<input value={reason} onChange={e => setReason(e.target.value)} minLength={3} maxLength={500} placeholder="Explain this change for the audit history" /></label>
    <div className="workspace-actions"><button className="flow-primary" onClick={() => void action("save")}>Save draft</button>{record && <><button onClick={() => void action(email ? "preview" : "validate")}>{email ? "Preview email & impact" : "Validate & preview impact"}</button><button onClick={() => void action("clone")}>Clone</button><button onClick={() => void action("archive")}>Archive</button></>}</div>
    </fieldset>
    {record && <><button onClick={() => setVersionsOpen(!versionsOpen)} aria-expanded={versionsOpen}>Version history & comparison</button>{versionsOpen && <ApiState error={versions.error} retry={versions.reload}>{versions.result && <div className="flow-version-list"><label>Revision to preview / publish / roll back<select value={versionId} onChange={e => { setVersionId(e.target.value); setPreview(undefined); setValidation(undefined); }}>
      {versions.result.data.map(v => <option key={v.id} value={v.id}>v{v.version_no} · {v.status}{v.id === record.active_version_id ? " · active" : ""}</option>)}</select></label><p>Existing instances and references keep their pinned revision.</p><RevisionComparison revisions={versions.result.data} path={path} email={email} /></div>}</ApiState>}
      {!email && editable && <details className="flow-simulation"><summary>Dry-run simulation</summary><label>Mock facts JSON<textarea value={facts} onChange={e => setFacts(e.target.value)} /></label><button disabled={busy || dirty} onClick={() => void action("simulate")}>Run simulation</button><p>Simulation creates no progress and sends no email.</p>{simulation !== undefined && <pre className="workspace-json">{JSON.stringify(simulation, null, 2)}</pre>}</details>}
    </>}
    {validation && <div className="flow-validation" role="status"><strong>{validation.valid ? "Graph structure is valid" : "Graph needs attention"}</strong><ul>{validationIssues(validation).map((item, i) => <li key={i}>{item.node ?? "graph"}: {item.code}</li>)}</ul></div>}
    {preview && <div className="flow-email-preview"><h4>{preview.rendered.subject}</h4><iframe title="Rendered email preview" sandbox="" referrerPolicy="no-referrer" srcDoc={preview.rendered.html} /><details><summary>Plain text</summary><pre>{preview.rendered.text}</pre></details></div>}
    {impact && <div className="flow-impact"><CheckCircle2 size={22} /><div><strong>Publication impact</strong><p>{email ? `${impact.pinned_workflow_steps ?? 0} workflow steps and ${impact.pinned_workflow_actions ?? 0} actions retain their existing references.` : `${impact.existing_instances ?? 0} existing instances retain their starting version.`} New journeys use the published revision.</p><p>Publishing requires current Super Admin permission, fresh MFA and a change reason.</p>
      {canPublish && <div className="workspace-actions"><button disabled={busy || dirty || !!validation?.blockers.length || validation?.valid === false} onClick={() => void action("publish")}>Publish revision</button><button disabled={busy || dirty} onClick={() => void action("rollback")}>Restore published revision</button></div>}</div></div>}
    {email && record?.active_version_id && editable && <div className="workspace-actions"><p>Test email goes only to your verified account.</p><button disabled={busy || dirty || versionId !== record.active_version_id} onClick={() => void action("test-send")}>Send test to me</button></div>}
    {delivery && <ApiState error={deliveryState.error} retry={deliveryState.reload}>{deliveryState.result && <p>Delivery: {deliveryState.result.data.status} {deliveryState.result.data.reason_code}</p>}<button onClick={deliveryState.reload}>Refresh delivery status</button>{deliveryState.result?.data.can_retry && <button disabled={busy || reason.trim().length < 3} onClick={() => void action("retry-delivery")}>Retry blocked delivery</button>}</ApiState>}
    {email && editable && <DeliveryRecovery />}
    <Link className="ns-button" href={route.href(record?.id)}>Cancel</Link>
    {notice && <p role="status">{notice}</p>}{error !== undefined && <div role="alert"><p>{error instanceof ApiError || error instanceof TypeError ? errorMessage(error) : error instanceof Error ? error.message : errorMessage(error)}</p>{error instanceof ApiError && error.details != null && <pre className="workspace-json">{JSON.stringify(error.details, null, 2)}</pre>}{error instanceof ApiError && error.status === 409 && record && <button onClick={() => saved(record.id)}>Reload latest saved record</button>}{error instanceof ApiError && error.code === "MFA_REQUIRED" && <ApiState error={error} />}</div>}
  </section>;
}

function GraphEditor({ graph, update, locale, selectLocale, issues, scopeQuery }: {graph: Graph; update: (graph: Graph) => void; locale: string; selectLocale: (locale: string) => void; issues?: Validation; scopeQuery: string}) {
  const [selected, setSelected] = useState<string | undefined>(graph.steps[0]?.key);
  const [dragged, setDragged] = useState<number>();
  const [starterFormId, setStarterFormId] = useState("");
  const [starterEmailId, setStarterEmailId] = useState("");
  const forms = useApi<Definition[]>("/forms?status=active&per_page=100" + (scopeQuery ? "&" + scopeQuery.replace(/^\?/, "") : ""));
  const emails = useApi<Definition[]>("/email-templates?status=active&per_page=100" + (scopeQuery ? "&" + scopeQuery.replace(/^\?/, "") : ""));
  const step = graph.steps.find(s => s.key === selected);
  const edit = (patch: Partial<Step>) => update({ ...graph, steps: graph.steps.map(s => s.key === selected ? { ...s, ...patch } : s) });
  function move(from: number, to: number) { if (to < 0 || to >= graph.steps.length) return; const steps = [...graph.steps]; const [item] = steps.splice(from, 1); steps.splice(to, 0, item); update({ ...graph, steps }); }
  const journeyRole = graph.role_keys.length === 1 && ["buyer", "seller"].includes(graph.role_keys[0]) ? graph.role_keys[0] : undefined;
  const starterForm = forms.result?.data.find(form => form.active_version_id === starterFormId && form.key === journeyRole + "_kyc");
  const starterEmail = emails.result?.data.find(template => template.active_version_id === starterEmailId);
  function starter() {
    if (!journeyRole || !starterForm?.active_version_id || (journeyRole === "buyer" && !starterEmail?.active_version_id)) return;
    const steps: Step[] = [initialGraph(journeyRole).steps[0], ...(journeyRole === "buyer" ? [initialGraph().steps[1], {key: "welcome_email", label_i18n: {en: starterEmail!.name}, type: "email", is_required: true, config: {email_template_version_id: starterEmail!.active_version_id}}] : []),
      {key: journeyRole + "_kyc", label_i18n: {en: journeyRole === "buyer" ? "Buyer KYC form" : "Seller KYC form"}, type: "form", is_required: true, config: {form_version_id: starterForm.active_version_id, completion_condition: {fact: `kyc.${journeyRole}.status`, op: "eq", value: "approved"}}},
      {key: "contract", label_i18n: {en: journeyRole === "buyer" ? "Contract #234" : "Seller contract ready"}, type: "contract", is_required: true, config: {display_label: journeyRole === "buyer" ? "Contract #234" : "Seller contract"}}, initialGraph().steps[2]];
    update({...graph, steps, edges: steps.slice(0, -1).map((s, i) => ({from: s.key, to: steps[i + 1].key, priority: 0, condition: true, is_default: true}))}); setSelected(steps[0].key);
  }
  return <><div className="flow-fields"><label>Editing language<select value={locale} onChange={e => selectLocale(e.target.value)}>{["en", "nl", "de"].map(l => <option key={l}>{l}</option>)}</select></label><label>Default language<select value={graph.locale} onChange={e => update({ ...graph, locale: e.target.value })}>{["en", "nl", "de"].map(l => <option key={l}>{l}</option>)}</select></label></div>
    {journeyRole && <div className="flow-starter"><label>Starter KYC revision<select value={starterForm?.active_version_id ?? ""} onChange={e => setStarterFormId(e.target.value)}><option value="">Select {journeyRole}_kyc</option>{forms.result?.data.filter(f => f.key === journeyRole + "_kyc" && f.active_version_id).map(f => <option key={f.id} value={f.active_version_id!}>{f.name} · {f.active_version_id}</option>)}</select></label>{journeyRole === "buyer" && <label>Starter email revision<select value={starterEmailId} onChange={e => setStarterEmailId(e.target.value)}><option value="">Select the intended email template</option>{emails.result?.data.filter(t => t.active_version_id).map(t => <option key={t.id} value={t.active_version_id!}>{t.name} · {t.key} · {t.active_version_id}</option>)}</select></label>}<button disabled={!starterForm || (journeyRole === "buyer" && !starterEmail)} onClick={starter}>Load {journeyRole} reference journey</button><p>Replaces the current canvas using the selected immutable revisions. Contract #234 is a display label; select an implemented contract revision before publication.</p>{(forms.error != null || emails.error != null) && <ApiState error={forms.error ?? emails.error} retry={() => { forms.reload(); emails.reload(); }} />}</div>}
    <fieldset><legend>Applicable roles</legend><div className="flow-role-options">{roles.map(r => <label key={r}><input type="checkbox" checked={graph.role_keys.includes(r)} onChange={e => update({ ...graph, role_keys: e.target.checked ? [...graph.role_keys, r] : graph.role_keys.filter(key => key !== r) })} />{r.replaceAll("_", " ")}</label>)}</div></fieldset>
    <div className="flow-designer"><div className="flow-canvas"><div className="flow-canvas-title"><GitBranch size={18} /><strong>Journey canvas</strong><span>{graph.steps.length} steps</span></div><ol className="flow-nodes">{graph.steps.map((s, i) => <li key={s.key} draggable onDragStart={() => setDragged(i)} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragged !== undefined) move(dragged, i); setDragged(undefined); }}>
      <button className="flow-node" aria-pressed={selected === s.key} onClick={() => setSelected(s.key)}><span className="flow-number">{i + 1}</span><span><small>{s.type.toUpperCase()} · {s.is_required ? "REQUIRED" : "OPTIONAL"}</small><strong>{s.label_i18n[locale] ?? s.label_i18n.en ?? s.key}</strong></span></button>
      <div className="flow-node-tools"><button aria-label={`Move ${s.key} up`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={14} /></button><button aria-label={`Move ${s.key} down`} disabled={i === graph.steps.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={14} /></button></div>
      <div className="flow-node-routes">{graph.edges.filter(edge => edge.from === s.key).map((edge, index) => <button key={index} onClick={() => setSelected(edge.to)}><span aria-hidden="true">↳ </span>{edge.is_default ? "Default" : `Branch ${edge.priority}`} → {graph.steps.find(target => target.key === edge.to)?.label_i18n[locale] ?? edge.to}</button>)}</div>
      {issues && validationIssues(issues).filter(issue => issue.node === s.key || issue.node?.startsWith("steps." + i)).map((issue, j) => <p role="status" className="flow-node-error" key={j}>{issue.code}</p>)}
    </li>)}</ol><button onClick={() => { const key = "step_" + crypto.randomUUID().replaceAll("-", "").slice(0, 8); update({ ...graph, steps: [...graph.steps, { key, label_i18n: { [locale]: "New step" }, type: "manual", is_required: true }] }); setSelected(key); }}><Plus size={15} /> Add step</button></div>
    <aside className="flow-inspector"><h4>Step settings</h4>{step && <div className="workspace-fields"><label>Step key<input readOnly value={step.key} /></label><label>Label ({locale})<input value={step.label_i18n[locale] ?? ""} onChange={e => edit({ label_i18n: { ...step.label_i18n, [locale]: e.target.value } })} /></label><label>Step type<select value={step.type} onChange={e => edit({ type: e.target.value, config: e.target.value === "verify" ? {completion_condition: {fact: "email_verified", op: "eq", value: true}} : e.target.value === "timer" ? {delay_minutes: 60} : e.target.value === "form" ? {completion_condition: {fact: `form.${step.key}.status`, op: "in", value: ["submitted", "under_review", "approved"]}} : {} })}>{stepTypes.map(t => <option key={t}>{t}</option>)}</select></label><label><input type="checkbox" checked={step.is_required} onChange={e => edit({ is_required: e.target.checked, ...(e.target.checked && step.config?.allow_skip ? {config: {...step.config, allow_skip: false}} : {}) })} />Required step</label>
      {step.type === "manual" && !step.is_required && <label><input type="checkbox" checked={step.config?.allow_skip === true} onChange={e => edit({config: {...step.config, allow_skip: e.target.checked}})} />Allow explicit skip</label>}
      {step.type === "timer" && <label>Wait duration (minutes)<input type="number" min={1} max={525600} value={Number(step.config?.delay_minutes ?? 60)} onChange={e => edit({config: {...step.config, delay_minutes: Number(e.target.value)}})} /></label>}
      <label>Deadline (minutes)<input type="number" min={1} max={525600} value={step.timeout_minutes ?? ""} onChange={e => edit({ timeout_minutes: e.target.value ? Number(e.target.value) : null })} /></label><label>Approval permission<input value={step.permission_key ?? ""} onChange={e => edit({ permission_key: e.target.value || null })} placeholder="Registered permission key" /></label>
      {["form", "email"].includes(step.type) && <><label>Published {step.type === "form" ? "form" : "email"} revision<select value={String(step.config?.[step.type === "form" ? "form_version_id" : "email_template_version_id"] ?? "")} onChange={e => edit({ config: { ...step.config, [step.type === "form" ? "form_version_id" : "email_template_version_id"]: e.target.value } })}><option value="">Select a published revision</option>{(step.type === "form" ? forms : emails).result?.data.filter(r => r.active_version_id).map(r => <option key={r.id} value={r.active_version_id!}>{r.name} · {r.active_version_id}</option>)}</select></label>{(step.type === "form" ? forms : emails).error != null && <ApiState error={(step.type === "form" ? forms : emails).error} retry={(step.type === "form" ? forms : emails).reload} />}</>}
      {["contract", "payment"].includes(step.type) && <p role="status">Availability is checked by the backend. This step cannot publish without its configured provider adapter and immutable reference.</p>}
      {step.type === "contract" && <ContractWorkflowBinding key={step.key} locale={locale} config={step.config ?? {}} update={config => edit({config})} />}
      {["verify", "form"].includes(step.type) && <ConditionEditor value={step.config?.completion_condition ?? true} update={condition => edit({config: {...step.config, completion_condition: condition}})} />}
      <ActionEditor value={step.actions ?? []} update={actions => edit({actions})} forms={forms.result?.data ?? []} emails={emails.result?.data ?? []} />
      <details><summary>Advanced JSON configuration</summary><JsonField key={step.key + step.type} label="Conditions and configuration JSON" value={step.config && !Array.isArray(step.config) ? step.config : {}} shape="object" update={config => edit({ config: config as Record<string, unknown> })} />
      <JsonField key={step.key + "actions"} label="Linked actions JSON" value={step.actions ?? []} shape="array" update={actions => edit({ actions: actions as unknown[] })} /></details>
      <button onClick={() => { update({ ...graph, steps: graph.steps.filter(s => s.key !== selected), edges: graph.edges.filter(e => e.from !== selected && e.to !== selected) }); setSelected(graph.steps.find(s => s.key !== selected)?.key); }}><Trash2 size={14} /> Remove step</button>
    </div>}</aside></div>
    <div className="flow-branches"><h4>Connections & branches</h4><p>Arrows define execution order. Reordering cards changes their visual order only.</p>{graph.edges.map((edge, i) => <div className="flow-edge" key={i}><label>From<select value={edge.from} onChange={e => update({ ...graph, edges: graph.edges.map((x, j) => j === i ? { ...x, from: e.target.value } : x) })}>{graph.steps.map(s => <option key={s.key}>{s.key}</option>)}</select></label><span aria-hidden="true">→</span><label>To<select value={edge.to} onChange={e => update({ ...graph, edges: graph.edges.map((x, j) => j === i ? { ...x, to: e.target.value } : x) })}>{graph.steps.map(s => <option key={s.key}>{s.key}</option>)}</select></label><label>Priority<input type="number" min={0} max={10000} value={edge.priority} onChange={e => update({...graph, edges: graph.edges.map((x, j) => j === i ? {...x, priority: Number(e.target.value)} : x)})} /></label><label><input type="checkbox" checked={edge.is_default} onChange={e => update({...graph, edges: graph.edges.map((x, j) => j === i ? {...x, is_default: e.target.checked, condition: e.target.checked ? true : x.condition} : x)})} />Default route</label>{!edge.is_default && <ConditionEditor value={edge.condition} update={condition => update({...graph, edges: graph.edges.map((x, j) => j === i ? {...x, condition} : x)})} />}<button aria-label={`Remove connection ${i + 1}`} onClick={() => update({ ...graph, edges: graph.edges.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></div>)}<button disabled={graph.steps.length < 2} onClick={() => update({ ...graph, edges: [...graph.edges, { from: graph.steps[0].key, to: graph.steps[1].key, priority: graph.edges.length, condition: true, is_default: true }] })}>Add connection</button><details><summary>Advanced branch JSON</summary><JsonField label="Branch priorities, defaults and conditions JSON" value={graph.edges} shape="array" update={edges => update({ ...graph, edges: edges as Edge[] })} /></details></div>
  </>;
}

function JsonField({ label, value, shape, update }: {label: string; value: unknown; shape: "array" | "object"; update: (value: unknown) => void}) {
  const serialized = JSON.stringify(value, null, 2);
  const [text, setText] = useState(serialized);
  const [error, setError] = useState("");
  useEffect(() => { setText(serialized); }, [serialized]);
  return <label>{label}<textarea value={text} spellCheck={false} aria-invalid={!!error} onChange={e => {
    setText(e.target.value);
    try { const parsed = JSON.parse(e.target.value); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) !== (shape === "array") || (Array.isArray(parsed) && parsed.some(item => !item || typeof item !== "object" || Array.isArray(item)))) throw new Error(); e.target.setCustomValidity(""); setError(""); update(parsed); }
    catch { const message = `Enter a valid JSON ${shape}.`; e.target.setCustomValidity(message); setError(message); }
  }} />{error && <span role="alert">{error}</span>}</label>;
}

function MailEditor({ schema, update, locale, selectLocale }: {schema: MailSchema; update: (schema: MailSchema) => void; locale: string; selectLocale: (locale: string) => void}) {
  const sections = schema.body_structured_i18n[locale] ?? [];
  const [insertTarget, setInsertTarget] = useState("subject");
  function insert(variable: string) {
    const token = "{{" + variable + "}}";
    if (insertTarget === "subject") update({...schema, subject_i18n: {...schema.subject_i18n, [locale]: (schema.subject_i18n[locale] ?? "") + token}});
    else {
      const [id, field] = insertTarget.split(":");
      update({...schema, body_structured_i18n: {...schema.body_structured_i18n, [locale]: sections.map(s => s.id !== id ? s : field === "href" || field === "label" ? {...s, cta: {label: s.cta?.label ?? "", href: s.cta?.href ?? "", [field]: (s.cta?.[field] ?? "") + token}} : {...s, [field]: (field === "title" ? s.title : s.body ?? "") + token})}});
    }
  }
  return <><div className="flow-fields"><label>Editing language<select value={locale} onChange={e => selectLocale(e.target.value)}>{["en", "nl", "de"].map(l => <option key={l}>{l}</option>)}</select></label><label>Default language<select value={schema.default_locale} onChange={e => update({ ...schema, default_locale: e.target.value })}>{Object.keys(schema.subject_i18n).map(l => <option key={l}>{l}</option>)}</select></label></div><label>Subject ({locale})<input value={schema.subject_i18n[locale] ?? ""} maxLength={500} onChange={e => update({ ...schema, subject_i18n: { ...schema.subject_i18n, [locale]: e.target.value }, body_structured_i18n: { ...schema.body_structured_i18n, [locale]: sections } })} /></label>
    <fieldset><legend>Allowed placeholders</legend><div className="flow-role-options">{variables.map(v => <label key={v}><input type="checkbox" checked={schema.allowed_variables_json.includes(v)} onChange={e => update({ ...schema, allowed_variables_json: e.target.checked ? [...schema.allowed_variables_json, v] : schema.allowed_variables_json.filter(x => x !== v) })} /><code>{`{{${v}}}`}</code></label>)}</div><p>Insert a declared placeholder into the selected field. The brand logo is resolved from the current primary logo when sent.</p></fieldset>
    <div className="flow-fields"><label>Insert placeholder into<select value={insertTarget} onChange={e => setInsertTarget(e.target.value)}><option value="subject">Email subject</option>{sections.flatMap(s => [<option key={s.id + "title"} value={s.id + ":title"}>{s.title || s.id} · heading</option>, <option key={s.id + "body"} value={s.id + ":body"}>{s.title || s.id} · body</option>, ...(s.cta ? [<option key={s.id + "href"} value={s.id + ":href"}>{s.title || s.id} · button URL</option>, <option key={s.id + "label"} value={s.id + ":label"}>{s.title || s.id} · button text</option>] : [])])}</select></label><label>Insert allowed placeholder<select value="" onChange={e => {if(e.target.value) insert(e.target.value);}}><option value="">Choose placeholder</option>{schema.allowed_variables_json.map(v => <option key={v} value={v}>{"{{" + v + "}}"}</option>)}</select></label></div>
    <SectionsEditor textOnly sections={sections} update={next => update({ ...schema, subject_i18n: { ...schema.subject_i18n, [locale]: schema.subject_i18n[locale] ?? "" }, body_structured_i18n: { ...schema.body_structured_i18n, [locale]: next } })} />
  </>;
}
