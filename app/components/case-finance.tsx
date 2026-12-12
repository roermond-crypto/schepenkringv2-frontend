"use client";

import Link from "next/link";
import { ArrowUpRight, Wallet } from "lucide-react";
import { ApiState, useApi } from "./api-state";
import { money } from "./sales-context";
import { term } from "../i18n-terms";
import { translate, type Locale } from "../i18n";

type Summary = {
  currency: string; asking_minor: number | null; agreed_minor: number | null; deposit_minor: number; remaining_purchase_minor: number | null;
  commission_net_minor: number; commission_gross_minor: number; commission_configured: boolean; other_fees_minor: number;
  invoiced_minor: number; received_minor: number; refunded_minor: number; net_received_minor: number; outstanding_minor: number;
  invoices: { id: string; number: string | null; status: string; kind: "deposit" | "commission" | "other"; payer_role: string | null; gross_minor: number; paid_minor: number; refunded_minor: number; outstanding_minor: number; credit_notes: { number: string; gross_minor: number }[] }[];
  refunds: { id: string; status: string; amount_minor: number; reason: string; payment_amount_minor: number; payment_refunded_minor: number; refundable_minor: number }[];
};

/**
 * Financial overview of one dossier (GET /cases/{id}/finance-summary): the purchase price (asking, agreed, deposit,
 * remaining) is kept apart from the broker's revenue (commission, fees) and from the money actually received.
 */
export function CaseFinanceCard({ caseId, locale }: { caseId: string; locale: Locale }) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const state = useApi<Summary>("/cases/" + encodeURIComponent(caseId) + "/finance-summary");
  const data = state.result?.data;
  const eur = (minor: number | null | undefined) => money(minor, data?.currency ?? "EUR", locale);
  const kind = (value: string) => value === "deposit" ? t("Aanbetaling", "Deposit", "Anzahlung", "Acompte") : value === "commission" ? t("Courtage", "Commission", "Provision", "Commission") : t("Overige kosten", "Other fees", "Sonstige Gebühren", "Autres frais");
  const payer = (role: string | null) => role === "seller" ? t("verkoper", "seller", "Verkäufer", "vendeur") : role === "buyer" ? t("koper", "buyer", "Käufer", "acheteur") : "";
  return <section className="ui-card case-finance">
    <header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Wallet size={17} /></span><div className="ui-card-titles"><h2>{t("Financieel overzicht", "Financial overview", "Finanzübersicht", "Aperçu financier")}</h2><p>{t("Koopsom, omzet van de makelaar en betalingen apart.", "Purchase price, broker revenue and payments kept apart.", "Kaufpreis, Maklerumsatz und Zahlungen getrennt.", "Prix d’achat, revenu du courtier et paiements séparés.")}</p></div>
      <Link className="case-finance-link" href={`/${locale}/dashboard/admin/finance?case=${encodeURIComponent(caseId)}`}>{t("Naar Financiën", "Open Finance", "Zu Finanzen", "Ouvrir Finances")}<ArrowUpRight size={14} aria-hidden="true" /></Link></header>
    <div className="ui-card-body"><ApiState error={state.error} retry={state.reload}>{data && <>
      <div className="case-finance-groups">
        <dl><dt className="case-finance-group">{t("Koopsom", "Purchase price", "Kaufpreis", "Prix d’achat")}</dt>
          <div><dt>{t("Vraagprijs", "Asking price", "Preisvorstellung", "Prix demandé")}</dt><dd>{eur(data.asking_minor)}</dd></div>
          <div><dt>{t("Overeengekomen koopsom", "Agreed purchase price", "Vereinbarter Kaufpreis", "Prix convenu")}</dt><dd><strong>{eur(data.agreed_minor)}</strong></dd></div>
          <div><dt>{t("Aanbetaling (factuur)", "Deposit (invoiced)", "Anzahlung (Rechnung)", "Acompte (facturé)")}</dt><dd>{eur(data.deposit_minor)}</dd></div>
          <div><dt>{t("Restant koopsom, buiten de aanbetaling", "Remaining purchase price, outside the deposit", "Restkaufpreis, außerhalb der Anzahlung", "Solde du prix, hors acompte")}</dt><dd>{eur(data.remaining_purchase_minor)}</dd></div>
        </dl>
        <dl><dt className="case-finance-group">{t("Omzet makelaar", "Broker revenue", "Maklerumsatz", "Revenu du courtier")}</dt>
          <div><dt>{t("Courtage (excl. btw)", "Commission (excl. VAT)", "Provision (zzgl. MwSt.)", "Commission (HT)")}</dt><dd><strong>{data.commission_configured || data.commission_net_minor ? eur(data.commission_net_minor) : t("niet ingesteld", "not configured", "nicht eingerichtet", "non configurée")}</strong></dd></div>
          <div><dt>{t("Courtage incl. btw", "Commission incl. VAT", "Provision inkl. MwSt.", "Commission TTC")}</dt><dd>{eur(data.commission_gross_minor)}</dd></div>
          <div><dt>{t("Overige kosten", "Other fees", "Sonstige Gebühren", "Autres frais")}</dt><dd>{eur(data.other_fees_minor)}</dd></div>
        </dl>
        <dl><dt className="case-finance-group">{t("Betalingen", "Payments", "Zahlungen", "Paiements")}</dt>
          <div><dt>{t("Ontvangen (alle facturen)", "Received (all invoices)", "Erhalten (alle Rechnungen)", "Reçu (toutes factures)")}</dt><dd>{eur(data.received_minor)}</dd></div>
          <div><dt>{t("Terugbetaald", "Refunded", "Erstattet", "Remboursé")}</dt><dd>{data.refunded_minor ? "− " : ""}{eur(data.refunded_minor)}</dd></div>
          <div><dt>{t("Netto ontvangen", "Net received", "Netto erhalten", "Net reçu")}</dt><dd><strong>{eur(data.net_received_minor)}</strong></dd></div>
          <div data-alert={data.outstanding_minor > 0 || undefined}><dt>{t("Openstaand", "Outstanding", "Offen", "En attente")}</dt><dd>{eur(data.outstanding_minor)}</dd></div>
        </dl>
      </div>
      {data.invoices.length > 0 && <ul className="case-finance-list" aria-label={t("Facturen", "Invoices", "Rechnungen", "Factures")}>{data.invoices.map(invoice => <li key={invoice.id}>
        <span><strong>{invoice.number ?? "—"}</strong> · {kind(invoice.kind)}{invoice.payer_role ? " · " + payer(invoice.payer_role) : ""}</span>
        <span className="case-finance-state" data-state={invoice.status}>{term(locale, "status", invoice.status)}</span>
        <span>{eur(invoice.gross_minor)}{invoice.outstanding_minor > 0 ? " · " + t("open", "open", "offen", "dû") + " " + eur(invoice.outstanding_minor) : ""}{invoice.credit_notes.map(note => " · " + t("creditnota", "credit note", "Gutschrift", "avoir") + " " + note.number + " −" + eur(note.gross_minor)).join("")}</span>
      </li>)}</ul>}
      {data.refunds.map(refund => <p className="case-finance-refund" key={refund.id}>
        <strong>{t("Terugbetaling", "Refund", "Erstattung", "Remboursement")} {eur(refund.amount_minor)} · {term(locale, "status", refund.status)}{refund.status === "processing" ? " " + t("(bij Mollie)", "(at Mollie)", "(bei Mollie)", "(chez Mollie)") : ""}</strong>
        <span>{t("Oorspronkelijke betaling", "Original payment", "Ursprüngliche Zahlung", "Paiement initial")} {eur(refund.payment_amount_minor)} · {t("al terugbetaald", "refunded so far", "bisher erstattet", "déjà remboursé")} {eur(refund.payment_refunded_minor)} · {t("resterend terugbetaalbaar saldo", "remaining refundable balance", "verbleibender erstattbarer Betrag", "solde encore remboursable")} {eur(refund.refundable_minor)}</span>
        <span>{refund.status === "refunded" ? t("Behouden van deze betaling", "Retained from this payment", "Von dieser Zahlung einbehalten", "Conservé sur ce paiement") : t("Na afronding blijft van deze betaling behouden", "Retained from this payment once completed", "Nach Abschluss von dieser Zahlung einbehalten", "Conservé sur ce paiement après finalisation")}: <strong>{eur(refund.payment_amount_minor - refund.payment_refunded_minor - (["refunded", "failed", "canceled"].includes(refund.status) ? 0 : refund.amount_minor))}</strong></span>
        <small>{t("Reden", "Reason", "Grund", "Motif")}: {refund.reason}</small>
      </p>)}
    </>}</ApiState></div>
  </section>;
}
