"use client";

import { Select } from "./ui-select";
import { useRef, useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { DataValue, datetime, Feedback, tr, useOfficeAction, type Locale } from "./ai-office";
import { ReleaseEvidenceImport } from "./release-evidence-import";

type Row = Record<string, unknown>;
type Gate = {
  build_sha: string; deployment_key: string; ready: boolean;
  blockers: { code: string; detail: string }[];
  summary: {
    brand_suites?: Record<string, Record<string, Row | null>>;
    release_matrix?: { complete: boolean; missing_cells: { brand: string; task: string; role: string; browser: string }[] };
    signoffs?: Row[]; api?: Row; scenarios?: Row; findings_open?: Row;
  };
};

export function ReleaseReview({ locale }: { locale: Locale }) {
  const t = tr(locale);
  const [input, setInput] = useState("");
  const [build, setBuild] = useState("");
  const [decision, setDecision] = useState("rejected");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);
  const state = useApi<Gate>(build ? "/admin/release/gate?build_sha=" + build : null);
  const action = useOfficeAction();
  const gate = state.result?.data;
  const current = gate?.build_sha === build ? gate : undefined;
  const eligible = !!current && (decision === "rejected" || (current.ready === true && current.blockers.length === 0));
  function review(event: FormEvent) {
    event.preventDefault();
    setBuild(input.trim().toLowerCase());
    setConfirmed(false); setNotes(""); setMessage(""); action.clearFault(); state.reload();
  }
  async function sign(event: FormEvent) {
    event.preventDefault();
    if (!eligible || !confirmed || notes.trim().length < 3 || submitting.current || input.trim().toLowerCase() !== build) return;
    submitting.current = true;
    await action.perform(() => mutation("/admin/release/signoffs", "POST", { build_sha: build, decision, notes: notes.trim() }), () => {
      setMessage(t("Release decision recorded.", "Releasebesluit vastgelegd."));
      setNotes(""); setConfirmed(false); state.reload();
    });
    submitting.current = false;
    setConfirmed(false);
    // Always refresh after a conflict: the server evaluates the gate again at sign-off.
    state.reload();
  }
  const docs = process.env.NEXT_PUBLIC_DEVELOPER_DOCS_URL ?? "/super-admin/api-docs";
  return <section className="release-review" aria-label={t("Release review", "Releasebeoordeling")}>
    <h3>{t("Build evidence and final decision", "Buildbewijs en eindbesluit")}</h3>
    <p>{t("Review the exact build across both brands. Missing evidence remains untested. Final approval belongs to the designated Super Admin.", "Beoordeel de exacte build voor beide merken. Ontbrekend bewijs blijft ongetest. De aangewezen Super Admin geeft de definitieve goedkeuring.")}</p>
    <p><a href={docs} target="_blank" rel="noopener noreferrer">{t("Private API documentation and sandbox", "Privé API-documentatie en sandbox")}</a></p>
    <form className="office-toolbar" onSubmit={review}>
      <label>{t("Build SHA", "Build-SHA")}<input required pattern="[0-9a-fA-F]{7,64}" maxLength={64} value={input} disabled={action.busy}
        onChange={event => { setInput(event.target.value); setConfirmed(false); }} placeholder="e.g. a1b2c3d" /></label>
      <button disabled={action.busy}>{t("Review build", "Build beoordelen")}</button>
      {build && <button type="button" disabled={action.busy} onClick={() => { setConfirmed(false); state.reload(); }}>{t("Refresh evidence", "Bewijs vernieuwen")}</button>}
    </form>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} reload={() => { setConfirmed(false); state.reload(); }} />
    {build && <ApiState error={state.error} retry={state.reload}>{current && <>
      <p className="release-build"><strong>{current.deployment_key}</strong> · <code>{current.build_sha}</code></p>
      <p role="status">{current.ready && current.blockers.length === 0 ? t("Ready for final review", "Gereed voor eindbeoordeling") : t("Release blocked", "Release geblokkeerd")}</p>
      <h4>{t("Blockers", "Blokkades")} ({current.blockers.length})</h4>
      <ul>{current.blockers.map((blocker, i) => <li key={blocker.code + i}><strong>{blocker.code}</strong>: {blocker.detail}</li>)}</ul>
      <h4>{t("Suite evidence by brand", "Testbewijs per merk")}</h4>
      {Object.entries(current.summary.brand_suites ?? {}).map(([brand, suites]) => <div key={brand}>
        <h5>{brand}</h5><div className="workspace-table" role="region" aria-label={brand + " suites"} tabIndex={0}>
          <table className="admin-table"><thead><tr>{["Suite", "Status", t("Tool / environment", "Tool / omgeving"), t("Tests / failures / errors / skipped", "Tests / fouten / errors / overgeslagen"), t("Evidence", "Bewijs")].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
            <tbody>{Object.entries(suites).map(([suite, run]) => <tr key={suite}><th scope="row">{suite}</th>
              <td>{String(run?.status ?? "NOT TESTED")}</td><td>{String(run?.tool ?? "—")} / {String(run?.environment ?? "—")}</td>
              <td>{run ? [run.tests, run.failures, run.errors, run.skipped].map(value => String(value ?? "—")).join(" / ") : "—"}</td>
              <td><DataValue value={run?.report_ref} /><br /><DataValue value={run?.report_sha256} /></td></tr>)}</tbody>
          </table></div>
      </div>)}
      <details><summary>{t("API, scenario and security summary", "API-, scenario- en beveiligingsoverzicht")}</summary>
        <DataValue value={{ api: current.summary.api, scenarios: current.summary.scenarios, findings_open: current.summary.findings_open }} />
      </details>
      <ReleaseEvidenceImport key={build} build={build} brand={current.deployment_key} locale={locale} onImported={() => { setMessage(t("Evidence imported.", "Bewijs geïmporteerd.")); setConfirmed(false); state.reload(); }} />
      <details><summary>{t("Missing task / role / browser coverage", "Ontbrekende taak- / rol- / browserdekking")} ({current.summary.release_matrix?.missing_cells.length ?? "?"})</summary>
        {!current.summary.release_matrix && <p>{t("Matrix evidence unavailable.", "Matrixbewijs niet beschikbaar.")}</p>}
        <ul>{current.summary.release_matrix?.missing_cells.map((cell, i) => <li key={i}>{cell.brand} · {cell.task} · {cell.role} · {cell.browser}</li>)}</ul>
      </details>
      <form className="office-fields" onSubmit={sign}>
        <h4>{t("Final sign-off", "Definitieve goedkeuring")}</h4>
        <label>{t("Decision", "Besluit")}<Select value={decision} disabled={action.busy} onChange={event => { setDecision(event.target.value); setConfirmed(false); }}>
          <option value="rejected">{t("Reject release", "Release afwijzen")}</option>
          <option value="approved" disabled={!current.ready || current.blockers.length > 0}>{t("Approve release", "Release goedkeuren")}</option>
        </Select></label>
        <label>{t("Review notes", "Beoordelingsnotities")}<textarea required minLength={3} maxLength={1000} rows={3} value={notes} disabled={action.busy} onChange={event => setNotes(event.target.value)} /></label>
        <label className="office-check"><input type="checkbox" checked={confirmed} disabled={action.busy} onChange={event => setConfirmed(event.target.checked)} />
          {t("I reviewed the evidence for this build and brand.", "Ik heb het bewijs voor deze build en dit merk beoordeeld.")}</label>
        <button disabled={action.busy || !eligible || !confirmed || notes.trim().length < 3 || input.trim().toLowerCase() !== build}>{t("Record decision", "Besluit vastleggen")}</button>
      </form>
      <h4>{t("Sign-off history for this build", "Besluithistorie voor deze build")}</h4>
      {current.summary.signoffs?.length ? <ul>{current.summary.signoffs.map(row => <li key={String(row.id)}>{String(row.deployment_key)} · {String(row.decision)} · {String(row.signed_by)} · {datetime(String(row.signed_at), locale)}</li>)}</ul>
        : <p>{t("No decisions recorded.", "Geen besluiten vastgelegd.")}</p>}
    </>}</ApiState>}
  </section>;
}
