"use client";

/**
 * Building blocks for every authentication page (login, sign-up, verification, invitations,
 * password recovery, MFA). One layout: editorial photo panel + calm form panel.
 */
import Link from "next/link";
import { useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { MailCheck, ShieldCheck } from "lucide-react";
import { LanguagePicker } from "./language-picker";
import { pwaBrand } from "../pwa-brand";
import { navigationCopy } from "../public-navigation";
import { translate, type Locale, type Translation } from "../i18n";
import "../template-auth.css";

/** The photo panel is a 150 px band on phones: there it uses the 720 px rendition generated next to each photo. */
const mobileImage = (image: string) => image.replace(/\.webp$/, "-720.webp");


export type AuthVisual = "login" | "buyer" | "seller" | "security" | "account";

const visuals: Record<AuthVisual, { image: string; kicker: Translation; title: [Translation, Translation]; body: Translation }> = {
  login: {
    image: "/brand/dashboard-yacht.webp",
    kicker: { nl: "Jouw veilige omgeving op het water", en: "Your secure place on the water", de: "Ihr sicherer Ort auf dem Wasser", fr: "Votre espace sécurisé sur l’eau" },
    title: [{ nl: "Alles rond je jacht,", en: "Everything about your yacht,", de: "Alles rund um Ihre Yacht,", fr: "Tout pour votre yacht," }, { nl: "op één plek.", en: "in one place.", de: "an einem Ort.", fr: "en un seul lieu." }],
    body: { nl: "Berichten, bezichtigingen, biedingen en documenten — veilig bij elkaar en altijd up-to-date.", en: "Messages, viewings, offers and documents — kept together securely and always up to date.", de: "Nachrichten, Besichtigungen, Angebote und Dokumente — sicher gebündelt und immer aktuell.", fr: "Messages, visites, offres et documents — réunis en toute sécurité et toujours à jour." },
  },
  buyer: {
    image: "/images/hero-open-water.webp",
    kicker: { nl: "Jouw volgende avontuur begint hier", en: "Your next adventure starts here", de: "Ihr nächstes Abenteuer beginnt hier", fr: "Votre prochaine aventure commence ici" },
    title: [{ nl: "Vind jouw plek", en: "Find your place", de: "Finden Sie Ihren Platz", fr: "Trouvez votre place" }, { nl: "op het water.", en: "on the water.", de: "auf dem Wasser.", fr: "sur l’eau." }],
    body: { nl: "Bewaar je favoriete jachten, plan bezichtigingen en volg je aankoop stap voor stap.", en: "Save your favourite yachts, plan viewings and follow your purchase step by step.", de: "Speichern Sie Lieblingsyachten, planen Sie Besichtigungen und verfolgen Sie Ihren Kauf Schritt für Schritt.", fr: "Enregistrez vos yachts favoris, planifiez des visites et suivez votre achat étape par étape." },
  },
  seller: {
    image: "/images/sell-a-boat.webp",
    kicker: { nl: "Verkopen met begeleiding", en: "Selling with guidance", de: "Verkaufen mit Begleitung", fr: "Vendre accompagné" },
    title: [{ nl: "Jouw jacht,", en: "Your yacht,", de: "Ihre Yacht,", fr: "Votre yacht," }, { nl: "in goede handen.", en: "in good hands.", de: "in guten Händen.", fr: "entre de bonnes mains." }],
    body: { nl: "Van aanmelding tot overdracht: je ziet altijd wat er gebeurt en wat de volgende stap is.", en: "From listing to handover: you always see what is happening and what comes next.", de: "Von der Anmeldung bis zur Übergabe: Sie sehen immer, was passiert und was als Nächstes kommt.", fr: "De l’annonce à la remise : vous savez toujours ce qui se passe et quelle est la prochaine étape." },
  },
  security: {
    image: "/images/hero-harbor.webp",
    kicker: { nl: "Accountbeveiliging", en: "Account security", de: "Kontosicherheit", fr: "Sécurité du compte" },
    title: [{ nl: "Jouw werkruimte,", en: "Your workspace,", de: "Ihr Arbeitsbereich,", fr: "Votre espace de travail," }, { nl: "veilig verbonden.", en: "securely connected.", de: "sicher verbunden.", fr: "connecté en toute sécurité." }],
    body: { nl: "Een extra bevestiging houdt klantgegevens, contracten en betalingen beschermd.", en: "An extra confirmation keeps customer data, contracts and payments protected.", de: "Eine zusätzliche Bestätigung schützt Kundendaten, Verträge und Zahlungen.", fr: "Une confirmation supplémentaire protège les données clients, les contrats et les paiements." },
  },
  account: {
    image: "/images/hero-sailing.webp",
    kicker: { nl: "Jouw account", en: "Your account", de: "Ihr Konto", fr: "Votre compte" },
    title: [{ nl: "Even je gegevens,", en: "Just your details,", de: "Nur Ihre Angaben,", fr: "Juste vos informations," }, { nl: "dan kun je verder.", en: "then you’re on your way.", de: "dann geht es weiter.", fr: "et c’est reparti." }],
    body: { nl: "Je gegevens worden versleuteld verstuurd en alleen gebruikt voor je account.", en: "Your details are sent encrypted and only used for your account.", de: "Ihre Angaben werden verschlüsselt übertragen und nur für Ihr Konto verwendet.", fr: "Vos informations sont chiffrées et utilisées uniquement pour votre compte." },
  },
};

const trust: Translation[] = [
  { nl: "HISWA-contracten", en: "HISWA contracts", de: "HISWA-Verträge", fr: "Contrats HISWA" },
  { nl: "Onafhankelijke derdenrekening", en: "Independent escrow", de: "Unabhängiges Treuhandkonto", fr: "Compte séquestre indépendant" },
  { nl: "NBMS-makelaars", en: "NBMS brokers", de: "NBMS-Makler", fr: "Courtiers NBMS" },
];

/** Split-screen frame for all authentication pages. */
export function AuthLayout({ locale, visual = "login", children }: { locale: Locale; visual?: AuthVisual; children: ReactNode }) {
  const t = (text: Translation) => translate(locale, text);
  const story = visuals[visual];
  return <main className="auth-shell" id="inhoud" lang={locale}>
    <aside className="auth-visual">
      <picture className="auth-photo">
        <source media="(max-width: 820px)" srcSet={mobileImage(story.image)} />
        <img src={story.image} fetchPriority="high" alt="" />
      </picture>
      <Link prefetch={false} className="auth-brand" href={`/${locale}`} aria-label={pwaBrand.name}>{/* eslint-disable-next-line @next/next/no-img-element */}<img className="auth-brand-logo" src="/sk/logo-light-240.webp" srcSet="/sk/logo-light-240.webp 240w, /sk/logo-light-466.webp 466w" sizes="110px" alt={pwaBrand.name} width={233} height={110} /></Link>
      <div className="auth-story">
        <p className="auth-kicker">{t(story.kicker)}</p>
        <h2 className="auth-display">{t(story.title[0])} <AccentLast text={t(story.title[1])} /></h2>
        <p className="auth-story-body">{t(story.body)}</p>
        <ul className="auth-trust">{trust.map(item => <li key={item.en}><ShieldCheck size={15} aria-hidden="true" />{t(item)}</li>)}</ul>
      </div>
    </aside>
    <section className="auth-panel">
      <div className="auth-topbar"><Link prefetch={false} href={`/${locale}`} className="auth-home">← {navigationCopy[locale].home}</Link><LanguagePicker /></div>
      <div className="auth-card">{children}</div>
      <p className="auth-legal"><Link prefetch={false} href={`/${locale}/legal/privacy-policy`}>{navigationCopy[locale].privacy}</Link><span aria-hidden="true">·</span><Link prefetch={false} href={`/${locale}/legal/terms-of-service`}>{navigationCopy[locale].terms}</Link></p>
    </section>
  </main>;
}

/** Italic accent on a single word only (calm, editorial). */
function AccentLast({ text }: { text: string }) {
  const index = text.trimEnd().lastIndexOf(" ");
  return index < 0 ? <em>{text}</em> : <>{text.slice(0, index + 1)}<em>{text.slice(index + 1)}</em></>;
}

/** Page heading inside the auth card. */
export function AuthHeading({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return <header className="auth-heading">{kicker && <p className="auth-eyebrow">{kicker}</p>}<h1 id="auth-title">{title}</h1>{children && <p className="auth-lede">{children}</p>}</header>;
}

/** Labelled input with an optional leading icon and trailing slot. */
export function AuthField({ id, label, icon, hint, trailing, aside, children }: { id: string; label: string; icon?: ReactNode; hint?: ReactNode; trailing?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return <div className="auth-field">
    <div className="auth-label-row"><label htmlFor={id}>{label}</label>{aside}</div>
    <div className="auth-control">{icon && <span className="auth-control-icon" aria-hidden="true">{icon}</span>}{children}{trailing}</div>
    {hint && <p className="auth-hint" id={id + "-hint"}>{hint}</p>}
  </div>;
}

export function AuthAlert({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: ReactNode }) {
  return <div className={`auth-alert auth-alert-${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

/** Six separate digit boxes that behave as one field (paste, autofill and arrow keys work). */
export function CodeInput({ id, value, onChange, length = 6, label, disabled, autoFocus }: { id: string; value: string; onChange: (value: string) => void; length?: number; label: string; disabled?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");
  const focus = (index: number) => refs.current[Math.max(0, Math.min(length - 1, index))]?.focus();
  function put(index: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) { onChange((value.slice(0, index) + value.slice(index + 1)).slice(0, length)); return; }
    // Autofill and Playwright `fill` deliver the whole code into one box.
    const next = (value.slice(0, index) + clean).slice(0, length);
    onChange(next);
    focus(Math.min(length - 1, index + clean.length));
  }
  function key(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) { event.preventDefault(); onChange(value.slice(0, index - 1)); focus(index - 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); focus(index - 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); focus(index + 1); }
  }
  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (text) { event.preventDefault(); onChange(text); focus(text.length - 1); }
  }
  return <fieldset className="auth-code" disabled={disabled}>
    <legend>{label}</legend>
    <div className="auth-code-boxes">
      {digits.map((digit, index) => <input key={index} id={index === 0 ? id : undefined} ref={element => { refs.current[index] = element; }}
        value={digit} inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} pattern="[0-9]*" maxLength={index === 0 ? length : 1}
        aria-label={`${label} ${index + 1}/${length}`} autoFocus={autoFocus && index === 0}
        onChange={event => put(index, event.target.value)} onKeyDown={event => key(index, event)} onPaste={paste} onFocus={event => event.target.select()} />)}
    </div>
  </fieldset>;
}

/** "Check your email" confirmation, used after sign-up, recovery and passwordless requests. */
export function CheckEmail({ locale, email, children, onBack }: { locale: Locale; email?: string; children?: ReactNode; onBack?: () => void }) {
  const t = (text: Translation) => translate(locale, text);
  return <div className="auth-check-email">
    <span className="auth-check-icon" aria-hidden="true"><MailCheck size={28} /></span>
    <AuthHeading title={t({ nl: "Controleer je e-mail", en: "Check your email", de: "Prüfen Sie Ihre E-Mails", fr: "Consultez vos e-mails" })}>
      {email ? <>{t({ nl: "We hebben een bericht gestuurd naar", en: "We sent a message to", de: "Wir haben eine Nachricht gesendet an", fr: "Nous avons envoyé un message à" })} <strong>{email}</strong>.</> : t({ nl: "We hebben je een bericht gestuurd.", en: "We sent you a message.", de: "Wir haben Ihnen eine Nachricht gesendet.", fr: "Nous vous avons envoyé un message." })}
    </AuthHeading>
    <ol className="auth-steps">
      <li>{t({ nl: "Open de e-mail van Schepenkring (kijk ook in je spam).", en: "Open the email from Schepenkring (check your spam too).", de: "Öffnen Sie die E-Mail von Schepenkring (auch im Spam-Ordner).", fr: "Ouvrez l’e-mail de Schepenkring (vérifiez aussi vos spams)." })}</li>
      <li>{t({ nl: "Vul de code hieronder in of klik op de link.", en: "Enter the code below or click the link.", de: "Geben Sie den Code unten ein oder klicken Sie auf den Link.", fr: "Saisissez le code ci-dessous ou cliquez sur le lien." })}</li>
      <li>{t({ nl: "De code is kort geldig en werkt maar één keer.", en: "The code is valid for a short time and works only once.", de: "Der Code ist kurz gültig und funktioniert nur einmal.", fr: "Le code est valable peu de temps et ne fonctionne qu’une fois." })}</li>
    </ol>
    {children}
    {onBack && <button type="button" className="auth-link-button" onClick={onBack}>{t({ nl: "Ander e-mailadres gebruiken", en: "Use a different email address", de: "Andere E-Mail-Adresse verwenden", fr: "Utiliser une autre adresse e-mail" })}</button>}
  </div>;
}

/** Turns API errors for links and codes into plain language. */
export function codeErrorText(locale: Locale, code: string | undefined, fallback: string) {
  const t = (text: Translation) => translate(locale, text);
  if (!code) return fallback;
  if (/EXPIRED/i.test(code)) return t({ nl: "Deze link is verlopen of al gebruikt. Elke link werkt één keer en is kort geldig — vraag hieronder een nieuwe aan.", en: "This link has expired or was already used. Each link works once for a short time — request a new one below.", de: "Dieser Link ist abgelaufen oder wurde bereits verwendet. Jeder Link funktioniert nur einmal und kurz — fordern Sie unten einen neuen an.", fr: "Ce lien a expiré ou a déjà été utilisé. Chaque lien ne fonctionne qu’une fois et peu de temps — demandez-en un nouveau ci-dessous." });
  if (/(USED|CONSUMED|REDEEMED|REPLAY)/i.test(code)) return t({ nl: "Deze code of link is al gebruikt. Vraag een nieuwe aan als je opnieuw wilt inloggen.", en: "This code or link has already been used. Request a new one to sign in again.", de: "Dieser Code oder Link wurde bereits verwendet. Fordern Sie einen neuen an.", fr: "Ce code ou ce lien a déjà été utilisé. Demandez-en un nouveau." });
  if (/LINK_INVALID/i.test(code)) return t({ nl: "Deze link is niet geldig. Gebruik de nieuwste e-mail of vraag een nieuwe link aan.", en: "This link is not valid. Use the latest email or request a new link.", de: "Dieser Link ist ungültig. Verwenden Sie die neueste E-Mail oder fordern Sie einen neuen Link an.", fr: "Ce lien n’est pas valide. Utilisez le dernier e-mail ou demandez un nouveau lien." });
  if (/(INVALID|MISMATCH|NOT_FOUND)/i.test(code)) return t({ nl: "Deze code klopt niet, is verlopen of is al gebruikt. Controleer de cijfers of vraag een nieuwe code aan.", en: "This code is incorrect, expired or already used. Check the digits or request a new code.", de: "Dieser Code ist falsch, abgelaufen oder bereits verwendet. Prüfen Sie die Ziffern oder fordern Sie einen neuen an.", fr: "Ce code est incorrect, expiré ou déjà utilisé. Vérifiez les chiffres ou demandez un nouveau code." });
  if (/(RATE|THROTTLE|TOO_MANY)/i.test(code)) return t({ nl: "Te veel pogingen. Wacht een minuut en probeer het opnieuw.", en: "Too many attempts. Wait a minute and try again.", de: "Zu viele Versuche. Warten Sie eine Minute und versuchen Sie es erneut.", fr: "Trop de tentatives. Patientez une minute et réessayez." });
  return fallback;
}
