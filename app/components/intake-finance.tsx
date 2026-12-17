"use client";

import { useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { amountMinor, checkoutUrl, financeStatus, money, type Intent, type Invoice, type PartialPayments } from "../finance";
import { intlLocale, translate, type Locale, type Translation } from "../i18n";
import { useFinanceAction } from "./finance-workspace";

type Checklist = { intake_id: string; payment_outcome: "payment_due" | "no_payment_due" | "review_required" | "sign_in_required"; partial_payments: PartialPayments;
  invoices: (Invoice & { disputed: boolean; payment_action: { method: "POST"; url: string; body: { invoice_id: string; expected_invoice_version: number } } | null })[] };

const date = (value: string | null, locale: Locale) => value ? new Date(value + "T12:00:00").toLocaleDateString(intlLocale[locale], { day: "numeric", month: "long", year: "numeric" }) : "—";

/** Payment part of the seller's post-upload checklist (Laravel seller-intake finance checklist: invoice, VAT, total, due date, payment action). */
export function IntakeFinance({ intakeId, token, locale }: { intakeId: string; token?: string; locale: Locale }) {
  const t = (text: Translation) => translate(locale, text);
  const [checklist, setChecklist] = useState<Checklist>();
  const [error, setError] = useState<unknown>();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const action = useFinanceAction();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<Checklist>(`/seller-intakes/${intakeId}/finance-checklist`, { signal: controller.signal, headers: token ? { "X-Intake-Token": token } : {} })
      .then(({ data }) => { if (!controller.signal.aborted) { setChecklist(data); setError(undefined); } })
      .catch(failure => { if (!controller.signal.aborted) setError(failure); });
    return () => controller.abort();
  }, [intakeId, token, revision]);

  async function pay(invoice: Checklist["invoices"][number]) {
    if (!invoice.payment_action || !checklist) return;
    const policy = checklist.partial_payments;
    const typed = amounts[invoice.id]?.trim();
    const amount = policy.enabled && typed ? amountMinor(typed) : invoice.outstanding_minor;
    await action.run(async () => {
      if (!Number.isFinite(amount) || amount < 1 || amount > invoice.outstanding_minor || (amount < invoice.outstanding_minor && amount < policy.minimum_minor))
        throw new ApiError(422, "PARTIAL_PAYMENT_NOT_ALLOWED", t({ nl: `Vul een bedrag in tussen ${money(policy.minimum_minor, invoice.currency, locale)} en ${money(invoice.outstanding_minor, invoice.currency, locale)}.`, en: `Enter an amount between ${money(policy.minimum_minor, invoice.currency, locale)} and ${money(invoice.outstanding_minor, invoice.currency, locale)}.`, de: `Geben Sie einen Betrag zwischen ${money(policy.minimum_minor, invoice.currency, locale)} und ${money(invoice.outstanding_minor, invoice.currency, locale)} ein.`, fr: `Saisissez un montant entre ${money(policy.minimum_minor, invoice.currency, locale)} et ${money(invoice.outstanding_minor, invoice.currency, locale)}.` }));
      let intentId: string;
      try { intentId = (await action.post<Intent>("/payment-intents", { ...invoice.payment_action!.body, ...(amount < invoice.outstanding_minor ? { amount_minor: amount } : {}) })).data.id; }
      catch (failure) {
        const details = failure instanceof ApiError ? failure.details as { intent_id?: string[] } : undefined;
        if (!(failure instanceof ApiError && failure.code === "DUPLICATE_INTENT" && details?.intent_id?.[0])) throw failure;
        const active = (await api<Intent>("/payment-intents/" + details.intent_id[0])).data;
        if (active.amount_minor !== amount) throw new ApiError(409, "DUPLICATE_INTENT", t({ nl: `Er loopt al een betaling van ${money(active.amount_minor, active.currency, locale)}. Rond die af of wacht tot die verloopt.`, en: `A payment of ${money(active.amount_minor, active.currency, locale)} is already in progress. Complete it or wait until it expires.`, de: `Eine Zahlung über ${money(active.amount_minor, active.currency, locale)} läuft bereits. Schließen Sie sie ab oder warten Sie, bis sie abläuft.`, fr: `Un paiement de ${money(active.amount_minor, active.currency, locale)} est déjà en cours. Finalisez-le ou attendez son expiration.` }));
        intentId = active.id;
      }
      const { data } = await action.post<{ checkout_url: string }>("/payment-intents/" + intentId + "/checkout");
      window.location.assign(checkoutUrl(data.checkout_url));
    });
  }

  const here = typeof window === "undefined" ? "" : window.location.pathname;
  return <section aria-label={t({ nl: "Betaling", en: "Payment", de: "Zahlung", fr: "Paiement" })}>
    <h3>{t({ nl: "Betaling", en: "Payment", de: "Zahlung", fr: "Paiement" })}</h3>
    {error != null && <p role="alert">{errorMessage(error)} <button type="button" className="seller-secondary" onClick={() => setRevision(value => value + 1)}>{t({ nl: "Opnieuw proberen", en: "Try again", de: "Erneut versuchen", fr: "Réessayer" })}</button></p>}
    {!checklist && error == null && <p role="status">{t({ nl: "Betaalstatus laden…", en: "Loading payment status…", de: "Zahlungsstatus wird geladen…", fr: "Chargement du statut de paiement…" })}</p>}
    {checklist?.payment_outcome === "sign_in_required" && <p>{t({ nl: "Log in met het e-mailadres van je aanmelding om te zien of er een factuur openstaat en die veilig te betalen.", en: "Sign in with the e-mail address of your registration to see whether an invoice is due and pay it securely.", de: "Melden Sie sich mit der E-Mail-Adresse Ihrer Anmeldung an, um offene Rechnungen zu sehen und sicher zu bezahlen.", fr: "Connectez-vous avec l’adresse e-mail de votre inscription pour voir si une facture est due et la payer en toute sécurité." })} <a href={`/${locale}/login?return=intake&next=${encodeURIComponent(here)}`}>{t({ nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Se connecter" })}</a></p>}
    {checklist?.payment_outcome === "no_payment_due" && <p>{t({ nl: "Er staat op dit moment geen betaling voor je open.", en: "No payment is due from you at the moment.", de: "Derzeit ist keine Zahlung von Ihnen fällig.", fr: "Aucun paiement n’est dû pour le moment." })}</p>}
    {checklist?.payment_outcome === "review_required" && <p role="status">{t({ nl: "Een betaling wordt door onze financiële afdeling beoordeeld. Opnieuw betalen is tijdelijk niet mogelijk; we nemen contact met je op.", en: "Our finance team is reviewing a payment. Paying again is temporarily not possible; we will contact you.", de: "Unsere Finanzabteilung prüft eine Zahlung. Eine erneute Zahlung ist vorübergehend nicht möglich; wir melden uns bei Ihnen.", fr: "Notre service financier examine un paiement. Un nouveau paiement est temporairement impossible ; nous vous contacterons." })}</p>}
    {checklist && checklist.invoices.length > 0 && <ul>{checklist.invoices.map(invoice => <li key={invoice.id}>
      <p><strong>{t({ nl: "Factuur", en: "Invoice", de: "Rechnung", fr: "Facture" })} {invoice.number ?? ""}</strong> · {financeStatus(invoice.status, locale)}</p>
      <dl className="finance-totals">
        <div><dt>{t({ nl: "Bedrag excl. btw", en: "Amount excl. VAT", de: "Betrag ohne MwSt.", fr: "Montant HT" })}</dt><dd>{money(invoice.net_minor, invoice.currency, locale)}</dd></div>
        <div><dt>{t({ nl: "Btw", en: "VAT", de: "MwSt.", fr: "TVA" })}</dt><dd>{money(invoice.tax_minor, invoice.currency, locale)}</dd></div>
        <div><dt>{t({ nl: "Totaal", en: "Total", de: "Gesamt", fr: "Total" })}</dt><dd>{money(invoice.gross_minor, invoice.currency, locale)}</dd></div>
        <div><dt>{t({ nl: "Nog te betalen", en: "Still to pay", de: "Noch zu zahlen", fr: "Reste à payer" })}</dt><dd>{money(invoice.outstanding_minor, invoice.currency, locale)}</dd></div>
        <div><dt>{t({ nl: "Te betalen vóór", en: "Due date", de: "Fällig bis", fr: "À payer avant le" })}</dt><dd>{date(invoice.due_date, locale)}</dd></div>
      </dl>
      {invoice.disputed && <p role="status">{t({ nl: "Deze factuur wordt beoordeeld; betalen is tijdelijk niet mogelijk.", en: "This invoice is under review; paying is temporarily not possible.", de: "Diese Rechnung wird geprüft; eine Zahlung ist vorübergehend nicht möglich.", fr: "Cette facture est en cours d’examen ; le paiement est temporairement impossible." })}</p>}
      {invoice.payment_action && <div className="workspace-actions">
        {checklist.partial_payments.enabled && invoice.outstanding_minor > checklist.partial_payments.minimum_minor && <label>{t({ nl: "Nu te betalen bedrag (optioneel)", en: "Amount to pay now (optional)", de: "Jetzt zu zahlender Betrag (optional)", fr: "Montant à payer maintenant (facultatif)" })} ({invoice.currency})<input inputMode="decimal" pattern="[0-9.,\s]+" placeholder={(invoice.outstanding_minor / 100).toFixed(2)} value={amounts[invoice.id] ?? ""} onChange={event => setAmounts(previous => ({ ...previous, [invoice.id]: event.target.value }))} /></label>}
        <button type="button" disabled={action.busy} onClick={() => void pay(invoice)}>{t({ nl: "Veilig online betalen", en: "Pay securely online", de: "Sicher online bezahlen", fr: "Payer en ligne en toute sécurité" })}</button>
      </div>}
    </li>)}</ul>}
    {action.error != null && <p role="alert">{action.error instanceof ApiError || !(action.error instanceof Error) ? errorMessage(action.error) : action.error.message}</p>}
  </section>;
}
