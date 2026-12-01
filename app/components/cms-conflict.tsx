"use client";

import { Select } from "./ui-select";
import { useEffect, useState } from "react";
import { api, errorMessage } from "../api-client";
import type { CmsDocument, Fields, Seo } from "../cms";

export type DraftValues = {fields: Fields; seo: Seo};
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const flatten = (value: DraftValues): Record<string, unknown> => ({...value.fields, ...Object.fromEntries(Object.entries(value.seo).map(([key, v]) => ["seo." + key, v]))});
const show = (value: unknown) => value === undefined ? "—" : typeof value === "string" ? value : JSON.stringify(value, null, 2);

export function CmsConflict({id, locale, base, local, defaults, reconcile, revoke}: {
  id: string; locale: string; base: DraftValues; local: DraftValues; defaults?: Fields;
  reconcile: (record: CmsDocument, current: DraftValues, merged: DraftValues) => void; revoke: (error: unknown) => void;
}) {
  const [remote, setRemote] = useState<CmsDocument>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [choices, setChoices] = useState<Record<string, "local" | "remote">>({});
  useEffect(() => {
    const controller = new AbortController();
    setRemote(undefined); setChoices({}); setError("");
    api<CmsDocument>(`/content/${id}?locale=${locale}`, {signal: controller.signal}).then(({data}) => {
      if (!controller.signal.aborted) setRemote(data);
    }).catch(e => { if (!controller.signal.aborted) {setError(errorMessage(e)); revoke(e);} });
    return () => controller.abort();
    // revoke delegates permission loss to the parent; it is not a fetch dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, locale, retry]);
  const current: DraftValues = {fields: {...defaults, ...remote?.draft?.fields}, seo: remote?.draft?.seo ?? {}};
  const before = flatten(base), mine = flatten(local), theirs = flatten(current);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(mine), ...Object.keys(theirs)])].filter(key => !equal(before[key], mine[key]) || !equal(before[key], theirs[key]));
  const overlaps = keys.filter(key => !equal(before[key], mine[key]) && !equal(before[key], theirs[key]) && !equal(mine[key], theirs[key]));
  function apply() {
    if (!remote || overlaps.some(key => !choices[key])) return;
    const merged = {...theirs};
    for (const key of keys) if (!equal(before[key], mine[key]) && choices[key] !== "remote") {
      if (mine[key] === undefined) delete merged[key]; else merged[key] = mine[key];
    }
    reconcile(remote, current, {
      fields: Object.fromEntries(Object.entries(merged).filter(([key]) => !key.startsWith("seo."))) as Fields,
      seo: Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith("seo.")).map(([key, value]) => [key.slice(4), value])) as Seo,
    });
  }
  return <section className="cms-card cms-stack" aria-label="Wijzigingen vergelijken">
    <h3>Wijzigingen vergelijken · {locale.toUpperCase()}</h3>
    <p>Je lokale wijzigingen blijven bewaard. Kies bij overlappende wijzigingen welke waarde je wilt behouden.</p>
    {error && <><p role="alert">{error}</p><button type="button" onClick={() => setRetry(n => n + 1)}>Vergelijking opnieuw laden</button></>}
    {!remote && !error && <p role="status">Actuele versie laden…</p>}
    {remote && <>
      <p>Actuele versie: {remote.version}{remote.status === "archived" ? " · Gearchiveerd" : ""}</p>
      {keys.map(key => <div className="cms-card" key={key}><strong>{key}</strong>
        <div className="cms-conflict-values"><div>Oorspronkelijk<pre>{show(before[key])}</pre></div><div>Jouw wijziging<pre>{show(mine[key])}</pre></div><div>Actueel opgeslagen<pre>{show(theirs[key])}</pre></div></div>
        {overlaps.includes(key) && <label>Keuze voor {key}<Select value={choices[key] ?? ""} onChange={e => setChoices({...choices, [key]: e.target.value as "local" | "remote"})}>
          <option value="" disabled>Kies een waarde</option><option value="local">Mijn wijziging behouden</option><option value="remote">Actuele waarde behouden</option>
        </Select></label>}
      </div>)}
      {!keys.length && <p>Geen veldverschillen; de documentversie is wel gewijzigd.</p>}
      <button type="button" disabled={remote.status === "archived" || overlaps.some(key => !choices[key])} onClick={apply}>Keuzes toepassen op concept</button>
    </>}
  </section>;
}
