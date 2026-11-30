"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { api, errorMessage, mutation } from "../api-client";
import type { VideoProject } from "../video-studio";
import { ApiState, useApi } from "./api-state";
import type { Locale } from "../i18n";

type Proposal = {id: string; entity: {id: string}; version: number; review_status: string; expires_at: string | null; suggestion: {scene_order: string[]; effects: {scene_id: string; effect: string}[]} | null};
export function VideoDirector({project, locale, disabled, onApplied}: {project: VideoProject; locale: Locale; disabled: boolean; onApplied: (project: VideoProject) => void}) {
  const t = (en: string, nl: string) => locale === "nl" ? nl : en;
  const proposals = useApi<Proposal[]>("/ai/proposals?task_code=video.plan&status=pending");
  const [selected, setSelected] = useState<Proposal>();
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState("");
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setFault(""); setMessage("");
    try {await action();} catch (error) {setFault(errorMessage(error));} finally {setBusy(false);}
  }
  const rows = proposals.result?.data.filter(row => row.entity.id === project.id) ?? [];
  return <section className="vs-project" style={{marginTop: 20}} aria-label={t("AI video director", "AI-videoregisseur")}>
    <h2><Sparkles size={22}/>{t("AI video director", "AI-videoregisseur")}</h2>
    <p>{t("Request a new scene order and supported effects from the configured AI director. Review its proposal before applying it. Locked fields remain protected. Language refresh restores verified listing text; it does not generate a new translation.", "Vraag de ingestelde AI-regisseur om een nieuwe scènevolgorde en ondersteunde effecten. Controleer het voorstel vóór toepassing. Vergrendelde velden blijven beschermd. Taal vernieuwen herstelt gecontroleerde advertentietekst; het genereert geen nieuwe vertaling.")}</p>
    <div className="vs-actions"><button disabled={disabled || busy} onClick={() => void run(async () => {await mutation("/ai/tasks/video.plan/prepare", "POST", {entity_id: project.id}); setMessage(t("AI plan queued. Refresh proposals when processing finishes.", "AI-plan staat in de wachtrij. Vernieuw de voorstellen wanneer de verwerking klaar is."));})}><Sparkles size={17}/>{t("Improve video with AI", "Verbeter video met AI")}</button><button disabled={busy} onClick={() => {setSelected(undefined); proposals.reload();}}>{t("Refresh AI proposals", "AI-voorstellen vernieuwen")}</button></div>
    {message && <p role="status">{message}</p>}{fault && <p className="vs-error" role="alert">{fault}</p>}
    {proposals.error != null && <ApiState error={proposals.error} retry={proposals.reload}/>}
    {rows.map(row => <button key={row.id} disabled={busy} onClick={() => void run(async () => {setSelected((await api<Proposal>("/ai/proposals/" + row.id)).data);})}>{t("Review AI proposal", "AI-voorstel controleren")} · {row.id.slice(-6)}</button>)}
    {selected?.suggestion && <div><ol>{selected.suggestion.scene_order.map((id, index) => {
      const scene = project.current_revision.scenes_json.find(scene => scene.id === id);
      const effect = selected.suggestion!.effects.find(effect => effect.scene_id === id)?.effect ?? scene?.effect;
      return <li key={id}>{scene?.texts[locale] ?? t("Scene no longer in this revision", "Scène niet meer in deze revisie")} · {effect?.replaceAll("_", " ")}</li>;
    })}</ol><label>{t("Review reason", "Beoordelingsreden")}<input value={reason} minLength={5} maxLength={500} onChange={event => setReason(event.target.value)}/></label><div className="vs-actions" style={{marginTop: 12}}>{["approve", "reject"].map(decision => <button key={decision} disabled={disabled || busy || reason.trim().length < 5 || selected.review_status !== "pending" || !!(selected.expires_at && Date.parse(selected.expires_at) <= Date.now())} onClick={() => void run(async () => {
      await mutation(`/ai/proposals/${selected.id}/decision`, "POST", {decision, expected_version: selected.version, reason: reason.trim()});
      onApplied((await api<VideoProject>(`/video-projects/${project.id}`)).data); setSelected(undefined); proposals.reload();
    })}>{decision === "approve" ? t("Apply reviewed plan", "Gecontroleerd plan toepassen") : t("Reject plan", "Plan afwijzen")}</button>)}</div></div>}
  </section>;
}
