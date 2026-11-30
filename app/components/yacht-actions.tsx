"use client";

import { useRef, useState } from "react";
import { ApiError } from "../api-client";
import { ApiState } from "./api-state";

export type { Locale } from "../i18n";
import type { Locale } from "../i18n";
export type Blocker = {field: string; code: string; action: string};
export type Cursor = {next_cursor?: string | null; prev_cursor?: string | null};
export const pretty = (text: string) => text.replaceAll("_", " ");
export function useYachtAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined); setSaved(false);
    try { await action(); setSaved(true); }
    catch (failure) { setError(failure); }
    finally { lock.current = false; setBusy(false); }
  }
  return {busy, error, saved, run};
}
export function Blockers({items}: {items?: Blocker[]}) {
  const actions: Record<string, string> = {
    complete_kyc: "Voltooi de identiteitscontrole", complete_onboarding: "Voltooi de verkopersonboarding",
    upload_photo: "Voeg een omslagfoto toe", review_ownership: "Laat het eigendom beoordelen", submit_ownership: "Dien een eigendomsclaim of mandaat in",
    fill_field: "Vul het veld in",
  };
  return items?.length ? <ul>{items.map((item, index) => <li key={index}>
    {pretty(item.field)} — {actions[item.action] ?? pretty(item.action)} ({pretty(item.code.toLowerCase())})
  </li>)}</ul> : null;
}
export function YachtActionState({action, reload, locale}: {action: ReturnType<typeof useYachtAction>; reload?: () => void; locale: Locale}) {
  const {error, saved, busy} = action;
  if (busy) return <p role="status">{locale === "nl" ? "Bezig…" : "Working…"}</p>;
  if (!error) return saved ? <p role="status">{locale === "nl" ? "Opgeslagen." : "Saved."}</p> : null;
  const details = error instanceof ApiError ? error.details : null;
  const blockers = Array.isArray(details) && details.every(item => item && typeof item.action === "string") ? details as Blocker[] : undefined;
  const fields = details && typeof details === "object" && !Array.isArray(details) ? Object.entries(details) : [];
  return <div><ApiState error={error} retry={error instanceof ApiError && error.status === 409 ? reload : undefined} />
    <Blockers items={blockers} />
    {fields.length > 0 && <ul>{fields.map(([field, messages]) => <li key={field}>{pretty(field)}: {Array.isArray(messages) ? messages.join(", ") : String(messages)}</li>)}</ul>}
  </div>;
}
export function CursorButtons({meta, setCursor, locale}: {meta?: Cursor; setCursor:(cursor: string | null) => void; locale: Locale}) {
  if (!meta?.next_cursor && !meta?.prev_cursor) return null;
  return <div className="workspace-actions">
    <button type="button" disabled={!meta.prev_cursor} onClick={() => setCursor(meta.prev_cursor ?? null)}>{locale === "nl" ? "Vorige" : "Previous"}</button>
    <button type="button" disabled={!meta.next_cursor} onClick={() => setCursor(meta.next_cursor ?? null)}>{locale === "nl" ? "Volgende" : "Next"}</button>
  </div>;
}
