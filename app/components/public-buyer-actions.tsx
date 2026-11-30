"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { consentedAttribution } from "../analytics-tracking";
import { attemptKey } from "../quick-start";
import "../seller-intake.css";
import { normalizePhone, phoneProblem } from "../phone";
import { translate, type Locale } from "../i18n";

export function PublicBuyerActions({ slug, currency, locale = "nl" }: { slug: string; currency: string | null; locale?: Locale }) {
  const t = (nl: string, en: string, de: string) => translate(locale, { nl, en, de });
  const [intent, setIntent] = useState("question");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ case_id: string; message: string; email_confirmation: string }>();
  const lock = useRef(false);
  const storage = `nauticsecure.buyer:${slug}`;
  useEffect(() => { try { const saved = sessionStorage.getItem(storage); if (saved) { const data = JSON.parse(saved); setValues(data.values ?? {}); setIntent(data.intent ?? "question"); } } catch { /* The form remains usable without storage. */ } }, [storage]);
  function save(next: Record<string, string>, type = intent) { setValues(next); try { sessionStorage.setItem(storage, JSON.stringify({ values: next, intent: type })); } catch { /* Preserve in memory. */ } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const body: Record<string, unknown> = { email: values.email, ...(values.name ? { name: values.name } : {}), ...(values.phone ? { phone: normalizePhone(values.phone, nationalPrefix) } : {}), attribution: consentedAttribution() };
      if (intent === "offer") {
        if (!currency) throw new Error(t("De valuta van deze advertentie is niet beschikbaar. Neem contact op met de makelaar.", "The currency of this listing is not available. Please contact the broker.", "Die Währung dieses Inserats ist nicht verfügbar. Bitte wenden Sie sich an den Makler."));
        if (!/^\d+(?:\.\d{1,2})?$/.test(values.amount ?? "")) throw new Error(t("Vul een bedrag met maximaal twee decimalen in.", "Enter an amount with at most two decimals.", "Geben Sie einen Betrag mit höchstens zwei Nachkommastellen ein."));
        const [whole, fraction = ""] = values.amount.split(".");
        body.amount_minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0")); body.currency = currency;
        if (values.conditions) body.conditions = values.conditions;
        if (values.message) body.message = values.message;
      } else {
        body.type = intent;
        body.message = intent === "viewing" && values.preferred_date ? `${t("Voorkeur bezichtiging", "Preferred viewing", "Gewünschte Besichtigung")}: ${values.preferred_date}${values.preferred_time ? t(" om ", " at ", " um ") + values.preferred_time : ""} (${t("lokale tijd van het jacht", "local time at the yacht", "Ortszeit der Yacht")}).\n\n${values.message ?? ""}` : values.message;
      }
      const path = `/public/listings/${encodeURIComponent(slug)}/${intent === "offer" ? "offers" : "inquiries"}`;
      const { data } = await api<{ case_id: string; message: string; email_confirmation: string }>(path, { method: "POST", body, idempotencyKey: attemptKey(`${storage}:attempt`, JSON.stringify({ path, body })) });
      setReceipt(data); sessionStorage.removeItem(storage);
    } catch (failure) { setError(failure instanceof ApiError && failure.code === "OFFER_BELOW_MINIMUM" ? t("Dit bod ligt onder het minimumbedrag dat voor deze boot wordt geaccepteerd en is daarom niet doorgestuurd. Je kunt direct een nieuw bod uitbrengen.", "This offer is below the minimum accepted for this boat and was therefore not forwarded. You can make a new offer right away.", "Dieses Angebot liegt unter dem für dieses Boot akzeptierten Mindestbetrag und wurde daher nicht weitergeleitet. Sie können sofort ein neues Angebot abgeben.") : failure instanceof Error && !(failure instanceof ApiError) ? failure.message : errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  // On Dutch pages a national number (06…) is read as +31, like the seller sign-up.
  const nationalPrefix = locale === "nl" ? "+31" : undefined;
  const field = (name: string, label: string, type = "text", required = false) => <label>{label}<input name={name} type={type} required={required} value={values[name] ?? ""} maxLength={name === "email" ? 254 : 200} ref={name === "phone" ? input => input?.setCustomValidity(phoneProblem(values.phone ?? "", locale, { nationalPrefix })) : undefined} min={type === "number" ? 1 : undefined} max={type === "number" ? 1000000000 : undefined} step={type === "number" ? "0.01" : undefined} onChange={event => save({ ...values, [name]: event.target.value })} /></label>;
  return <section className="seller-page buyer-actions" aria-label={t("Reageren op dit jacht", "Respond to this yacht", "Auf diese Yacht reagieren")}><a className="button button-outline" href={`/api/v1/public/listings/${encodeURIComponent(slug)}/brochure`}>{t("Brochure downloaden (PDF)", "Download brochure (PDF)", "Broschüre herunterladen (PDF)")}</a>
    {receipt ? <div className="seller-card" role="status"><h2>{t("Je aanvraag is opgeslagen", "Your request has been saved", "Ihre Anfrage wurde gespeichert")}</h2><p>{receipt.message}</p><p>{t("Dossiernummer", "Case number", "Vorgangsnummer")}: {receipt.case_id}</p><p>{receipt.email_confirmation === "queued" ? t("De e-mailbevestiging staat klaar voor verzending.", "The email confirmation is ready to be sent.", "Die E-Mail-Bestätigung ist versandbereit.") : t("Volg de beveiligde link in je e-mail om je dossier te openen.", "Follow the secure link in your email to open your case.", "Folgen Sie dem sicheren Link in Ihrer E-Mail, um Ihren Vorgang zu öffnen.")}</p><a href={`/mijn/zaken/${receipt.case_id}`}>{t("Bekijk mijn dossier", "View my case", "Meinen Vorgang ansehen")}</a></div> : <div className="seller-card"><div role="group" aria-label={t("Kies je actie", "Choose your action", "Aktion wählen")}>{[["question", t("Vraag stellen", "Ask a question", "Frage stellen")], ["viewing", t("Bezichtiging aanvragen", "Request a viewing", "Besichtigung anfragen")], ["offer", t("Bod doen", "Make an offer", "Angebot abgeben")]].map(([type, label]) => <button type="button" className={intent === type ? "" : "seller-secondary"} aria-pressed={intent === type} key={type} disabled={busy} onClick={() => { setIntent(type); save(values, type); setError(""); }}>{label}</button>)}</div>
      <form onSubmit={submit}><fieldset disabled={busy}><legend>{intent === "offer" ? t("Breng een bod uit", "Make an offer", "Angebot abgeben") : intent === "viewing" ? t("Vraag een bezichtiging aan", "Request a viewing", "Besichtigung anfragen") : t("Stel je vraag", "Ask your question", "Stellen Sie Ihre Frage")}</legend><div className="seller-fields">{field("email", t("E-mailadres", "Email address", "E-Mail-Adresse"), "email", true)}{field("name", intent === "offer" ? t("Naam (optioneel)", "Name (optional)", "Name (optional)") : t("Naam", "Name", "Name"), "text", intent !== "offer")}{field("phone", t("Telefoon (optioneel, +31…)", "Phone (optional, +31…)", "Telefon (optional, +49…)"), "tel")}{intent === "offer" && field("amount", `${t("Bod in", "Offer in", "Angebot in")} ${currency}`, "number", true)}</div>
        {intent === "viewing" && <><div className="seller-fields">{field("preferred_date", t("Gewenste datum", "Preferred date", "Wunschdatum"), "date", true)}{field("preferred_time", t("Gewenste tijd (optioneel)", "Preferred time (optional)", "Wunschzeit (optional)"), "time")}</div><p>{t("Dit is een aanvraag. De makelaar bevestigt de beschikbaarheid en afspraak afzonderlijk.", "This is a request. The broker confirms availability and the appointment separately.", "Dies ist eine Anfrage. Der Makler bestätigt Verfügbarkeit und Termin separat.")}</p></>}
        <label>{intent === "viewing" ? t("Gewenste datum en bericht", "Preferred date and message", "Wunschtermin und Nachricht") : t("Bericht", "Message", "Nachricht")}<textarea maxLength={intent === "viewing" ? 3800 : 4000} minLength={intent === "offer" ? undefined : 2} required={intent !== "offer"} value={values.message ?? ""} onChange={event => save({ ...values, message: event.target.value })} /></label>
        {intent === "offer" && <label>{t("Voorwaarden (optioneel)", "Conditions (optional)", "Bedingungen (optional)")}<textarea maxLength={2000} value={values.conditions ?? ""} onChange={event => save({ ...values, conditions: event.target.value })} /></label>}
        <p>{t("Je ontvangt een beveiligde e-maillink om je aanvraag te volgen. Een bod wordt pas bindend na de vereiste afspraken en goedkeuringen.", "You will receive a secure email link to follow your request. An offer only becomes binding after the required agreements and approvals.", "Sie erhalten einen sicheren E-Mail-Link, um Ihre Anfrage zu verfolgen. Ein Angebot wird erst nach den erforderlichen Vereinbarungen und Freigaben verbindlich.")}</p><button disabled={busy}>{busy ? t("Opslaan…", "Saving…", "Wird gespeichert…") : t("Versturen", "Send", "Senden")}</button>
      </fieldset></form>{error && <p className="seller-error" role="alert">{error}</p>}
    </div>}
  </section>;
}
