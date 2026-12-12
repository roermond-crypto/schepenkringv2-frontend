"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, Clock3, FileCheck2, Heart, Inbox, LifeBuoy, Mail, ReceiptText, Sailboat, Search, ShieldCheck, UserRound } from "lucide-react";
import { useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { UpcomingSchedule } from "./viewing-flow";
import { Card, Skeleton, StatusBadge } from "./ui";
import { translate, type Locale, type Translation } from "../i18n";
import "../customer-home.css";

type StepState = "done" | "current" | "review" | "todo" | "unavailable";
type Step = { key: string; icon: ReactNode; title: Translation; body: Translation; state: StepState; href?: string; action?: Translation };
type KycStatus = { role_key: string; status: string; available_form_id?: string; submission_id: string | null; expires_at: string | null };

const kycText: Record<string, Translation> = {
  not_started: { nl: "Nog niet gestart", en: "Not started", de: "Nicht begonnen", fr: "Pas commencée" },
  draft: { nl: "Concept opgeslagen", en: "Draft saved", de: "Entwurf gespeichert", fr: "Brouillon enregistré" },
  in_progress: { nl: "Bezig", en: "In progress", de: "In Bearbeitung", fr: "En cours" },
  submitted: { nl: "Ingediend — wacht op beoordeling", en: "Submitted — awaiting review", de: "Eingereicht — wartet auf Prüfung", fr: "Soumise — en attente d’examen" },
  under_review: { nl: "In beoordeling", en: "Under review", de: "In Prüfung", fr: "En cours d’examen" },
  needs_correction: { nl: "Aanvulling gevraagd", en: "Correction requested", de: "Ergänzung angefordert", fr: "Correction demandée" },
  approved: { nl: "Geverifieerd", en: "Verified", de: "Verifiziert", fr: "Vérifiée" },
  rejected: { nl: "Afgewezen", en: "Rejected", de: "Abgelehnt", fr: "Refusée" },
  expired: { nl: "Verlopen — opnieuw verifiëren", en: "Expired — verify again", de: "Abgelaufen — erneut prüfen", fr: "Expirée — à renouveler" },
};

function greeting(locale: Locale) {
  const hour = new Date().getHours();
  const part = hour < 12 ? 0 : hour < 18 ? 1 : 2;
  return translate(locale, [
    { nl: "Goedemorgen", en: "Good morning", de: "Guten Morgen", fr: "Bonjour" },
    { nl: "Goedemiddag", en: "Good afternoon", de: "Guten Tag", fr: "Bon après-midi" },
    { nl: "Goedenavond", en: "Good evening", de: "Guten Abend", fr: "Bonsoir" },
  ][part]);
}

function count(result: { data: unknown } | undefined) {
  return Array.isArray(result?.data) ? result.data.length : undefined;
}

/** Personal home for buyers and sellers: where they stand, what to do next, and why. */
export function CustomerHome({ locale, role, onboarding }: { locale: Locale; role: "buyer" | "seller"; onboarding?: ReactNode }) {
  const { account } = useSession();
  const t = (text: Translation) => translate(locale, text);
  const can = (permission: string) => account.capabilities.includes(permission);
  const home = `/${locale}/dashboard`;
  const kyc = useApi<KycStatus>(can("kyc.status.view") ? "/kyc/status?role=" + role : null);
  const favorites = useApi<unknown[]>(role === "buyer" ? "/favorites" : null);
  const searches = useApi<unknown[]>(role === "buyer" ? "/saved-searches" : null);
  const yachts = useApi<unknown[]>(role === "seller" && can("yachts.view") ? "/yachts?limit=5" : null);
  const cases = useApi<unknown[]>(can("cases.view") ? "/cases?limit=5" : null);
  const conversations = useApi<unknown[]>(can("conversations.read") ? "/conversations?limit=5" : null);

  const readiness = account.readiness[role];
  const full = readiness?.mode === "full";
  const kycStatus = kyc.result?.data.status;
  const kycAvailable = !!kyc.result?.data.submission_id || !!kyc.result?.data.available_form_id;
  const loading = (can("kyc.status.view") && !kyc.result && !kyc.error);

  const identityState: StepState = kycStatus === "approved" ? "done"
    : kycStatus === "submitted" || kycStatus === "under_review" ? "review"
    : kycStatus === "needs_correction" || kycStatus === "expired" || kycStatus === "rejected" ? "current"
    : kycAvailable ? "todo" : "unavailable";
  const saved = (count(favorites.result) ?? 0) + (count(searches.result) ?? 0);
  const contacted = (count(cases.result) ?? 0) + (count(conversations.result) ?? 0);
  const listed = count(yachts.result) ?? 0;

  const steps: Step[] = [
    { key: "account", icon: <UserRound size={17} />, state: "done",
      title: { nl: "Account aangemaakt", en: "Account created", de: "Konto erstellt", fr: "Compte créé" },
      body: { nl: "Je persoonlijke omgeving staat klaar.", en: "Your personal space is ready.", de: "Ihr persönlicher Bereich ist bereit.", fr: "Votre espace personnel est prêt." } },
    { key: "email", icon: <Mail size={17} />, state: account.email_verified ? "done" : "todo", href: `/${locale}/verify-email?email=${encodeURIComponent(account.email)}`,
      title: { nl: "E-mailadres bevestigen", en: "Confirm your email", de: "E-Mail-Adresse bestätigen", fr: "Confirmer votre e-mail" },
      body: { nl: "Zo weten we zeker dat berichten over je jacht bij jou aankomen.", en: "So messages about your yacht reach you.", de: "Damit Nachrichten zu Ihrer Yacht bei Ihnen ankommen.", fr: "Pour que les messages concernant votre yacht vous parviennent." },
      action: { nl: "Bevestigen", en: "Confirm", de: "Bestätigen", fr: "Confirmer" } },
    { key: "identity", icon: <ShieldCheck size={17} />, state: identityState, href: `${home}/kyc`,
      title: role === "seller" ? { nl: "Identiteit en eigendom verifiëren", en: "Verify identity and ownership", de: "Identität und Eigentum prüfen", fr: "Vérifier identité et propriété" } : { nl: "Identiteit verifiëren", en: "Verify your identity", de: "Identität prüfen", fr: "Vérifier votre identité" },
      body: identityState === "unavailable"
        ? { nl: "Je makelaar zet deze stap voor je klaar. Je krijgt bericht zodra je kunt beginnen.", en: "Your broker prepares this step for you. You’ll be notified when you can start.", de: "Ihr Makler bereitet diesen Schritt vor. Sie werden benachrichtigt, sobald Sie beginnen können.", fr: "Votre courtier prépare cette étape. Vous serez prévenu dès que vous pourrez commencer." }
        : { nl: "Wettelijk verplicht bij de aan- of verkoop van een jacht. Je gegevens blijven privé.", en: "Legally required when buying or selling a yacht. Your details stay private.", de: "Beim Kauf oder Verkauf einer Yacht gesetzlich vorgeschrieben. Ihre Daten bleiben privat.", fr: "Obligatoire légalement pour l’achat ou la vente d’un yacht. Vos données restent privées." },
      action: identityState === "current" ? { nl: "Aanvullen", en: "Update", de: "Ergänzen", fr: "Compléter" } : { nl: "Starten", en: "Start", de: "Starten", fr: "Commencer" } },
    ...(role === "buyer" ? [
      { key: "save", icon: <Heart size={17} />, state: saved > 0 ? "done" : "todo", href: `/${locale}/yachts`,
        title: { nl: "Bewaar een jacht of zoekopdracht", en: "Save a yacht or search", de: "Yacht oder Suche speichern", fr: "Enregistrer un yacht ou une recherche" },
        body: { nl: "Je krijgt bericht bij prijswijzigingen en nieuwe jachten die passen.", en: "Get notified about price changes and matching new yachts.", de: "Sie erhalten Hinweise zu Preisänderungen und passenden neuen Yachten.", fr: "Soyez averti des baisses de prix et des nouveaux yachts correspondants." },
        action: { nl: "Aanbod bekijken", en: "Browse yachts", de: "Angebot ansehen", fr: "Voir les yachts" } },
      { key: "contact", icon: <CalendarDays size={17} />, state: contacted > 0 ? "done" : "todo", href: `/${locale}/yachts`,
        title: { nl: "Stel een vraag of plan een bezichtiging", en: "Ask a question or plan a viewing", de: "Frage stellen oder Besichtigung planen", fr: "Poser une question ou planifier une visite" },
        body: { nl: "Doe dit vanaf de pagina van een jacht. Je gesprekken verschijnen hier.", en: "Do this from a yacht’s page. Your conversations appear here.", de: "Das geht auf der Seite einer Yacht. Ihre Gespräche erscheinen hier.", fr: "Faites-le depuis la page d’un yacht. Vos échanges apparaissent ici." },
        action: { nl: "Jacht kiezen", en: "Choose a yacht", de: "Yacht wählen", fr: "Choisir un yacht" } },
    ] satisfies Step[] : [
      { key: "listing", icon: <Sailboat size={17} />, state: listed > 0 ? "done" : "todo", href: `/${locale}/signup/seller`,
        title: { nl: "Je jacht aanmelden", en: "Register your yacht", de: "Yacht anmelden", fr: "Inscrire votre yacht" },
        body: { nl: "Een paar gegevens en foto’s zijn genoeg. Je makelaar vult de rest aan.", en: "A few details and photos are enough. Your broker completes the rest.", de: "Ein paar Angaben und Fotos genügen. Ihr Makler ergänzt den Rest.", fr: "Quelques informations et photos suffisent. Votre courtier complète le reste." },
        action: { nl: "Jacht aanmelden", en: "Register yacht", de: "Yacht anmelden", fr: "Inscrire le yacht" } },
      { key: "access", icon: <FileCheck2 size={17} />, state: full ? "done" : identityState === "review" ? "review" : "todo",
        title: { nl: "Verkoopdossier vrijgegeven", en: "Sales dossier unlocked", de: "Verkaufsdossier freigegeben", fr: "Dossier de vente débloqué" },
        body: { nl: "Na de controle zie je biedingen, bezichtigingen en documenten van je verkoop.", en: "After the check you’ll see offers, viewings and documents for your sale.", de: "Nach der Prüfung sehen Sie Angebote, Besichtigungen und Dokumente Ihres Verkaufs.", fr: "Après la vérification, vous verrez offres, visites et documents de votre vente." } },
    ] satisfies Step[]),
  ];

  const kycLabel = identityState === "unavailable" && (!kycStatus || kycStatus === "not_started")
    ? t({ nl: "Nog niet nodig", en: "Not needed yet", de: "Noch nicht nötig", fr: "Pas encore nécessaire" })
    : t(kycText[kycStatus ?? ""] ?? kycText.not_started);
  const done = steps.filter(step => step.state === "done").length;
  const next = steps.find(step => step.state === "current") ?? steps.find(step => step.state === "todo");
  const waiting = steps.some(step => step.state === "review");
  const first = account.display_name.split(" ")[0] || account.display_name;
  const remaining = steps.length - done;
  const sentence = remaining === 0
    ? t({ nl: "Alles staat klaar. Je account is volledig ingericht.", en: "You’re all set. Your account is fully ready.", de: "Alles bereit. Ihr Konto ist vollständig eingerichtet.", fr: "Tout est prêt. Votre compte est entièrement configuré." })
    : translate(locale, { nl: `Je hebt ${done} van ${steps.length} stappen afgerond.`, en: `You’ve completed ${done} of ${steps.length} steps.`, de: `Sie haben ${done} von ${steps.length} Schritten abgeschlossen.`, fr: `Vous avez terminé ${done} étape${done === 1 ? "" : "s"} sur ${steps.length}.` });

  const stateBadge = (state: StepState) => state === "done" ? <StatusBadge tone="success">{t({ nl: "Klaar", en: "Done", de: "Erledigt", fr: "Terminé" })}</StatusBadge>
    : state === "review" ? <StatusBadge tone="warning">{t({ nl: "In beoordeling", en: "In review", de: "In Prüfung", fr: "En examen" })}</StatusBadge>
    : state === "current" ? <StatusBadge tone="danger">{t({ nl: "Actie nodig", en: "Action needed", de: "Aktion nötig", fr: "Action requise" })}</StatusBadge>
    : state === "unavailable" ? <StatusBadge tone="neutral" dot={false}>{t({ nl: "Binnenkort", en: "Coming up", de: "Demnächst", fr: "Bientôt" })}</StatusBadge>
    : <StatusBadge tone="info">{t({ nl: "Te doen", en: "To do", de: "Offen", fr: "À faire" })}</StatusBadge>;

  const roleLabel = role === "buyer" ? t({ nl: "Koper", en: "Buyer", de: "Käufer", fr: "Acheteur" }) : t({ nl: "Verkoper", en: "Seller", de: "Verkäufer", fr: "Vendeur" });
  const quick = [
    role === "buyer"
      ? { href: `/${locale}/yachts`, icon: <Search size={18} />, label: { nl: "Jachten zoeken", en: "Find yachts", de: "Yachten suchen", fr: "Trouver un yacht" }, tone: "teal" }
      : can("yachts.view") ? { href: `${home}/yachts`, icon: <Sailboat size={18} />, label: { nl: "Mijn jacht", en: "My yacht", de: "Meine Yacht", fr: "Mon yacht" }, tone: "teal" } : null,
    can("conversations.read") ? { href: `${home}/messages`, icon: <Inbox size={18} />, label: { nl: "Berichten", en: "Messages", de: "Nachrichten", fr: "Messages" }, tone: "violet" } : null,
    can("appointments.view") ? { href: `${home}/planning`, icon: <CalendarDays size={18} />, label: role === "buyer" ? { nl: "Bezichtigingen", en: "Viewings", de: "Besichtigungen", fr: "Visites" } : { nl: "Afspraken", en: "Appointments", de: "Termine", fr: "Rendez-vous" }, tone: "amber" } : null,
    can("invoices.view") ? { href: `${home}/invoices`, icon: <ReceiptText size={18} />, label: { nl: "Facturen", en: "Invoices", de: "Rechnungen", fr: "Factures" }, tone: "sky" } : null,
    { href: `/${locale}/account/security`, icon: <ShieldCheck size={18} />, label: { nl: "Account & beveiliging", en: "Account & security", de: "Konto & Sicherheit", fr: "Compte et sécurité" }, tone: "emerald" },
  ].filter(Boolean) as { href: string; icon: ReactNode; label: Translation; tone: string }[];

  return <div className="ch">
    <header className="ch-hero ui-rise">
      <div className="ch-hero-copy">
        <p className="ch-role"><span className="ch-role-dot" aria-hidden="true" />{roleLabel}{full ? " · " + t({ nl: "Volledige toegang", en: "Full access", de: "Voller Zugriff", fr: "Accès complet" }) : ""}</p>
        <h1>{greeting(locale)}, {first}.</h1>
        <p className="ch-sentence">{loading ? <span className="ch-sentence-loading" /> : sentence}{!loading && next && remaining > 0 && <> {t({ nl: "Volgende stap:", en: "Next step:", de: "Nächster Schritt:", fr: "Prochaine étape :" })} <strong>{t(next.title).toLowerCase()}</strong>.</>}</p>
      </div>
      <div className="ch-ring" role="img" aria-label={sentence} style={{ ["--ch-progress" as string]: `${Math.round(done / steps.length * 100)}` }}>
        <span><strong>{done}</strong>/{steps.length}</span>
      </div>
    </header>

    <div className="ch-grid">
      <Card className="ch-pulse ui-rise" title={t({ nl: "Jouw voortgang", en: "Your progress", de: "Ihr Fortschritt", fr: "Votre progression" })} subtitle={t({ nl: "Wat er al klaar is en wat nog komt", en: "What’s done and what’s next", de: "Was erledigt ist und was noch kommt", fr: "Ce qui est fait et ce qui reste" })}>
        <dl className="ch-fractions">
          <div><dt>{t({ nl: "Stappen", en: "Steps", de: "Schritte", fr: "Étapes" })}</dt><dd><strong>{done}</strong> / {steps.length}</dd></div>
          <div><dt>{t({ nl: "Verificatie", en: "Verification", de: "Verifizierung", fr: "Vérification" })}</dt><dd className="ch-fraction-text">{kyc.result ? kycLabel : kyc.error ? "—" : <Skeleton rows={1} />}</dd></div>
          {role === "buyer"
            ? <div><dt>{t({ nl: "Bewaard", en: "Saved", de: "Gespeichert", fr: "Enregistrés" })}</dt><dd><strong>{favorites.result || searches.result ? saved : "—"}</strong></dd></div>
            : <div><dt>{t({ nl: "Jachten", en: "Yachts", de: "Yachten", fr: "Yachts" })}</dt><dd><strong>{yachts.result ? listed : "—"}</strong></dd></div>}
          <div><dt>{t({ nl: "Gesprekken", en: "Conversations", de: "Gespräche", fr: "Échanges" })}</dt><dd><strong>{conversations.result ? count(conversations.result) : "—"}</strong></dd></div>
        </dl>
        <ol className="ch-track" aria-hidden="true">{steps.map(step => <li key={step.key} className={`ch-track-${step.state}`} />)}</ol>
      </Card>

      <section className={`ch-next ui-rise ${next ? "" : "ch-next-done"}`} aria-labelledby="ch-next-title">
        <p className="ch-next-label">{next ? t({ nl: "Volgende actie", en: "Next action", de: "Nächste Aktion", fr: "Prochaine action" }) : waiting ? t({ nl: "Even geduld", en: "Hang tight", de: "Einen Moment", fr: "Un instant" }) : t({ nl: "Klaar", en: "All done", de: "Fertig", fr: "Terminé" })}</p>
        <span className="ch-next-icon" aria-hidden="true">{next?.icon ?? (waiting ? <Clock3 size={18} /> : <Check size={18} />)}</span>
        <h2 id="ch-next-title">{next ? t(next.title) : waiting ? t({ nl: "We controleren je gegevens", en: "We’re checking your details", de: "Wir prüfen Ihre Angaben", fr: "Nous vérifions vos informations" }) : t({ nl: "Je bent helemaal klaar", en: "You’re all set", de: "Alles erledigt", fr: "Tout est prêt" })}</h2>
        <p>{next ? t(next.body) : waiting ? t({ nl: "Meestal binnen één werkdag. Je krijgt een e-mail zodra er nieuws is.", en: "Usually within one business day. We’ll email you when there’s news.", de: "Meist innerhalb eines Werktags. Wir schreiben Ihnen, sobald es Neuigkeiten gibt.", fr: "Généralement sous un jour ouvré. Nous vous écrirons dès qu’il y a du nouveau." }) : t({ nl: "Ontdek het aanbod of neem contact op met je makelaar.", en: "Explore the listings or contact your broker.", de: "Entdecken Sie das Angebot oder kontaktieren Sie Ihren Makler.", fr: "Découvrez les annonces ou contactez votre courtier." })}</p>
        {next?.href && next.state !== "unavailable" && <Link className="ch-next-button" href={next.href}>{t(next.action ?? { nl: "Openen", en: "Open", de: "Öffnen", fr: "Ouvrir" })}<ArrowRight size={16} aria-hidden="true" /></Link>}
        {!next && !waiting && <Link className="ch-next-button" href={`/${locale}/yachts`}>{t({ nl: "Aanbod bekijken", en: "Browse yachts", de: "Angebot ansehen", fr: "Voir les yachts" })}<ArrowRight size={16} aria-hidden="true" /></Link>}
      </section>

      <Card className="ch-steps ui-rise" title={t({ nl: "Stappen", en: "Steps", de: "Schritte", fr: "Étapes" })} subtitle={role === "buyer" ? t({ nl: "Van kennismaking tot aankoop", en: "From first look to purchase", de: "Vom ersten Blick bis zum Kauf", fr: "Du premier regard à l’achat" }) : t({ nl: "Van aanmelding tot verkoop", en: "From registration to sale", de: "Von der Anmeldung bis zum Verkauf", fr: "De l’inscription à la vente" })}>
        <ol className="ch-step-list">{steps.map((step, index) => <li key={step.key} className={`ch-step ch-step-${step.state}`}>
          <span className="ch-step-marker" aria-hidden="true">{step.state === "done" ? <Check size={15} strokeWidth={2.5} /> : step.state === "review" ? <Clock3 size={15} /> : index + 1}</span>
          <div className="ch-step-copy"><strong>{t(step.title)}</strong><p>{t(step.body)}</p></div>
          <div className="ch-step-side">{stateBadge(step.state)}{step.href && (step.state === "todo" || step.state === "current") && <Link href={step.href} className="ch-step-link">{t(step.action ?? { nl: "Openen", en: "Open", de: "Öffnen", fr: "Ouvrir" })}<ArrowRight size={14} aria-hidden="true" /></Link>}</div>
        </li>)}</ol>
      </Card>

      <aside className="ch-side">
        <Card className="ui-rise" icon={<ShieldCheck size={17} />} title={t({ nl: "Verificatie", en: "Verification", de: "Verifizierung", fr: "Vérification" })} action={kycAvailable ? <Link href={`${home}/kyc`}>{t({ nl: "Openen", en: "Open", de: "Öffnen", fr: "Ouvrir" })}<ArrowRight size={14} aria-hidden="true" /></Link> : undefined}>
          {kyc.result ? <>
            <p className="ch-kyc-status"><StatusBadge tone={identityState === "done" ? "success" : identityState === "review" ? "warning" : identityState === "current" ? "danger" : "neutral"}>{kycLabel}</StatusBadge></p>
            <p className="ch-muted">{identityState === "done" ? t({ nl: "Je identiteit is bevestigd. Je hoeft niets meer te doen.", en: "Your identity is confirmed. Nothing else to do.", de: "Ihre Identität ist bestätigt. Sie müssen nichts mehr tun.", fr: "Votre identité est confirmée. Rien d’autre à faire." })
              : identityState === "review" ? t({ nl: "Een medewerker bekijkt je documenten. Je hoort het zodra het rond is.", en: "A colleague is checking your documents. You’ll hear back once it’s done.", de: "Ein Mitarbeiter prüft Ihre Dokumente. Sie hören von uns, sobald es fertig ist.", fr: "Un collaborateur vérifie vos documents. Vous serez informé dès que c’est fait." })
              : kycStatus === "rejected" ? t({ nl: "Je verificatie is afgewezen. Een koopcontract tekenen kan pas na een goedgekeurde verificatie; open je verificatie of neem contact op met je makelaar.", en: "Your verification was rejected. You can only sign a purchase contract after an approved verification; open your verification or contact your broker.", de: "Ihre Verifizierung wurde abgelehnt. Einen Kaufvertrag können Sie erst nach einer genehmigten Verifizierung unterschreiben; öffnen Sie Ihre Verifizierung oder kontaktieren Sie Ihren Makler.", fr: "Votre vérification a été refusée. Vous ne pourrez signer un contrat d’achat qu’après une vérification approuvée ; ouvrez votre vérification ou contactez votre courtier." })
              : identityState === "current" ? t({ nl: "We hebben iets extra’s nodig. Open je verificatie om te zien wat.", en: "We need something extra. Open your verification to see what.", de: "Wir benötigen noch etwas. Öffnen Sie Ihre Verifizierung, um zu sehen, was.", fr: "Il nous manque un élément. Ouvrez votre vérification pour voir lequel." })
              : identityState === "unavailable" ? (role === "seller"
                ? t({ nl: "Nog niet nodig. Je makelaar zet de verificatie klaar zodra je verkoopdossier start.", en: "Not needed yet. Your broker sets up verification once your sales dossier starts.", de: "Noch nicht nötig. Ihr Makler richtet die Prüfung ein, sobald Ihr Verkaufsdossier startet.", fr: "Pas encore nécessaire. Votre courtier la prépare dès l’ouverture de votre dossier de vente." })
                : t({ nl: "Nog niet nodig. We vragen het pas als je een bod doet.", en: "Not needed yet. We only ask when you make an offer.", de: "Noch nicht nötig. Wir fragen erst, wenn Sie ein Angebot abgeben.", fr: "Pas encore nécessaire. Nous la demandons lorsque vous faites une offre." }))
              : t({ nl: "Een paar minuten werk: je persoonsgegevens en een geldig identiteitsbewijs.", en: "A few minutes: your personal details and a valid ID document.", de: "Ein paar Minuten: Ihre Personalien und ein gültiger Ausweis.", fr: "Quelques minutes : vos informations personnelles et une pièce d’identité valide." })}</p>
          </> : kyc.error ? <p className="ch-muted">{t({ nl: "Status kon niet worden geladen.", en: "Status could not be loaded.", de: "Status konnte nicht geladen werden.", fr: "Impossible de charger le statut." })} <button type="button" className="ch-text-button" onClick={kyc.reload}>{t({ nl: "Opnieuw", en: "Retry", de: "Erneut", fr: "Réessayer" })}</button></p> : <Skeleton rows={2} />}
        </Card>
        <Card className="ui-rise" icon={<LifeBuoy size={17} />} title={t({ nl: "Hulp nodig?", en: "Need help?", de: "Hilfe nötig?", fr: "Besoin d’aide ?" })}>
          <p className="ch-muted">{t({ nl: "Je makelaar helpt je bij elke stap. Stel je vraag via berichten of bekijk de veelgestelde vragen.", en: "Your broker helps at every step. Ask via messages or read the FAQ.", de: "Ihr Makler hilft bei jedem Schritt. Fragen Sie per Nachricht oder lesen Sie die FAQ.", fr: "Votre courtier vous aide à chaque étape. Posez votre question par message ou consultez la FAQ." })}</p>
          <p className="ch-links">{can("conversations.read") && <Link href={`${home}/messages`}>{t({ nl: "Bericht sturen", en: "Send a message", de: "Nachricht senden", fr: "Envoyer un message" })}</Link>}<Link href={`/${locale}/faq`}>{t({ nl: "Veelgestelde vragen", en: "FAQ", de: "Häufige Fragen", fr: "FAQ" })}</Link></p>
        </Card>
      </aside>
    </div>

    {onboarding}

    {full && can("appointments.view") && <Card className="ui-rise" icon={<CalendarDays size={17} />} title={role === "buyer" ? t({ nl: "Komende bezichtigingen", en: "Upcoming viewings", de: "Anstehende Besichtigungen", fr: "Visites à venir" }) : t({ nl: "Komende afspraken", en: "Upcoming appointments", de: "Anstehende Termine", fr: "Rendez-vous à venir" })}>
      <UpcomingSchedule locale={locale === "fr" ? "en" : locale} viewingsOnly={role === "buyer"} />
    </Card>}

    <nav className="ch-quick" aria-label={t({ nl: "Snel naar", en: "Quick links", de: "Schnellzugriff", fr: "Accès rapide" })}>
      {quick.map(item => <Link key={item.href} href={item.href} className="ch-quick-link"><span className={`ch-quick-icon ui-chip-${item.tone === "teal" ? "accent" : item.tone}`} aria-hidden="true">{item.icon}</span>{t(item.label)}<ArrowRight size={15} aria-hidden="true" /></Link>)}
    </nav>
  </div>;
}
