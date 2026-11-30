import type { Locale } from "./i18n";
export type FinanceLocale = Locale;
export function paymentLoginReturn(query: string | URLSearchParams, forLogin = true) {
  const intent = new URLSearchParams(query).get("intent");
  if (!intent || !/^[0-9a-hjkmnp-tv-z]{26}$/i.test(intent)) return "";
  return "?" + new URLSearchParams(forLogin ? {return: "payment", intent} : {intent});
}
export function financeText(locale: FinanceLocale, en: string, nl: string, de: string) { return locale === "nl" ? nl : locale === "de" ? de : en; }
export function money(minor: number, currency: string, locale: FinanceLocale) { return new Intl.NumberFormat(locale, {style: "currency", currency}).format(minor / 100); }
export type Invoice = {id: string; number: string | null; status: string; payer_id: string | number; case_id: string; yacht_id: string | null; contract_id: string | null; currency: string; net_minor: number; tax_minor: number; gross_minor: number; paid_minor: number; refunded_minor: number; outstanding_minor: number; issue_date: string | null; due_date: string | null; locale: string; accounting_provider: string; provider_invoice_id: string | null; pdf_available: boolean; version: number; lines: {id: string; description: string; quantity: number; net_minor: number; tax_minor: number; gross_minor: number}[]; credit_notes: {id: string; number: string; gross_minor: number; reason: string}[]};
export type Payment = {id: string; payment_id: string | null; intent_id: string; status: string; amount_minor: number; currency: string; settlement_minor: number | null; refunded_minor: number; charged_back_minor: number; paid_at: string | null};
export type Intent = {id: string; invoice_id: string; status: string; display_status: string; can_retry: boolean; amount_minor: number; currency: string; latest_payment: {payment_id: string; status: string; checkout_url: string | null} | null};
export type Refund = {id: string; amount_minor: number; currency: string; reason: string; status: string; display_status?: string; requested_by: string | number; approved_by: string | number | null};
export type FeeVersion = {id: string; version_number: number; status: string; basis: string; amount_minor: number | null; rate_bps: number | null; currency: string; tax_code: string; payer_role: string; trigger: string; created_by: string | number; due_days: number; example: {net_minor: number; tax_minor: number; gross_minor: number} | null};
export type FeeRule = {id: string; code: string; name: string; version: number; versions: FeeVersion[]};
export function checkoutUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !(url.hostname === "mollie.com" || url.hostname.endsWith(".mollie.com")) || url.username || url.password || url.port) throw new Error("Invalid Mollie checkout URL");
  return url.href;
}
const statuses: Record<string, [string, string, string]> = {
  draft: ["Draft", "Concept", "Entwurf"], issued: ["Issued", "Uitgegeven", "Ausgestellt"], part_paid: ["Part paid", "Deels betaald", "Teilbezahlt"], paid: ["Paid", "Betaald", "Bezahlt"], overdue: ["Overdue", "Achterstallig", "Überfällig"], credited: ["Credited", "Gecrediteerd", "Gutgeschrieben"], void: ["Void", "Vervallen", "Ungültig"], checking: ["Checking payment", "Betaling controleren", "Zahlung wird geprüft"], open: ["Open", "Open", "Offen"], pending: ["Pending", "In afwachting", "Ausstehend"], authorized: ["Authorized — awaiting payment", "Geautoriseerd — wacht op betaling", "Autorisiert — Zahlung ausstehend"], failed: ["Failed", "Mislukt", "Fehlgeschlagen"], canceled: ["Canceled", "Geannuleerd", "Abgebrochen"], expired: ["Expired", "Verlopen", "Abgelaufen"], refunded: ["Refunded", "Terugbetaald", "Erstattet"], processing: ["Processing", "In verwerking", "In Bearbeitung"], awaiting_approval: ["Awaiting approval", "Wacht op goedkeuring", "Freigabe ausstehend"], approved: ["Approved", "Goedgekeurd", "Freigegeben"], archived: ["Archived", "Gearchiveerd", "Archiviert"], exceptions: ["Exceptions", "Afwijkingen", "Abweichungen"], completed: ["Completed", "Voltooid", "Abgeschlossen"],
};
export function financeStatus(status: string, locale: FinanceLocale) {return statuses[status]?.[locale === "nl" ? 1 : locale === "de" ? 2 : 0] ?? status.replaceAll("_", " ");}
