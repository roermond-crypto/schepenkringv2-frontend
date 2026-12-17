"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { FileSignature } from "lucide-react";
import { api, errorMessage } from "../api-client";
import { contractLabel, contractText, type Contract, type ContractLocale } from "../contracts";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { ContractDraft } from "./contract-draft";
import "../contracts.css";

const open = ["draft", "awaiting_internal_approval", "approved", "issuing", "sent", "partially_signed", "verification_pending"];

/**
 * Dossier sidebar: the case's agreements with their draft → approval → DocuSign steps, so a broker can move a contract
 * forward without leaving the dossier. Every step is the same versioned, idempotent call Contract Studio makes.
 */
export function CaseContracts({ caseId, locale }: { caseId: string; locale: ContractLocale }) {
  const { account } = useSession();
  const can = (cap: string) => account.capabilities.includes("contracts." + cap);
  const t = (en: string, nl: string, de: string, fr: string) => contractText(locale, en, nl, de, fr);
  const list = useApi<Contract[]>(can("view") ? "/cases/" + encodeURIComponent(caseId) + "/contracts" : null);
  const [fault, setFault] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [drafting, setDrafting] = useState(false);
  const keys = useRef(new Map<string, string>());
  if (!can("view")) return null;
  const rows = (list.result?.data ?? []).slice().sort((a, b) => Number(open.includes(b.status)) - Number(open.includes(a.status)));
  const hasOpen = rows.some(row => open.includes(row.status));
  async function step(contract: Contract, action: string) {
    if (busy) return;
    setBusy(true); setFault(undefined);
    try {
      const identity = contract.id + ":" + action + ":" + contract.version + ":" + reason;
      if (!keys.current.has(identity)) keys.current.set(identity, crypto.randomUUID());
      await api<Contract>("/contracts/" + encodeURIComponent(contract.id) + "/" + action, { method: "POST", body: action === "resend" ? { reason } : {}, version: contract.version, idempotencyKey: keys.current.get(identity) });
      setReason(""); list.reload();
    } catch (error) { setFault(error); } finally { setBusy(false); }
  }
  const studio = (id?: string) => `/${locale}/dashboard/admin/contracts${id ? "/" + encodeURIComponent(id) : ""}?case=${encodeURIComponent(caseId)}`;
  return <section className="ui-card case-contracts">
    <header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><FileSignature size={17} /></span><div className="ui-card-titles"><h2>{t("Contracts", "Contracten", "Verträge", "Contrats")}</h2><p>{t("Draft, approve and send for signature from this dossier.", "Opstellen, goedkeuren en ter ondertekening versturen vanuit dit dossier.", "Aus diesem Dossier entwerfen, freigeben und zur Unterschrift senden.", "Rédiger, approuver et envoyer pour signature depuis ce dossier.")}</p></div></header>
    <div className="ui-card-body case-contracts">
      <ApiState error={list.error} retry={list.reload}>{list.result && <>
        {rows.length ? <ul>{rows.map(contract => {
          const signed = contract.signers.filter(signer => signer.signed_at).length;
          return <li key={contract.id}>
            <div className="case-contract-head"><strong>{contractLabel(contract.type, locale)}</strong><span className="contract-status" data-status={contract.status}>{contractLabel(contract.label || contract.status, locale)}</span></div>
            {contract.signers.length > 0 && <small>{t("Signatures", "Handtekeningen", "Unterschriften", "Signatures")}: {signed} / {contract.signers.length} · {contract.signers.map(signer => contractLabel(signer.party_role, locale) + " " + contractLabel(signer.status, locale).toLowerCase()).join(", ")}</small>}
            <div className="case-contract-actions">
              {contract.status === "draft" && can("draft") && <button type="button" disabled={busy} onClick={() => void step(contract, "request-approval")}>{t("Request approval", "Goedkeuring aanvragen", "Freigabe anfordern", "Demander l’approbation")}</button>}
              {contract.status === "awaiting_internal_approval" && can("approve") && <button type="button" disabled={busy} onClick={() => void step(contract, "approve")}>{t("Approve", "Goedkeuren", "Freigeben", "Approuver")}</button>}
              {contract.status === "approved" && can("send") && <button type="button" className="ns-button ns-primary" disabled={busy} onClick={() => void step(contract, "send")}>{t("Send with DocuSign", "Verzenden met DocuSign", "Mit DocuSign senden", "Envoyer avec DocuSign")}</button>}
              <Link className="ns-button" href={studio(contract.id)}>{t("Details", "Details", "Details", "Détails")}</Link>
            </div>
            {can("send") && ["sent", "partially_signed"].includes(contract.status) && <details><summary>{t("Resend invitation", "Uitnodiging opnieuw sturen", "Einladung erneut senden", "Renvoyer l’invitation")}</summary>
              <label>{t("Reason for action", "Reden voor actie", "Grund der Aktion", "Motif de l’action")}<input value={reason} minLength={5} maxLength={500} onChange={event => setReason(event.target.value)} /></label>
              <button type="button" disabled={busy || reason.trim().length < 5} onClick={() => void step(contract, "resend")}>{t("Resend invitation", "Uitnodiging opnieuw sturen", "Einladung erneut senden", "Renvoyer l’invitation")}</button></details>}
          </li>;
        })}</ul> : <p className="ag-muted">{t("No contract for this dossier yet.", "Nog geen contract voor dit dossier.", "Noch kein Vertrag für dieses Dossier.", "Pas encore de contrat pour ce dossier.")}</p>}
        {fault != null && <p role="alert">{errorMessage(fault)}</p>}
        {can("draft") && !hasOpen && (drafting
          ? <ContractDraft locale={locale} caseId={caseId} created={() => { setDrafting(false); list.reload(); }} pageMode />
          : <button type="button" className="ns-button ns-primary" onClick={() => setDrafting(true)}>{t("New contract draft", "Nieuw contractconcept", "Neuer Vertragsentwurf", "Nouveau projet de contrat")}</button>)}
      </>}</ApiState>
    </div>
  </section>;
}
