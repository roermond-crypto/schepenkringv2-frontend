"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Download, FileText, Mail, ShieldCheck } from "lucide-react";
import { api, errorMessage } from "../api-client";
import { attemptKey } from "../quick-start";
import { translate, type Locale } from "../i18n";

const LANGUAGES: Locale[] = ["nl", "en", "de", "fr"];

/**
 * Premium brochure card on the public yacht page. Download stays free and anonymous (no login, name or e-mail);
 * receiving it by e-mail is an optional second action that the visitor chooses themselves.
 */
export function BrochureCard({ slug, title, locale }: { slug: string; title: string; locale: Locale }) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const [language, setLanguage] = useState<Locale>(locale);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ email: string; reference: string }>();
  const lock = useRef(false);
  const href = `/api/v1/public/listings/${encodeURIComponent(slug)}/brochure?locale=${language}&source=yacht_page`;

  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    const body = { email: email.trim(), ...(name.trim() ? { name: name.trim() } : {}), locale: language, source: window.location.pathname };
    try {
      const { data } = await api<{ reference: string; email: string; email_status: string }>(`/public/listings/${encodeURIComponent(slug)}/brochure-requests`, { method: "POST", body, idempotencyKey: attemptKey(`brochure:${slug}`, JSON.stringify(body)) });
      setSent({ email: data.email, reference: data.reference });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }

  return <section className="ym-brochure" aria-labelledby="ym-brochure-title">
    <div className="ym-brochure-head">
      <span className="ym-brochure-doc" aria-hidden="true"><FileText size={22} /><b>PDF</b></span>
      <div>
        <p className="ym-brochure-kicker">{t("Brochure", "Brochure", "Broschüre", "Brochure")}</p>
        <h2 id="ym-brochure-title">{title}</h2>
        <p className="ym-brochure-meta">{t("Foto’s, specificaties, vraagprijs en contact, altijd actueel", "Photos, specifications, price and contact, always up to date", "Fotos, Spezifikationen, Preis und Kontakt, immer aktuell", "Photos, caractéristiques, prix et contact, toujours à jour")}</p>
      </div>
    </div>
    <div className="ym-brochure-langs" role="radiogroup" aria-label={t("Taal van de brochure", "Brochure language", "Sprache der Broschüre", "Langue de la brochure")}>
      {LANGUAGES.map(code => <button key={code} type="button" role="radio" aria-checked={language === code} onClick={() => { setLanguage(code); setSent(undefined); }}>{code.toUpperCase()}</button>)}
    </div>
    <a className="ym-brochure-download" href={href} data-analytics-brochure={slug}><Download size={18} aria-hidden="true" /><span>{t("Brochure downloaden", "Download brochure", "Broschüre herunterladen", "Télécharger la brochure")}</span></a>
    {sent ? <p className="ym-brochure-sent" role="status"><CheckCircle2 size={18} aria-hidden="true" /><span>{t("We sturen de brochure naar", "We are sending the brochure to", "Wir senden die Broschüre an", "Nous envoyons la brochure à")} <strong>{sent.email}</strong>. {t("Je ontvangt hem binnen enkele minuten.", "You will receive it within a few minutes.", "Sie erhalten sie in wenigen Minuten.", "Vous la recevrez dans quelques minutes.")} {t("Referentie", "Reference", "Referenz", "Référence")} <strong>{sent.reference}</strong></span></p>
      : open ? <form className="ym-brochure-form" onSubmit={request}>
        <label><span>{t("E-mailadres", "Email address", "E-Mail-Adresse", "Adresse e-mail")}</span><input type="email" name="brochure_email" required maxLength={254} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label><span>{t("Naam (optioneel)", "Name (optional)", "Name (optional)", "Nom (facultatif)")}</span><input name="brochure_name" maxLength={200} autoComplete="name" value={name} onChange={event => setName(event.target.value)} /></label>
        <button disabled={busy}><Mail size={16} aria-hidden="true" />{busy ? t("Versturen…", "Sending…", "Wird gesendet…", "Envoi…") : t("Stuur mij de brochure", "Send me the brochure", "Broschüre zusenden", "M’envoyer la brochure")}</button>
        {error && <p className="ym-brochure-error" role="alert">{error}</p>}
      </form>
      : <button type="button" className="ym-brochure-email" onClick={() => setOpen(true)}><Mail size={16} aria-hidden="true" />{t("Of ontvang hem per e-mail", "Or receive it by email", "Oder per E-Mail erhalten", "Ou recevez-la par e-mail")}</button>}
    <p className="ym-brochure-note"><ShieldCheck size={14} aria-hidden="true" />{open && !sent ? t("Alleen om deze brochure te sturen en je vragen over dit jacht te beantwoorden. Geen account, geen nieuwsbrief.", "Only to send this brochure and answer your questions about this yacht. No account, no newsletter.", "Nur um diese Broschüre zu senden und Ihre Fragen zu dieser Yacht zu beantworten. Kein Konto, kein Newsletter.", "Uniquement pour envoyer cette brochure et répondre à vos questions sur ce yacht. Pas de compte, pas de newsletter.") : t("Gratis en direct, zonder account of e-mailadres.", "Free and instant, without an account or email address.", "Kostenlos und sofort, ohne Konto oder E-Mail-Adresse.", "Gratuite et immédiate, sans compte ni adresse e-mail.")}</p>
  </section>;
}
