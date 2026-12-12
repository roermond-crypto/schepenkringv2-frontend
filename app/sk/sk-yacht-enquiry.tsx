"use client";

import { Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { consentedAttribution, videoPlaybackFor } from "../analytics-tracking";
import type { Locale } from "../i18n";
import { Area, ConsentAndTrap, Field, Receipt, commonChecks, e164, focusFirstError, formCopy, today, useSkSubmit, type Errors } from "./sk-form-kit";

type Intent = "question" | "viewing";
const copy = {
  nl: { tabs: "Kies uw aanvraag", question: "Vraag stellen", viewing: "Bezichtiging aanvragen", legendQ: "Stel uw vraag over {boat}", legendV: "Vraag een bezichtiging aan van {boat}", name: "Naam", email: "E-mailadres", phone: "Telefoon", message: "Bericht", date: "Gewenste datum", time: "Gewenste tijd", timeHint: "Lokale tijd bij de boot", viewingNote: "Dit is een verzoek, geen afspraak. De makelaar neemt contact op om een moment voor te stellen en bevestigt de bezichtiging pas daarna.", send: "Versturen",
    sentQ: "Uw vraag is ontvangen", sentV: "Uw bezichtigingsverzoek is ontvangen", bodyQ: "Uw vraag over {boat} is vastgelegd bij de makelaar van deze boot. De makelaar neemt persoonlijk contact met u op.", bodyV: "Uw verzoek voor {boat} is vastgelegd. Er is nog geen afspraak gemaakt: de makelaar neemt contact met u op om een moment af te stemmen en te bevestigen.", queued: "Een ontvangstbevestiging naar {email} staat klaar voor verzending; die kan enkele minuten duren. Niets ontvangen? Kijk ook in uw spammap.", noAccount: "U heeft hiervoor geen account nodig." },
  en: { tabs: "Choose your request", question: "Ask a question", viewing: "Request a viewing", legendQ: "Ask your question about {boat}", legendV: "Request a viewing of {boat}", name: "Name", email: "Email address", phone: "Phone", message: "Message", date: "Preferred date", time: "Preferred time", timeHint: "Local time at the boat", viewingNote: "This is a request, not an appointment. The broker will contact you to suggest a time and only then confirms the viewing.", send: "Send",
    sentQ: "Your question has been received", sentV: "Your viewing request has been received", bodyQ: "Your question about {boat} has been recorded with this boat’s broker. The broker will contact you personally.", bodyV: "Your request for {boat} has been recorded. No appointment has been made yet: the broker will contact you to agree and confirm a time.", queued: "A receipt to {email} has been queued for sending; it can take a few minutes. Nothing received? Please check your spam folder.", noAccount: "You do not need an account for this." },
  de: { tabs: "Anfrage wählen", question: "Frage stellen", viewing: "Besichtigung anfragen", legendQ: "Ihre Frage zu {boat}", legendV: "Besichtigung von {boat} anfragen", name: "Name", email: "E-Mail-Adresse", phone: "Telefon", message: "Nachricht", date: "Wunschdatum", time: "Wunschzeit", timeHint: "Ortszeit beim Boot", viewingNote: "Dies ist eine Anfrage, kein Termin. Der Makler meldet sich, um einen Termin vorzuschlagen, und bestätigt die Besichtigung erst danach.", send: "Senden",
    sentQ: "Ihre Frage ist eingegangen", sentV: "Ihre Besichtigungsanfrage ist eingegangen", bodyQ: "Ihre Frage zu {boat} wurde beim Makler dieses Bootes erfasst. Der Makler meldet sich persönlich bei Ihnen.", bodyV: "Ihre Anfrage für {boat} wurde erfasst. Ein Termin ist noch nicht vereinbart: Der Makler meldet sich, um einen Termin abzustimmen und zu bestätigen.", queued: "Eine Eingangsbestätigung an {email} steht zum Versand bereit; das kann einige Minuten dauern. Nichts erhalten? Sehen Sie bitte auch im Spam-Ordner nach.", noAccount: "Sie benötigen dafür kein Konto." },
  fr: { tabs: "Choisissez votre demande", question: "Poser une question", viewing: "Demander une visite", legendQ: "Votre question sur {boat}", legendV: "Demander une visite de {boat}", name: "Nom", email: "Adresse e-mail", phone: "Téléphone", message: "Message", date: "Date souhaitée", time: "Heure souhaitée", timeHint: "Heure locale du bateau", viewingNote: "Il s’agit d’une demande, pas d’un rendez-vous. Le courtier vous contactera pour proposer un moment et ne confirmera la visite qu’ensuite.", send: "Envoyer",
    sentQ: "Votre question a bien été reçue", sentV: "Votre demande de visite a bien été reçue", bodyQ: "Votre question sur {boat} a été enregistrée auprès du courtier de ce bateau. Le courtier vous contactera personnellement.", bodyV: "Votre demande pour {boat} a été enregistrée. Aucun rendez-vous n’est encore fixé : le courtier vous contactera pour convenir d’un moment et le confirmer.", queued: "Un accusé de réception à {email} est en file d’envoi ; cela peut prendre quelques minutes. Rien reçu ? Vérifiez aussi vos courriers indésirables.", noAccount: "Aucun compte n’est nécessaire." },
} as const;
const HASH: Record<string, Intent> = { "#vraag": "question", "#bezichtiging": "viewing" };

/**
 * Question or viewing request for one yacht → POST /public/listings/{slug}/inquiries with type question|viewing (guest
 * session + CSRF + Idempotency-Key). The case is routed by the API from the yacht (its office/broker); a viewing request
 * never reserves a slot.
 */
export function SkYachtEnquiry({ slug, listingId, boat, locale }: { slug: string; listingId: string; boat: string; locale: Locale }) {
  const c = copy[locale];
  const f = formCopy[locale];
  const form = useRef<HTMLFormElement>(null);
  const [intent, setIntent] = useState<Intent>("question");
  const [sent, setSent] = useState<{ intent: Intent; email: string; reference?: string | null; queued: boolean }>();
  const { busy, errors, setErrors, problem, setProblem, send } = useSkSubmit(`inquiry:${slug}:${intent}`, locale, field => ({ email: f.email, message: f.message, preferred_date: f.date, preferred_time: f.time } as Record<string, string | undefined>)[field]);
  useEffect(() => {
    const follow = () => { const next = HASH[window.location.hash]; if (next) { setIntent(next); setErrors({}); setProblem(""); } };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [setErrors, setProblem]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (key: string) => String(values.get(key) ?? "").trim();
    const found: Errors = commonChecks(values, locale);
    if (text("message").length < 2) found.message = text("message") ? f.message : f.required;
    if (intent === "viewing") {
      if (!text("preferred_date")) found.preferred_date = f.required;
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(text("preferred_date")) || text("preferred_date") < today()) found.preferred_date = f.date;
      if (text("preferred_time") && !/^([01]\d|2[0-3]):[0-5]\d$/.test(text("preferred_time"))) found.preferred_time = f.time;
    }
    if (Object.keys(found).length) { setErrors(found); setProblem(f.fix); focusFirstError(form.current); return; }
    const body: Record<string, unknown> = { type: intent, email: text("email"), name: text("name"), phone: e164(text("phone"), locale), message: text("message").slice(0, 4000), locale };
    if (intent === "viewing") { body.preferred_date = text("preferred_date"); if (text("preferred_time")) body.preferred_time = text("preferred_time"); }
    const attribution = consentedAttribution();
    if (attribution) body.attribution = attribution;
    const playback = videoPlaybackFor(slug);
    if (playback) body.video_playback_id = playback;
    const data = await send<{ email_confirmation?: string; reference?: string | null }>(`/public/listings/${encodeURIComponent(slug)}/inquiries`, body, { cta: intent === "viewing" ? "viewing_request_form" : "yacht_question_form", listing: listingId });
    if (data) setSent({ intent, email: text("email").toLowerCase(), reference: data.reference, queued: data.email_confirmation === "queued" });
  }

  if (sent) return <div id="reageren"><Receipt title={sent.intent === "viewing" ? c.sentV : c.sentQ}>
    <p>{(sent.intent === "viewing" ? c.bodyV : c.bodyQ).replace("{boat}", boat)}</p>
    {sent.reference && <p>{f.reference}: <strong>{sent.reference}</strong></p>}
    {sent.queued && <p className="sk-muted">{c.queued.replace("{email}", sent.email)}</p>}
    <p className="sk-muted">{c.noAccount}</p>
  </Receipt></div>;
  return <form ref={form} id="reageren" className="sk-form" onSubmit={submit} noValidate aria-busy={busy}>
    <div className="sk-tabs" role="group" aria-label={c.tabs}>
      {(["question", "viewing"] as Intent[]).map(type => <button key={type} type="button" aria-pressed={intent === type} disabled={busy} onClick={() => { setIntent(type); setErrors({}); setProblem(""); }}>{type === "viewing" ? c.viewing : c.question}</button>)}
    </div>
    <fieldset disabled={busy}>
      <legend className="sk-h3">{(intent === "viewing" ? c.legendV : c.legendQ).replace("{boat}", boat)}</legend>
      <div className="sk-form-row">
        <Field name="name" label={c.name} error={errors.name} required maxLength={200} autoComplete="name" />
        <Field name="email" label={c.email} error={errors.email} type="email" required maxLength={254} autoComplete="email" />
      </div>
      <Field name="phone" label={c.phone} optional={f.optional} error={errors.phone} type="tel" maxLength={40} autoComplete="tel" />
      {intent === "viewing" && <>
        <div className="sk-form-row">
          <Field name="preferred_date" label={c.date} error={errors.preferred_date} type="date" required min={today()} />
          <Field name="preferred_time" label={c.time} optional={f.optional} hint={c.timeHint} error={errors.preferred_time} type="time" />
        </div>
        <p className="sk-note">{c.viewingNote}</p>
      </>}
      <Area name="message" label={c.message} error={errors.message} required minLength={2} maxLength={4000} rows={5} />
      <ConsentAndTrap locale={locale} error={errors.consent} />
      {problem && <p role="alert" className="sk-form-error">{problem}</p>}
      <div className="sk-form-foot"><span /><button className="sk-btn sk-btn-red" disabled={busy}>{busy ? f.busy : c.send}<Send size={16} aria-hidden="true" /></button></div>
    </fieldset>
  </form>;
}
