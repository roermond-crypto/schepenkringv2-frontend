"use client";

import { Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { Locale } from "../i18n";
import { skLocations } from "./sk-data";
import { Area, Choice, ConsentAndTrap, Field, Receipt, commonChecks, e164, focusFirstError, formCopy, useSkSubmit, type Errors } from "./sk-form-kit";

const copy = {
  nl: { title: "Stuur ons een bericht", officeTitle: "Stuur {office} een bericht", name: "Naam", email: "E-mailadres", phone: "Telefoon", branch: "Vestiging", any: "Geen voorkeur", topic: "Onderwerp", topics: ["Boot kopen", "Boot verkopen", "Taxatie", "Ligplaats", "Overig"], message: "Uw bericht", send: "Verstuur bericht",
    sentTitle: "Uw bericht is ontvangen", sent: "Uw bericht staat in ons systeem klaar voor {to}. Een medewerker beantwoordt het via {email}.", team: "ons team", queued: "Een ontvangstbevestiging naar {email} staat klaar voor verzending; dat kan enkele minuten duren. Niets ontvangen? Kijk ook in uw spammap. Heeft u haast? Bel ons dan gerust.", officeLine: "Vestiging",
    unbound: "Deze vestiging is nog niet rechtstreeks aan ons berichtensysteem gekoppeld. Uw bericht gaat naar ons centrale team, dat het doorstuurt naar {office}. Wilt u de vestiging direct spreken? Bel dan gerust.", unboundSent: "Uw bericht is bij ons centrale team binnengekomen en is niet rechtstreeks bij {office} afgeleverd. Het team stuurt het door; een medewerker beantwoordt het via {email}.", officeUnavailable: "Deze vestiging kan op dit moment geen berichten via de website ontvangen. Kies een andere vestiging of geen voorkeur, of bel ons." },
  en: { title: "Send us a message", officeTitle: "Send {office} a message", name: "Name", email: "Email address", phone: "Phone", branch: "Location", any: "No preference", topic: "Subject", topics: ["Buying a boat", "Selling a boat", "Valuation", "Berth", "Other"], message: "Your message", send: "Send message",
    sentTitle: "Your message has been received", sent: "Your message is in our system, ready for {to}. A member of staff will reply to {email}.", team: "our team", queued: "A receipt to {email} has been queued for sending; it can take a few minutes. Nothing received? Please check your spam folder. In a hurry? Feel free to call us.", officeLine: "Location",
    unbound: "This location is not yet connected directly to our messaging system. Your message goes to our central team, who will forward it to {office}. Want to speak to the location directly? Feel free to call.", unboundSent: "Your message has reached our central team; it was not delivered directly to {office}. The team will forward it, and a member of staff will reply to {email}.", officeUnavailable: "This location cannot receive messages through the website right now. Choose another location or no preference, or call us." },
  de: { title: "Schreiben Sie uns", officeTitle: "Schreiben Sie {office}", name: "Name", email: "E-Mail-Adresse", phone: "Telefon", branch: "Standort", any: "Keine Präferenz", topic: "Betreff", topics: ["Boot kaufen", "Boot verkaufen", "Wertgutachten", "Liegeplatz", "Sonstiges"], message: "Ihre Nachricht", send: "Nachricht senden",
    sentTitle: "Ihre Nachricht ist eingegangen", sent: "Ihre Nachricht liegt in unserem System für {to} bereit. Ein Mitarbeiter antwortet an {email}.", team: "unser Team", queued: "Eine Eingangsbestätigung an {email} steht zum Versand bereit; das kann einige Minuten dauern. Nichts erhalten? Sehen Sie bitte auch im Spam-Ordner nach. Eilt es? Rufen Sie uns gern an.", officeLine: "Standort",
    unbound: "Dieser Standort ist noch nicht direkt mit unserem Nachrichtensystem verbunden. Ihre Nachricht geht an unser zentrales Team, das sie an {office} weiterleitet. Möchten Sie den Standort direkt sprechen? Rufen Sie gern an.", unboundSent: "Ihre Nachricht ist bei unserem zentralen Team eingegangen und wurde nicht direkt an {office} zugestellt. Das Team leitet sie weiter; ein Mitarbeiter antwortet an {email}.", officeUnavailable: "Dieser Standort kann derzeit keine Nachrichten über die Website empfangen. Wählen Sie einen anderen Standort oder keine Präferenz, oder rufen Sie uns an." },
  fr: { title: "Envoyez-nous un message", officeTitle: "Écrire à {office}", name: "Nom", email: "Adresse e-mail", phone: "Téléphone", branch: "Agence", any: "Pas de préférence", topic: "Objet", topics: ["Acheter un bateau", "Vendre un bateau", "Estimation", "Anneau", "Autre"], message: "Votre message", send: "Envoyer le message",
    sentTitle: "Votre message a bien été reçu", sent: "Votre message est enregistré dans notre système pour {to}. Un collaborateur vous répondra à {email}.", team: "notre équipe", queued: "Un accusé de réception à {email} est en file d’envoi ; cela peut prendre quelques minutes. Rien reçu ? Vérifiez aussi vos courriers indésirables. Pressé ? N’hésitez pas à nous appeler.", officeLine: "Agence",
    unbound: "Cette agence n’est pas encore reliée directement à notre messagerie. Votre message est transmis à notre équipe centrale, qui le fera suivre à {office}. Vous souhaitez parler directement à l’agence ? N’hésitez pas à l’appeler.", unboundSent: "Votre message est arrivé auprès de notre équipe centrale ; il n’a pas été remis directement à {office}. L’équipe le fera suivre et un collaborateur vous répondra à {email}.", officeUnavailable: "Cette agence ne peut pas recevoir de messages via le site pour le moment. Choisissez une autre agence ou aucune préférence, ou appelez-nous." },
} as const;

export type FormOffice = { slug: string; name: string; id?: string };

/** An office can receive routed mail only through a real location id (ULID) from its public office profile. */
const routable = (office?: FormOffice): office is FormOffice & { id: string } => !!office?.id && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(office.id);

/**
 * General and office-specific enquiry → POST /public/contact (guest session + CSRF + Idempotency-Key). `location_id` routes
 * the thread to the office's inbox when the office has a public profile (id); the API rejects an unknown or inactive office
 * (422), and the response must confirm the same office. Without a valid id the
 * form says up front, and in the receipt, that the central team receives and forwards the message; the office then only
 * travels in the subject, first message line and page_url for triage. `send_confirmation` queues the API's fixed receipt e-mail.
 */
export function SkContactForm({ locale, office, offices = skLocations }: { locale: Locale; office?: string; offices?: FormOffice[] }) {
  const c = copy[locale];
  const f = formCopy[locale];
  const fixed = office ? offices.find(item => item.slug === office) : undefined;
  const form = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState<{ email: string; office?: string; routed: boolean }>();
  const fixedRoutable = routable(fixed);
  const fieldText = (field: string) => ({ email: f.email, phone: undefined, message: f.message, name: f.invalid, branch: c.officeUnavailable } as Record<string, string | undefined>)[field];
  const { busy, errors, setErrors, problem, setProblem, send } = useSkSubmit("contact:" + (office ?? "general"), locale, fieldText, { location_id: "branch", office: "branch" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (key: string) => String(values.get(key) ?? "").trim();
    const found: Errors = commonChecks(values, locale);
    if (text("message").length < 2) found.message = text("message") ? f.message : f.required;
    if (Object.keys(found).length) { setErrors(found); setProblem(f.fix); focusFirstError(form.current); return; }
    const branch = fixed ?? offices.find(item => item.slug === text("branch"));
    const topic = text("topic");
    const message = [branch ? `${c.officeLine}: ${branch.name}` : "", text("message")].filter(Boolean).join("\n\n").slice(0, 4000);
    const path = window.location.pathname + (branch && !fixed ? `?vestiging=${branch.slug}` : "");
    const routed = routable(branch);
    const data = await send<{ delivery?: string; routed_office?: { location_id: string } | null }>("/public/contact", {
      name: text("name"), email: text("email"), phone: e164(text("phone"), locale), message, locale, website: text("website"),
      subject: [topic, branch?.name].filter(Boolean).join(" · ").slice(0, 200), page_url: path.slice(0, 500),
      ...(routed ? { location_id: branch.id, office: branch.id } : {}), send_confirmation: true,
    }, { cta: routed ? "office_contact_form" : "contact_form" });
    if (data) setSent({ email: text("email").toLowerCase(), office: branch?.name, routed: routed && data.delivery === "office" && data.routed_office?.location_id === branch.id });
  }

  if (sent) return <Receipt title={c.sentTitle}>
    <p>{sent.routed && sent.office ? c.sent.replace("{to}", sent.office).replace("{email}", sent.email)
      : sent.office ? c.unboundSent.replace("{office}", sent.office).replace("{email}", sent.email)
      : c.sent.replace("{to}", c.team).replace("{email}", sent.email)}</p>
  </Receipt>;
  return <form ref={form} className="sk-form" onSubmit={submit} noValidate aria-busy={busy}>
    <h2 className="sk-h3">{fixedRoutable ? c.officeTitle.replace("{office}", fixed.name) : c.title}</h2>
    {fixed && !fixedRoutable && <p className="sk-muted" data-testid="sk-office-unbound">{c.unbound.replace("{office}", fixed.name)}</p>}
    <div className="sk-form-row">
      <Field name="name" label={c.name} error={errors.name} required maxLength={200} autoComplete="name" />
      <Field name="email" label={c.email} error={errors.email} type="email" required maxLength={254} autoComplete="email" />
    </div>
    <div className="sk-form-row">
      <Field name="phone" label={c.phone} optional={f.optional} error={errors.phone} type="tel" maxLength={40} autoComplete="tel" />
      <Choice name="topic" label={c.topic} defaultValue={c.topics[0]}>{c.topics.map(topic => <option key={topic}>{topic}</option>)}</Choice>
    </div>
    {!fixed && <Choice name="branch" label={c.branch} optional={f.optional} error={errors.branch} defaultValue=""><option value="">{c.any}</option>{offices.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</Choice>}
    <Area name="message" label={c.message} error={errors.message} required minLength={2} maxLength={3800} rows={5} />
    <ConsentAndTrap locale={locale} error={errors.consent} />
    {problem && <p role="alert" className="sk-form-error">{fixed && errors.branch ? c.officeUnavailable : problem}</p>}
    <div className="sk-form-foot"><span /><button className="sk-btn sk-btn-red" disabled={busy}>{busy ? f.busy : c.send}<Send size={16} aria-hidden="true" /></button></div>
  </form>;
}
