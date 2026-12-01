"use client";

import { Select } from "./ui-select";
import { useRef, useState, type FormEvent } from "react";
import { mutation } from "../api-client";
import { Feedback, tr, useOfficeAction, type Locale } from "./ai-office";

export function ReleaseEvidenceImport({ build, brand, locale, onImported }: { build: string; brand: string; locale: Locale; onImported: () => void }) {
  const t = tr(locale);
  const action = useOfficeAction();
  const locked = useRef(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("report");
    if (!(file instanceof File) || file.size === 0 || file.size > 20 * 1024 * 1024) {
      setMessage(t("Choose a non-empty JUnit XML report up to 20 MB.", "Kies een niet-leeg JUnit XML-rapport van maximaal 20 MB.")); return;
    }
    data.set("build_sha", build);
    locked.current = true; setMessage("");
    await action.perform(() => mutation("/admin/qa/test-runs", "POST", data), () => {
      setMessage(t("Evidence imported. Refreshing the release gate.", "Bewijs geïmporteerd. Releasecontrole wordt vernieuwd."));
      form.reset(); onImported();
    });
    locked.current = false;
  }
  return <details><summary>{t("Import executed test evidence", "Uitgevoerd testbewijs importeren")}</summary>
    <p>{t("Upload the original JUnit report for this exact build. The server derives the result from its cases; uploading does not complete missing matrix coverage.", "Upload het originele JUnit-rapport voor deze exacte build. De server bepaalt het resultaat uit de testcases; uploaden vult ontbrekende matrixdekking niet aan.")}</p>
    <form className="office-fields" onSubmit={submit}>
      <fieldset disabled={action.busy} className="office-fields">
        <legend>{t("Evidence metadata", "Bewijsmetadata")}: <code>{build}</code></legend>
        <label>{t("Evidence brand", "Bewijsmerk")}<Select name="deployment_key" defaultValue={brand} required><option value="nauticsecure">NauticSecure</option><option value="schepenkring">Schepenkring</option></Select></label>
        <label>{t("Suite", "Suite")}<Select name="suite" required><option value="playwright">Playwright</option><option value="accessibility">Accessibility</option><option value="lighthouse">Lighthouse</option><option value="security_scan">Security scan</option><option value="external">External runner</option></Select></label>
        <label>{t("Executed tool and version", "Uitgevoerde tool en versie")}<input name="tool" maxLength={64} required /></label>
        <label>{t("Execution environment", "Uitvoeromgeving")}<Select name="environment" defaultValue="local"><option value="local">Local</option><option value="ci">CI</option><option value="staging">Staging</option></Select></label>
        <label>{t("Artifact reference", "Artefactverwijzing")}<input name="report_ref" maxLength={255} required /></label>
        <label>{t("JUnit XML report", "JUnit XML-rapport")}<input name="report" type="file" accept=".xml,application/xml,text/xml" required /></label>
        <button>{t("Import evidence", "Bewijs importeren")}</button>
      </fieldset>
    </form>
    {message && <p role="status">{message}</p>}
    <Feedback fault={action.fault} locale={locale} />
  </details>;
}
