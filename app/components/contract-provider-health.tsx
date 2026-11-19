"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi, ApiState } from "./api-state";
import { contractText, type ContractLocale } from "../contracts";
type Connection = {id: string; ref: string; environment: string; enabled: boolean; credentials_configured: boolean; hmac_keys_configured: number; last_health_code: string | null};
export function ContractProviderHealth({locale}: {locale: ContractLocale}) {
  const list = useApi<Connection[]>("/contract-connections");
  const [selected, setSelected] = useState<string>();
  const health = useApi<Connection & {healthy: boolean; envelopes: Record<string, number>}>(selected ? "/contract-connections/" + selected + "/health" : null);
  const t = (en: string, nl: string, de: string) => contractText(locale, en, nl, de);
  return <details><summary>{t("DocuSign provider health", "DocuSign-providerstatus", "DocuSign-Anbieterstatus")}</summary><ApiState error={list.error} retry={list.reload}>{list.result && <>{list.result.data.length ? list.result.data.map(connection => <div key={connection.id}><p>{connection.ref} · {connection.environment} · {connection.last_health_code ?? "—"}</p><button onClick={() => {setSelected(connection.id); if (selected === connection.id) health.reload();}}>{t("Test connection", "Verbinding testen", "Verbindung testen")}</button></div>) : <p>{t("No signing connection configured.", "Geen ondertekenverbinding ingesteld.", "Keine Signaturverbindung konfiguriert.")}</p>}</>}</ApiState>{selected && <ApiState error={health.error} retry={health.reload}>{health.result && <div role="status"><p>{health.result.data.healthy ? "OK" : health.result.data.last_health_code} · {health.result.data.environment}</p><ul>{Object.entries(health.result.data.envelopes).map(([status, total]) => <li key={status}>{status}: {total}</li>)}</ul></div>}</ApiState>}<Link href={"/" + (locale === "nl" ? "nl" : "en") + "/dashboard/admin/ops"}>{t("Open Operations", "Beheer openen", "Operations öffnen")}</Link></details>;
}
