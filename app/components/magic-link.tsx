"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import { mfaHref, type MfaStatus } from "../authentication";
import { safeJourneyPath } from "../quick-start";
import { resumeKey } from "../seller-intake";
import "../seller-intake.css";

export function MagicLink() {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resend, setResend] = useState(false);
  const [resourceId, setResourceId] = useState("");
  const lock = useRef(false);
  const captured = useRef(false);
  useEffect(() => { if (captured.current) return; captured.current = true; const raw = window.location.hash.slice(1); setToken(/^[a-f0-9]{64}$/.test(raw) ? raw : ""); const resource = new URLSearchParams(window.location.search).get("resource_id") ?? ""; if (/^[A-Za-z0-9]{1,64}$/.test(resource)) { setResourceId(resource); setResend(true); } window.history.replaceState(null, "", "/m"); }, []);
  async function redeem() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const { data } = await api<{ redirect_path: string; resource_access: { type: string; id: string; resume_token: string } | null }>("/auth/magic-link/redeem", { method: "POST", body: { token } });
      const path = safeJourneyPath(data.redirect_path);
      if (!path) throw new Error("De bestemming van deze link wordt niet ondersteund. Open je dashboard.");
      if (data.resource_access?.type === "seller_intake") sessionStorage.setItem(resumeKey, JSON.stringify({ id: data.resource_access.id, token: data.resource_access.resume_token }));
      setToken("");
      const assurance = await api<MfaStatus>("/auth/mfa").catch(() => null);
      window.location.replace(assurance?.data.state === "authentication_complete" ? path : mfaHref(path));
    } catch (failure) { setError(failure instanceof Error && !("status" in failure) ? failure.message : errorMessage(failure)); setResend(true); }
    finally { lock.current = false; setBusy(false); }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    lock.current = true; setBusy(true); setError("");
    try { await api("/auth/magic-link/resend", { method: "POST", body }); setNotice("Als deze gegevens bij een eerdere link horen, ontvang je een nieuwe e-mail. Je opgeslagen gegevens blijven bewaard."); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <main id="inhoud" className="seller-page"><section className="seller-card"><h1>Open je beveiligde aanmelding of dossier</h1><p>Tik op Doorgaan om je e-mailadres te bevestigen en verder te gaan.</p>
    {token && <button disabled={busy} onClick={() => void redeem()}>Doorgaan</button>}
    {error && <p role="alert" className="seller-error">{error}</p>}{notice && <p role="status">{notice}</p>}
    <p><Link href="/nl/dashboard">Mijn dashboard openen</Link></p>
    <button className="seller-secondary" aria-expanded={resend} onClick={() => setResend(!resend)}>Nieuwe link aanvragen</button>
    {resend && <form onSubmit={send}><label>E-mailadres<input name="email" type="email" required maxLength={254} autoComplete="email" /></label><label>Soort link<select name="purpose"><option value="intake_completion">Verkoopaanmelding</option><option value="buyer_verification">Vraag of bezichtiging</option><option value="offer_confirmation">Bod</option><option value="case_reply">Dossierbericht</option></select></label><label>Aanmelding- of dossiernummer<input name="resource_id" value={resourceId} onChange={event => setResourceId(event.target.value)} pattern="[A-Za-z0-9]+" maxLength={64} required /></label><p>Het nummer staat in de bevestiging van je aanmelding of aanvraag.</p><button disabled={busy}>Stuur een nieuwe link</button></form>}
  </section></main>;
}
