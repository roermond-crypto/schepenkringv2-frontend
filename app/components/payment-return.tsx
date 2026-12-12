"use client";

import Link from "next/link";
import {useEffect, useState} from "react";
import {useSearchParams} from "next/navigation";
import {AlertTriangle, ArrowRight, CheckCircle2, Loader2, ReceiptText} from "lucide-react";
import {api} from "../api-client";
import {checkoutUrl, financeText, money, type FinanceLocale, type Intent, type Invoice} from "../finance";
import {ApiState} from "./api-state";
import {useFinanceAction} from "./finance-workspace";
import {useSession} from "./session-workspace";
import "../finance.css";

type Outcome = "paid" | "checking" | "unfinished";

/**
 * Where Mollie sends the payer back. Only the server's verified status counts (the redirect itself proves nothing),
 * so the page shows "checking" and refreshes itself until the provider has confirmed, then a clear result.
 */
export function PaymentReturn() {
  const params = useSearchParams(); const id = params.get("intent"); const valid = !!id && /^[0-9a-hjkmnp-tv-z]{26}$/i.test(id);
  const locale: FinanceLocale = "nl";
  const [result, setResult] = useState<Intent>(); const [invoice, setInvoice] = useState<Invoice>(); const [error, setError] = useState<unknown>(); const [attempt, setAttempt] = useState(0);
  const {revision, account} = useSession(); const action = useFinanceAction();
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout> | undefined; let polls = 0;
    setError(undefined);
    async function poll() {
      try {
        const {data} = await api<Intent>("/payment-intents/" + id, {signal: controller.signal}); if (controller.signal.aborted) return;
        setResult(data); setError(undefined); polls++;
        if (data.display_status === "checking" && polls < 30) timer = setTimeout(() => void poll(), polls < 5 ? 2000 : 5000);
      } catch (failure) {if (!controller.signal.aborted) setError(failure);}
    }
    void poll(); return () => {controller.abort(); clearTimeout(timer);};
  }, [id, valid, attempt, revision]);
  useEffect(() => {
    if (!result?.invoice_id) return;
    api<Invoice>("/invoices/" + result.invoice_id).then(({data}) => setInvoice(data)).catch(() => undefined);
  }, [result?.invoice_id, result?.display_status]);

  const outcome: Outcome = result?.display_status === "paid" ? "paid" : !result || ["checking", "open", "pending", "authorized", "creating"].includes(result.display_status) ? "checking" : "unfinished";
  const firstName = account.display_name?.split(" ")[0];
  const amount = result ? money(result.amount_minor, result.currency, locale) : "";
  const invoices = "/" + locale + "/dashboard/invoices" + (result?.invoice_id ? "?invoice=" + result.invoice_id : "");
  const purchase = invoice?.case_id ? "/" + locale + "/dashboard/sales/dossiers/" + invoice.case_id : null;

  if (!valid) return <section className="pay-result" data-outcome="unfinished"><div className="pay-result-card">
    <span className="pay-result-icon" aria-hidden="true"><AlertTriangle size={30} /></span>
    <h1>{t("Payment link incomplete", "Betaallink onvolledig", "Zahlungslink unvollständig")}</h1>
    <p>{t("Open your invoices to continue.", "Open uw facturen om verder te gaan.", "Öffnen Sie Ihre Rechnungen, um fortzufahren.")}</p>
    <div className="pay-result-actions"><Link className="pay-result-primary" href={invoices}>{t("My invoices", "Mijn facturen", "Meine Rechnungen")}<ArrowRight size={16} aria-hidden="true" /></Link></div>
  </div></section>;

  return <section className="pay-result" data-outcome={outcome} lang={locale}><div className="pay-result-card" role="status" aria-live="polite">
    <span className="pay-result-icon" aria-hidden="true">{outcome === "paid" ? <CheckCircle2 size={34} /> : outcome === "checking" ? <Loader2 size={30} className="pay-result-spin" /> : <AlertTriangle size={30} />}</span>
    {outcome === "paid" ? <>
      <h1>{t("Payment received", "Betaling ontvangen", "Zahlung eingegangen")}</h1>
      <p>{firstName ? t(`Thank you, ${firstName}. `, `Bedankt, ${firstName}. `, `Vielen Dank, ${firstName}. `) : ""}{t("Your payment has been confirmed by the bank. You will also receive a confirmation by e-mail.", "Uw betaling is door de bank bevestigd. U ontvangt ook een bevestiging per e-mail.", "Ihre Zahlung wurde von der Bank bestätigt. Sie erhalten außerdem eine Bestätigung per E-Mail.")}</p>
    </> : outcome === "checking" ? <>
      <h1>{t("Checking your payment", "We controleren uw betaling", "Wir prüfen Ihre Zahlung")}</h1>
      <p>{t("This usually takes a few seconds. You don't need to do anything; this page updates itself.", "Dit duurt meestal een paar seconden. U hoeft niets te doen; deze pagina werkt zichzelf bij.", "Das dauert meist nur wenige Sekunden. Sie müssen nichts tun; diese Seite aktualisiert sich selbst.")}</p>
    </> : <>
      <h1>{t("Payment not completed", "Betaling niet afgerond", "Zahlung nicht abgeschlossen")}</h1>
      <p>{t("Nothing has been charged. You can try again whenever it suits you.", "Er is niets afgeschreven. U kunt het opnieuw proberen wanneer het u uitkomt.", "Es wurde nichts abgebucht. Sie können es jederzeit erneut versuchen.")}</p>
    </>}
    {result && <dl className="pay-result-facts">
      <div><dt>{t("Amount", "Bedrag", "Betrag")}</dt><dd>{amount}</dd></div>
      {invoice?.number && <div><dt>{t("Invoice", "Factuur", "Rechnung")}</dt><dd>{invoice.number}</dd></div>}
      {invoice?.lines?.[0]?.description && <div><dt>{t("For", "Voor", "Für")}</dt><dd>{invoice.lines[0].description}</dd></div>}
    </dl>}
    {error != null && <ApiState error={error} retry={() => setAttempt(n => n + 1)} />}
    {action.error != null && <ApiState error={action.error} />}
    <div className="pay-result-actions">
      {outcome === "unfinished" && result?.can_retry && <button type="button" className="pay-result-primary" disabled={action.busy} onClick={() => void action.run(async () => {const {data} = await action.post<{checkout_url: string}>("/payment-intents/" + id + "/checkout"); window.location.assign(checkoutUrl(data.checkout_url));})}>{t("Pay again", "Opnieuw betalen", "Erneut bezahlen")}</button>}
      {outcome === "paid" && purchase && <Link className="pay-result-primary" href={purchase}>{t("Go to my purchase", "Naar mijn aankoop", "Zu meinem Kauf")}<ArrowRight size={16} aria-hidden="true" /></Link>}
      <Link className={outcome === "paid" && purchase ? "pay-result-secondary" : outcome === "unfinished" && result?.can_retry ? "pay-result-secondary" : "pay-result-primary"} href={invoices}><ReceiptText size={16} aria-hidden="true" />{t("My invoices", "Mijn facturen", "Meine Rechnungen")}</Link>
      {outcome === "checking" && <button type="button" className="pay-result-link" onClick={() => setAttempt(n => n + 1)}>{t("Check again", "Opnieuw controleren", "Erneut prüfen")}</button>}
    </div>
  </div>
  <p className="pay-result-note">{t("Payments are processed securely by Mollie.", "Betalingen worden veilig verwerkt door Mollie.", "Zahlungen werden sicher über Mollie abgewickelt.")}</p>
  </section>;
}
