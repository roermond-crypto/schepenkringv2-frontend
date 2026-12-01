"use client";

import { Select } from "./ui-select";
import {FilterPanel} from "./filter-panel";
import { useRef, useState } from "react";
import { api } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";

type Delivery = { id: string; status: string; reason_code?: string; version: number; attempts: number; snapshot_checksum: string; can_retry: boolean };
export function DeliveryRecovery({ deliveryId }: {deliveryId?: string}) {
  const { account } = useSession();
  const [input, setInput] = useState(deliveryId ?? "");
  const [selected, setSelected] = useState(deliveryId ?? "");
  const [outcome, setOutcome] = useState("accepted");
  const [reference, setReference] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const intent = useRef<{fingerprint: string; key: string} | null>(null);
  const state = useApi<Delivery>(selected ? `/email-deliveries/${encodeURIComponent(selected)}` : null);
  const delivery = state.result?.data;
  async function act(reconcile: boolean) {
    if (!delivery || state.error) return;
    setBusy(true); setError(undefined); setNotice("");
    try {
      const path = `/email-deliveries/${encodeURIComponent(selected)}/${reconcile ? "reconcile" : "retry"}`;
      const body = reconcile ? {outcome, attempt: delivery.attempts, snapshot_checksum: delivery.snapshot_checksum, provider_reference: reference, evidence, change_reason: reason} : {change_reason: reason};
      const fingerprint = JSON.stringify([path, body, delivery.version]);
      if (intent.current?.fingerprint !== fingerprint) intent.current = {fingerprint, key: crypto.randomUUID()};
      await api(path, {method: "POST", body, version: delivery.version, idempotencyKey: intent.current.key});
      intent.current = null;
      setNotice(reconcile ? "Provider evidence recorded. Refresh the workflow to see its updated progress." : "Retry requested. Refresh to check delivery status.");
      setReference(""); setEvidence(""); state.reload();
    } catch (failure) { setError(failure); state.reload(); }
    finally { setBusy(false); }
  }
  return <section className="flow-studio" aria-label="Email delivery recovery"><h3>Email delivery recovery</h3>{!deliveryId && <FilterPanel><form className="workspace-actions" onSubmit={e => {e.preventDefault(); setSelected(input.trim()); setNotice(""); setError(undefined);}}><label>Delivery ID<input value={input} required pattern="[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}" onChange={e => setInput(e.target.value)} /></label><button>Look up delivery</button></form></FilterPanel>}
    {selected && <ApiState error={state.error} retry={state.reload}>{delivery && <><p role="status">Delivery: {delivery.status.replaceAll("_", " ")} {delivery.reason_code?.replaceAll("_", " ")}</p><p>Attempt {delivery.attempts} · revision {delivery.version}</p><button type="button" onClick={state.reload}>Refresh delivery</button>
      {delivery.status === "uncertain" && (account.capabilities.includes("integrations.manage") ? <form onSubmit={e => {e.preventDefault(); void act(true);}}><fieldset disabled={busy || !!state.error}><legend>Reconcile provider acceptance</legend><p>Check provider records for this exact attempt before recording an outcome. An uncertain delivery cannot be retried until non-acceptance is confirmed.</p><label>Confirmed outcome<Select value={outcome} onChange={e => setOutcome(e.target.value)}><option value="accepted">Provider accepted the message</option><option value="not_accepted">Provider confirms non-acceptance</option></Select></label><label>Provider reference<input required minLength={3} maxLength={200} value={reference} onChange={e => setReference(e.target.value)} /></label><label>Provider evidence<textarea required minLength={20} maxLength={2000} value={evidence} onChange={e => setEvidence(e.target.value)} /></label><label>Recovery reason<input required minLength={10} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={busy}>Record confirmed outcome</button></fieldset></form> : <p>Provider acceptance is uncertain. An integrations administrator must check provider evidence before this message can be retried.</p>)}
      {delivery.can_retry && <form onSubmit={e => {e.preventDefault(); void act(false);}}><label>Retry reason<input required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={busy || !!state.error}>Retry confirmed failed delivery</button></form>}
    </>}</ApiState>}{error != null && <ApiState error={error} />}{notice && <p role="status">{notice}</p>}
  </section>;
}
