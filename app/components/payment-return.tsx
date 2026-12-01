"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import {useEffect, useState} from "react";
import {useSearchParams} from "next/navigation";
import {api} from "../api-client";
import {checkoutUrl, financeText, money, type FinanceLocale, type Intent} from "../finance";
import {ApiState} from "./api-state";
import {FinanceStatus, useFinanceAction} from "./finance-workspace";
import {useSession} from "./session-workspace";
import "../finance.css";

export function PaymentReturn() {
  const params = useSearchParams(); const id = params.get("intent"); const valid = !!id && /^[0-9a-hjkmnp-tv-z]{26}$/i.test(id);
  const [locale, setLocale] = useState<FinanceLocale>("nl"); const [result, setResult] = useState<Intent>(); const [error, setError] = useState<unknown>(); const [attempt, setAttempt] = useState(0);
  const {revision} = useSession(); const action = useFinanceAction();
  const t = (en: string, nl: string, de: string) => financeText(locale, en, nl, de);
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout> | undefined; let polls = 0;
    setResult(undefined); setError(undefined);
    async function poll() {
      try {const {data} = await api<Intent>("/payment-intents/" + id, {signal: controller.signal}); if (controller.signal.aborted) return; setResult(data); setError(undefined); polls++; if (data.display_status === "checking" && polls < 30) timer = setTimeout(() => void poll(), 5000);}
      catch (failure) {if (!controller.signal.aborted) setError(failure);}
    }
    void poll(); return () => {controller.abort(); clearTimeout(timer);};
  }, [id, valid, attempt, revision]);
  return <section className="workspace-panel finance-return" lang={locale}><label>{t("Language", "Taal", "Sprache")}<Select aria-label="Finance language" value={locale} onChange={e => setLocale(e.target.value as FinanceLocale)}><option value="en">English</option><option value="nl">Nederlands</option><option value="de">Deutsch</option></Select></label>
    <h1>{t("Payment status", "Betaalstatus", "Zahlungsstatus")}</h1>
    {!valid ? <p role="alert">{t("This payment link is incomplete. Open your invoices to continue.", "Deze betaallink is onvolledig. Open uw facturen om verder te gaan.", "Dieser Zahlungslink ist unvollständig. Öffnen Sie Ihre Rechnungen.")}</p> : <>
      <div role="status" aria-live="polite"><FinanceStatus value={result?.display_status ?? "checking"} locale={locale} /></div>
      <p>{t("We check payment status with the provider. Returning from checkout does not confirm a payment.", "We controleren de betaalstatus bij de provider. Terugkeren uit de checkout bevestigt geen betaling.", "Wir prüfen den Zahlungsstatus beim Anbieter. Die Rückkehr vom Checkout bestätigt keine Zahlung.")}</p>
      {result && <p>{money(result.amount_minor, result.currency, locale)}</p>}
      {error != null && <ApiState error={error} retry={() => setAttempt(n => n + 1)} />}
      {action.error != null && <ApiState error={action.error} />}
      <div className="workspace-actions"><button onClick={() => setAttempt(n => n + 1)}>{t("Refresh status", "Status vernieuwen", "Status aktualisieren")}</button>
        {result?.can_retry && <button disabled={action.busy} onClick={() => void action.run(async () => {const {data} = await action.post<{checkout_url: string}>("/payment-intents/" + id + "/checkout"); window.location.assign(checkoutUrl(data.checkout_url));})}>{t("Retry payment", "Betaling opnieuw proberen", "Zahlung erneut versuchen")}</button>}</div>
    </>}
    <Link href={(locale === "de" ? "/en" : "/" + locale) + "/dashboard/invoices"}>{t("My invoices & payments", "Mijn facturen en betalingen", "Meine Rechnungen und Zahlungen")}</Link>
  </section>;
}
