"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, X } from "lucide-react";
import { api, ApiError, errorMessage } from "../api-client";
import { consentedAttribution, videoPlaybackFor } from "../analytics-tracking";
import { attemptKey } from "../quick-start";
import "../seller-intake.css";
import { normalizePhone, phoneProblem } from "../phone";
import { translate, type Locale } from "../i18n";

type Intent = "question" | "viewing" | "offer";
/** Links like href="#viewing" on the page switch the form and scroll to it. */
const HASH_INTENT: Record<string, Intent> = { "#ask": "question", "#question": "question", "#viewing": "viewing", "#offer": "offer" };

/** Enquiry, viewing and offer form. With `asDialog` it opens as a dialog (bottom sheet on phones) from #ask / #viewing / #offer links. */
export function PublicBuyerActions({ slug, currency, locale = "nl", offersEnabled = true, asDialog = false }: { slug: string; currency: string | null; locale?: Locale; offersEnabled?: boolean; asDialog?: boolean }) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const [intent, setIntent] = useState<Intent>("question");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ case_id: string; reference?: string | null; message: string; email_confirmation: string; email: string; intent: Intent }>();
  const lock = useRef(false);
  const root = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const storage = `nauticsecure.buyer:${slug}`;
  useEffect(() => { try { const saved = sessionStorage.getItem(storage); if (saved) { const data = JSON.parse(saved); setValues(data.values ?? {}); setIntent(data.intent ?? "question"); } } catch { /* The form remains usable without storage. */ } }, [storage]);
  useEffect(() => {
    function follow() {
      const next = HASH_INTENT[window.location.hash];
      if (!next || (next === "offer" && !offersEnabled)) return;
      setIntent(next); setError("");
      if (asDialog) { if (!dialog.current?.open) dialog.current?.showModal(); }
      else root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => root.current?.querySelector<HTMLInputElement>("input[name=email]")?.focus({ preventScroll: true }), 450);
    }
    follow();
    window.addEventListener("hashchange", follow);
    // Clicking the same anchor twice does not fire hashchange; listen to the clicks too.
    const clicks = (event: MouseEvent) => { const link = (event.target as Element | null)?.closest?.("a[href^='#']"); if (link && HASH_INTENT[link.getAttribute("href") ?? ""] && link.getAttribute("href") === window.location.hash) follow(); };
    document.addEventListener("click", clicks);
    return () => { window.removeEventListener("hashchange", follow); document.removeEventListener("click", clicks); };
  }, [offersEnabled, asDialog]);
  function closeDialog() { dialog.current?.close(); if (HASH_INTENT[window.location.hash]) history.replaceState(null, "", window.location.pathname + window.location.search); }
  function save(next: Record<string, string>, type: Intent = intent) { setValues(next); try { sessionStorage.setItem(storage, JSON.stringify({ values: next, intent: type })); } catch { /* Preserve in memory. */ } }
  // On Dutch pages a national number (06…) is read as +31, like the seller sign-up.
  const nationalPrefix = locale === "nl" ? "+31" : undefined;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const body: Record<string, unknown> = { email: values.email, ...(values.name ? { name: values.name } : {}), ...(values.phone ? { phone: normalizePhone(values.phone, nationalPrefix) } : {}), locale, attribution: consentedAttribution() };
      // A consented video playback in this session lets the broker see the inquiry came after watching the yacht video.
      const playback = videoPlaybackFor(slug);
      if (playback) body.video_playback_id = playback;
      if (intent === "offer") {
        if (!currency) throw new Error(t("De valuta van deze advertentie is niet beschikbaar. Neem contact op met de makelaar.", "The currency of this listing is not available. Please contact the broker.", "Die Währung dieses Inserats ist nicht verfügbar. Bitte wenden Sie sich an den Makler.", "La devise de cette annonce n’est pas disponible. Veuillez contacter le courtier."));
        if (!/^\d+(?:\.\d{1,2})?$/.test(values.amount ?? "")) throw new Error(t("Vul een bedrag met maximaal twee decimalen in.", "Enter an amount with at most two decimals.", "Geben Sie einen Betrag mit höchstens zwei Nachkommastellen ein.", "Saisissez un montant avec au maximum deux décimales."));
        const [whole, fraction = ""] = values.amount.split(".");
        body.amount_minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0")); body.currency = currency;
        if (values.conditions) body.conditions = values.conditions;
        if (values.message) body.message = values.message;
      } else {
        body.type = intent;
        if (intent === "viewing" && values.preferred_date) { body.preferred_date = values.preferred_date; if (values.preferred_time) body.preferred_time = values.preferred_time; }
        body.message = intent === "viewing" && values.preferred_date ? `${t("Voorkeur bezichtiging", "Preferred viewing", "Gewünschte Besichtigung", "Visite souhaitée")}: ${values.preferred_date}${values.preferred_time ? t(" om ", " at ", " um ", " à ") + values.preferred_time : ""} (${t("lokale tijd van het jacht", "local time at the yacht", "Ortszeit der Yacht", "heure locale du yacht")}).\n\n${values.message ?? ""}` : values.message;
      }
      const path = `/public/listings/${encodeURIComponent(slug)}/${intent === "offer" ? "offers" : "inquiries"}`;
      const { data } = await api<{ case_id: string; reference?: string | null; message: string; email_confirmation: string }>(path, { method: "POST", body, idempotencyKey: attemptKey(`${storage}:attempt`, JSON.stringify({ path, body })) });
      setReceipt({ ...data, email: String(values.email ?? "").trim().toLowerCase(), intent }); sessionStorage.removeItem(storage);
    } catch (failure) { setError(failure instanceof ApiError && failure.code === "OFFER_BELOW_MINIMUM" ? t("Dit bod ligt onder het minimumbedrag dat voor deze boot wordt geaccepteerd en is daarom niet doorgestuurd. Je kunt direct een nieuw bod uitbrengen.", "This offer is below the minimum accepted for this boat and was therefore not forwarded. You can make a new offer right away.", "Dieses Angebot liegt unter dem für dieses Boot akzeptierten Mindestbetrag und wurde daher nicht weitergeleitet. Sie können sofort ein neues Angebot abgeben.", "Cette offre est inférieure au minimum accepté pour ce bateau et n’a donc pas été transmise. Vous pouvez faire une nouvelle offre immédiatement.") : failure instanceof Error && !(failure instanceof ApiError) ? failure.message : errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  const field = (name: string, label: string, type = "text", required = false, autoComplete?: string) => <label>{label}<input name={name} type={type} required={required} autoComplete={autoComplete} value={values[name] ?? ""} maxLength={name === "email" ? 254 : 200} ref={name === "phone" ? input => input?.setCustomValidity(phoneProblem(values.phone ?? "", locale, { nationalPrefix })) : undefined} min={type === "number" ? 1 : undefined} max={type === "number" ? 1000000000 : undefined} step={type === "number" ? "0.01" : undefined} onChange={event => save({ ...values, [name]: event.target.value })} /></label>;
  const tabs: [Intent, string][] = [["question", t("Vraag stellen", "Ask a question", "Frage stellen", "Poser une question")], ["viewing", t("Bezichtiging aanvragen", "Request a viewing", "Besichtigung anfragen", "Demander une visite")], ...(offersEnabled ? [["offer", t("Bod doen", "Make an offer", "Angebot abgeben", "Faire une offre")] as [Intent, string]] : [])];
  const content = <section ref={root} id="reageren" className="seller-page buyer-actions ym-enquiry" aria-label={t("Reageren op dit jacht", "Respond to this yacht", "Auf diese Yacht reagieren", "Répondre à cette annonce")}>
    {receipt ? <div className="seller-card ym-receipt" role="status"><CheckCircle2 size={28} aria-hidden="true" /><h2>{receipt.intent === "offer" ? t("Je bod is opgeslagen", "Your offer has been saved", "Ihr Angebot wurde gespeichert", "Votre offre a été enregistrée") : receipt.intent === "viewing" ? t("Je bezichtigingsverzoek is opgeslagen", "Your viewing request has been saved", "Ihre Besichtigungsanfrage wurde gespeichert", "Votre demande de visite a été enregistrée") : t("Je vraag is opgeslagen", "Your question has been saved", "Ihre Frage wurde gespeichert", "Votre question a été enregistrée")}</h2>
      <p>{receipt.intent === "viewing" ? t("De makelaar neemt contact met je op om een moment af te stemmen en bevestigt de bezichtiging daarna persoonlijk.", "The broker will contact you to agree on a time and then confirm the viewing personally.", "Der Makler stimmt einen Termin mit Ihnen ab und bestätigt die Besichtigung anschließend persönlich.", "Le courtier vous contactera pour convenir d’un moment, puis confirmera la visite personnellement.") : t("De makelaar heeft je bericht ontvangen en neemt persoonlijk contact met je op.", "The broker has received your message and will contact you personally.", "Der Makler hat Ihre Nachricht erhalten und meldet sich persönlich bei Ihnen.", "Le courtier a reçu votre message et vous contactera personnellement.")}</p>
      {receipt.reference && <p className="ym-receipt-ref">{t("Je referentie", "Your reference", "Ihre Referenz", "Votre référence")} <strong>{receipt.reference}</strong></p>}
      <p className="ym-hint">{t("Je aanvraag is ontvangen. Een bevestiging per e-mail staat klaar voor verzending naar", "Your request has been received. A confirmation email is queued for", "Ihre Anfrage ist eingegangen. Eine Bestätigung per E-Mail wird versendet an", "Votre demande a été reçue. Une confirmation par e-mail est en attente d’envoi à")} <strong>{receipt.email}</strong>. {t("Een account is niet nodig.", "No account is needed.", "Ein Konto ist nicht nötig.", "Aucun compte n’est nécessaire.")}</p>
    </div> : <div className="seller-card">
      <div className="ym-tabs" role="group" aria-label={t("Kies je actie", "Choose your action", "Aktion wählen", "Choisissez votre action")}>{tabs.map(([type, label]) => <button type="button" className={intent === type ? "" : "seller-secondary"} aria-pressed={intent === type} key={type} disabled={busy} onClick={() => { setIntent(type); save(values, type); setError(""); }}>{label}</button>)}</div>
      <form onSubmit={submit}><fieldset disabled={busy}><legend>{intent === "offer" ? t("Breng een bod uit", "Make an offer", "Angebot abgeben", "Faire une offre") : intent === "viewing" ? t("Vraag een bezichtiging aan", "Request a viewing", "Besichtigung anfragen", "Demander une visite") : t("Stel je vraag", "Ask your question", "Stellen Sie Ihre Frage", "Posez votre question")}</legend><div className="seller-fields">{field("email", t("E-mailadres", "Email address", "E-Mail-Adresse", "Adresse e-mail"), "email", true, "email")}{field("name", intent === "offer" ? t("Naam (optioneel)", "Name (optional)", "Name (optional)", "Nom (facultatif)") : t("Naam", "Name", "Name", "Nom"), "text", intent !== "offer", "name")}{field("phone", t("Telefoon (optioneel, bijv. 06 1234 5678)", "Phone (optional, +31…)", "Telefon (optional, +49…)", "Téléphone (facultatif, +33…)"), "tel", false, "tel")}{intent === "offer" && field("amount", `${t("Bod in", "Offer in", "Angebot in", "Offre en")} ${currency}`, "number", true)}</div>
        {intent === "viewing" && <><div className="seller-fields">{field("preferred_date", t("Gewenste datum", "Preferred date", "Wunschdatum", "Date souhaitée"), "date", true)}{field("preferred_time", t("Gewenste tijd (optioneel)", "Preferred time (optional)", "Wunschzeit (optional)", "Heure souhaitée (facultatif)"), "time")}</div><p className="ym-hint">{t("Dit is een aanvraag. De makelaar bevestigt de beschikbaarheid en afspraak afzonderlijk.", "This is a request. The broker confirms availability and the appointment separately.", "Dies ist eine Anfrage. Der Makler bestätigt Verfügbarkeit und Termin separat.", "Ceci est une demande. Le courtier confirme séparément la disponibilité et le rendez-vous.")}</p></>}
        <label>{intent === "viewing" ? t("Gewenste datum en bericht", "Preferred date and message", "Wunschtermin und Nachricht", "Date souhaitée et message") : t("Bericht", "Message", "Nachricht", "Message")}<textarea maxLength={intent === "viewing" ? 3800 : 4000} minLength={intent === "offer" ? undefined : 2} required={intent !== "offer"} value={values.message ?? ""} onChange={event => save({ ...values, message: event.target.value })} /></label>
        {intent === "offer" && <label>{t("Voorwaarden (optioneel)", "Conditions (optional)", "Bedingungen (optional)", "Conditions (facultatif)")}<textarea maxLength={2000} value={values.conditions ?? ""} onChange={event => save({ ...values, conditions: event.target.value })} /></label>}
        <p className="ym-hint">{t("Geen account nodig: je ontvangt een bevestiging per e-mail en de makelaar neemt persoonlijk contact op. Een bod wordt pas bindend na de vereiste afspraken en goedkeuringen.", "No account needed: you receive a confirmation by email and the broker contacts you personally. An offer only becomes binding after the required agreements and approvals.", "Kein Konto nötig: Sie erhalten eine Bestätigung per E-Mail und der Makler meldet sich persönlich. Ein Angebot wird erst nach den erforderlichen Vereinbarungen und Freigaben verbindlich.", "Aucun compte requis : vous recevez une confirmation par e-mail et le courtier vous contacte personnellement. Une offre ne devient contraignante qu’après les accords et validations requis.")}</p><button disabled={busy}>{busy ? t("Opslaan…", "Saving…", "Wird gespeichert…", "Enregistrement…") : t("Versturen", "Send", "Senden", "Envoyer")}</button>
      </fieldset></form>{error && <p className="seller-error" role="alert">{error}</p>}
    </div>}
  </section>;
  if (!asDialog) return content;
  return <dialog ref={dialog} className="ym-enquiry-dialog" aria-label={t("Reageren op dit jacht", "Respond to this yacht", "Auf diese Yacht reagieren", "Répondre à cette annonce")} onClose={closeDialog} onClick={event => { if (event.target === event.currentTarget) closeDialog(); }}>
    <button type="button" className="ym-icon-button ym-enquiry-close" onClick={closeDialog} aria-label={t("Sluiten", "Close", "Schließen", "Fermer")}><X size={18} aria-hidden="true" /></button>
    {content}
  </dialog>;
}
