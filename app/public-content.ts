/**
 * Public website copy in NL / EN / DE / FR (home, buy, sell, marinas, contact, FAQ).
 * Brand name is injected at render time; CMS-managed fields keep their own overrides.
 */
import { pwaBrandName } from "./navigation-brand";
import type { Locale } from "./i18n";

export type L = { nl: string; en: string; de: string; fr: string };
export const tx = (locale: Locale, text: L) => (text[locale] ?? text.en).replaceAll("Schepenkring", pwaBrandName);

type Step = { title: L; text: L };

export const home = {
  label: { nl: "Begeleide aan- en verkoop van jachten", en: "Guided yacht purchase and sale", de: "Begleiteter Yachtkauf und -verkauf", fr: "Achat et vente de yachts accompagnés" },
  title: { nl: "Koop en verkoop je boot met", en: "Buy and sell your boat with", de: "Kaufen und verkaufen Sie Ihr Boot mit", fr: "Achetez et vendez votre bateau en toute" },
  accent: { nl: "zekerheid.", en: "confidence.", de: "Sicherheit.", fr: "confiance." },
  description: {
    nl: "HISWA-contract, onafhankelijke derdenrekening en NBMS-begeleiding. Jij houdt de regie, wij zorgen voor de zekerheid van een professional.",
    en: "HISWA contract, independent escrow account and NBMS guidance. You stay in control; we bring the certainty of a professional.",
    de: "HISWA-Vertrag, unabhängiges Treuhandkonto und NBMS-Begleitung. Sie behalten die Kontrolle, wir sorgen für professionelle Sicherheit.",
    fr: "Contrat HISWA, compte séquestre indépendant et accompagnement NBMS. Vous gardez la main, nous apportons la sécurité d’un professionnel.",
  },
  cta: { nl: "Start met kopen", en: "Start buying", de: "Kauf starten", fr: "Commencer l’achat" },
  secondary: { nl: "Verkoop mijn boot", en: "Sell my boat", de: "Mein Boot verkaufen", fr: "Vendre mon bateau" },
  imageAlt: { nl: "Motorjacht op open water, van bovenaf", en: "Motor yacht on open water, seen from above", de: "Motoryacht auf offenem Wasser, von oben", fr: "Yacht à moteur en pleine mer, vu du ciel" },
  bodyTitle: { nl: "Een duidelijk proces voor koper en verkoper.", en: "A clear process for buyers and sellers.", de: "Ein klarer Ablauf für Käufer und Verkäufer.", fr: "Un parcours clair pour l’acheteur et le vendeur." },
  bodyText: {
    nl: "Een complete bootpresentatie en heldere vervolgstappen helpen beide partijen beslissen. Schepenkring ondersteunt het traject vanaf de eerste interesse.",
    en: "A complete boat presentation and clear next steps help both parties decide. Schepenkring supports the journey from the very first enquiry.",
    de: "Eine vollständige Bootspräsentation und klare nächste Schritte helfen beiden Seiten bei der Entscheidung. Schepenkring begleitet Sie ab der ersten Anfrage.",
    fr: "Une présentation complète du bateau et des étapes claires aident chacun à décider. Schepenkring vous accompagne dès la première demande.",
  },
  search: {
    title: { nl: "Vind je volgende jacht", en: "Find your next yacht", de: "Finden Sie Ihre nächste Yacht", fr: "Trouvez votre prochain yacht" },
    type: { nl: "Type", en: "Type", de: "Typ", fr: "Type" },
    brand: { nl: "Merk", en: "Brand", de: "Marke", fr: "Marque" },
    price: { nl: "Prijs", en: "Price", de: "Preis", fr: "Prix" },
    location: { nl: "Locatie", en: "Location", de: "Standort", fr: "Emplacement" },
    any: { nl: "Alle", en: "Any", de: "Alle", fr: "Tous" },
    anyBrand: { nl: "Alle merken", en: "All brands", de: "Alle Marken", fr: "Toutes marques" },
    anyBudget: { nl: "Elke prijs", en: "Any price", de: "Jeder Preis", fr: "Tout prix" },
    anyLocation: { nl: "Overal", en: "Anywhere", de: "Überall", fr: "Partout" },
    upTo: { nl: "tot", en: "up to", de: "bis", fr: "jusqu’à" },
    submit: { nl: "Zoeken", en: "Search", de: "Suchen", fr: "Rechercher" },
  },
  trust: [
    { title: "HISWA", text: { nl: "Koopovereenkomst volgens de branche", en: "Industry-standard purchase contract", de: "Kaufvertrag nach Branchenstandard", fr: "Contrat d’achat aux normes du secteur" } },
    { title: "NBMS", text: { nl: "Gecertificeerde makelaars", en: "Certified brokers", de: "Zertifizierte Makler", fr: "Courtiers certifiés" } },
    { title: { nl: "Derdenrekening", en: "Escrow", de: "Treuhandkonto", fr: "Séquestre" }, text: { nl: "Betaling veilig en onafhankelijk", en: "Safe, independent payment", de: "Sichere, unabhängige Zahlung", fr: "Paiement sûr et indépendant" } },
    { title: { nl: "Begeleiding", en: "Guidance", de: "Begleitung", fr: "Accompagnement" }, text: { nl: "Van bezichtiging tot overdracht", en: "From viewing to handover", de: "Von der Besichtigung bis zur Übergabe", fr: "De la visite à la remise" } },
  ],
  featured: {
    kicker: { nl: "Nu te koop", en: "Now for sale", de: "Jetzt zu verkaufen", fr: "Actuellement à vendre" },
    title: { nl: "Uitgelicht aanbod", en: "Featured yachts", de: "Ausgewählte Yachten", fr: "Yachts à la une" },
    all: { nl: "Bekijk alle jachten", en: "View all yachts", de: "Alle Yachten ansehen", fr: "Voir tous les yachts" },
    empty: { nl: "Het aanbod wordt bijgewerkt. Bekijk binnenkort opnieuw.", en: "Listings are being updated. Please check back soon.", de: "Das Angebot wird aktualisiert. Schauen Sie bald wieder vorbei.", fr: "L’offre est en cours de mise à jour. Revenez bientôt." },
    onRequest: { nl: "Prijs op aanvraag", en: "Price on request", de: "Preis auf Anfrage", fr: "Prix sur demande" },
    photoSoon: { nl: "Foto volgt", en: "Photo coming soon", de: "Foto folgt", fr: "Photo à venir" },
    prev: { nl: "Vorige", en: "Previous", de: "Zurück", fr: "Précédent" },
    next: { nl: "Volgende", en: "Next", de: "Weiter", fr: "Suivant" },
  },
  how: {
    kicker: { nl: "Zo werkt het", en: "How it works", de: "So funktioniert es", fr: "Comment ça marche" },
    title: { nl: "Van eerste interesse tot veilige overdracht.", en: "From first interest to a secure handover.", de: "Vom ersten Interesse bis zur sicheren Übergabe.", fr: "Du premier intérêt à une remise en toute sécurité." },
    steps: [
      { title: { nl: "Ontdek en vergelijk", en: "Discover and compare", de: "Entdecken und vergleichen", fr: "Découvrez et comparez" }, text: { nl: "Bekijk complete presentaties met foto’s, specificaties en de staat van de boot.", en: "Browse complete presentations with photos, specifications and condition details.", de: "Sehen Sie vollständige Präsentationen mit Fotos, Spezifikationen und Zustand.", fr: "Consultez des présentations complètes : photos, caractéristiques et état du bateau." } },
      { title: { nl: "Bezichtig met een makelaar", en: "View with a broker", de: "Mit einem Makler besichtigen", fr: "Visitez avec un courtier" }, text: { nl: "Plan een bezichtiging en stel je vragen aan een NBMS-makelaar.", en: "Book a viewing and ask your questions to an NBMS broker.", de: "Vereinbaren Sie eine Besichtigung und stellen Sie Ihre Fragen einem NBMS-Makler.", fr: "Planifiez une visite et posez vos questions à un courtier NBMS." } },
      { title: { nl: "Leg afspraken vast", en: "Agree the terms", de: "Vereinbarungen festhalten", fr: "Formalisez l’accord" }, text: { nl: "Bod, voorwaarden en keuring worden vastgelegd in een HISWA-koopovereenkomst.", en: "Offer, conditions and survey are recorded in a HISWA purchase agreement.", de: "Angebot, Bedingungen und Gutachten werden in einem HISWA-Kaufvertrag festgehalten.", fr: "Offre, conditions et expertise sont consignées dans un contrat d’achat HISWA." } },
      { title: { nl: "Betaal en draag over", en: "Pay and hand over", de: "Bezahlen und übergeben", fr: "Payez et prenez possession" }, text: { nl: "De betaling loopt via een onafhankelijke derdenrekening tot de overdracht rond is.", en: "Payment runs through an independent escrow account until the handover is complete.", de: "Die Zahlung läuft über ein unabhängiges Treuhandkonto, bis die Übergabe abgeschlossen ist.", fr: "Le paiement transite par un compte séquestre indépendant jusqu’à la remise." } },
    ] as Step[],
  },
  split: {
    buy: {
      kicker: { nl: "Voor kopers", en: "For buyers", de: "Für Käufer", fr: "Pour les acheteurs" },
      title: { nl: "Weet waar je aan toe bent.", en: "Know exactly what you buy.", de: "Wissen, was Sie kaufen.", fr: "Sachez ce que vous achetez." },
      text: { nl: "Onafhankelijk advies, inzicht in documenten en hulp bij keuring en overdracht.", en: "Independent advice, full insight into documents and help with survey and handover.", de: "Unabhängige Beratung, Einblick in Dokumente und Hilfe bei Gutachten und Übergabe.", fr: "Conseils indépendants, accès aux documents et aide pour l’expertise et la remise." },
      cta: { nl: "Zo werkt aankopen", en: "How buying works", de: "So funktioniert der Kauf", fr: "Comment acheter" },
    },
    sell: {
      kicker: { nl: "Voor verkopers", en: "For sellers", de: "Für Verkäufer", fr: "Pour les vendeurs" },
      title: { nl: "Verkoop met regie.", en: "Sell on your terms.", de: "Verkaufen Sie selbstbestimmt.", fr: "Vendez à vos conditions." },
      text: { nl: "Een sterke presentatie, opvolging van kopers en een veilige afronding — zonder volledige makelaarskosten.", en: "A strong presentation, buyer follow-up and a safe completion — without full brokerage fees.", de: "Eine starke Präsentation, Betreuung der Käufer und ein sicherer Abschluss — ohne volle Maklergebühren.", fr: "Une présentation soignée, le suivi des acheteurs et une conclusion sûre — sans frais de courtage complets." },
      cta: { nl: "Start in 1 minuut", en: "Start in 1 minute", de: "In 1 Minute starten", fr: "Commencer en 1 minute" },
    },
  },
  stats: {
    kicker: { nl: "Het aanbod vandaag", en: "Today’s collection", de: "Das Angebot heute", fr: "L’offre aujourd’hui" },
    yachts: { nl: "jachten te koop", en: "yachts for sale", de: "Yachten zu verkaufen", fr: "yachts à vendre" },
    brands: { nl: "merken", en: "brands", de: "Marken", fr: "marques" },
    places: { nl: "ligplaatsen", en: "locations", de: "Liegeplätze", fr: "ports" },
    years: { nl: "bouwjaren", en: "build years", de: "Baujahre", fr: "années de construction" },
    languages: { nl: "talen", en: "languages", de: "Sprachen", fr: "langues" },
    title: { nl: "{n} jachten, zorgvuldig gecontroleerd.", en: "{n} yachts, carefully checked.", de: "{n} Yachten, sorgfältig geprüft.", fr: "{n} yachts, soigneusement vérifiés." },
    lead: { nl: "Elke advertentie is gecontroleerd door een NBMS-makelaar: echte foto’s, kloppende specificaties en een vaste contactpersoon. Kies een type of ligplaats om direct te filteren.", en: "Every listing is checked by an NBMS broker: real photos, accurate specifications and one fixed contact. Pick a type or location to filter straight away.", de: "Jedes Inserat wird von einem NBMS-Makler geprüft: echte Fotos, korrekte Angaben und ein fester Ansprechpartner. Wählen Sie einen Typ oder Liegeplatz, um direkt zu filtern.", fr: "Chaque annonce est vérifiée par un courtier NBMS : de vraies photos, des caractéristiques exactes et un interlocuteur unique. Choisissez un type ou un port pour filtrer directement." },
    browse: { nl: "Bekijk het aanbod", en: "Browse the collection", de: "Angebot ansehen", fr: "Voir l’offre" },
    sell: { nl: "Verkoop je boot", en: "Sell your boat", de: "Boot verkaufen", fr: "Vendre votre bateau" },
    byType: { nl: "Per type", en: "By type", de: "Nach Typ", fr: "Par type" },
    range: { nl: "van {from} tot {to}", en: "from {from} to {to}", de: "von {from} bis {to}", fr: "de {from} à {to}" },
    from: { nl: "vanaf {from}", en: "from {from}", de: "ab {from}", fr: "à partir de {from}" },
  },
  faqTitle: { nl: "Veelgestelde vragen", en: "Frequently asked questions", de: "Häufige Fragen", fr: "Questions fréquentes" },
  faqMore: { nl: "Alle vragen", en: "All questions", de: "Alle Fragen", fr: "Toutes les questions" },
  closing: {
    kicker: { nl: "Klaar voor de volgende stap?", en: "Ready for the next step?", de: "Bereit für den nächsten Schritt?", fr: "Prêt pour la prochaine étape ?" },
    title: { nl: "Jouw boot, onze zekerheid.", en: "Your boat, our certainty.", de: "Ihr Boot, unsere Sicherheit.", fr: "Votre bateau, notre garantie." },
    text: { nl: "Bekijk het aanbod of meld je boot aan. We begeleiden je van eerste contact tot overdracht.", en: "Browse the collection or list your boat. We guide you from first contact to handover.", de: "Sehen Sie das Angebot an oder melden Sie Ihr Boot an. Wir begleiten Sie vom ersten Kontakt bis zur Übergabe.", fr: "Parcourez l’offre ou inscrivez votre bateau. Nous vous accompagnons du premier contact à la remise." },
    browse: { nl: "Bekijk het aanbod", en: "Browse yachts", de: "Yachten ansehen", fr: "Voir les yachts" },
    sell: { nl: "Verkoop je boot", en: "Sell your boat", de: "Boot verkaufen", fr: "Vendre votre bateau" },
  },
};

export const questions: { question: L; answer: L }[] = [
  {
    question: { nl: "Kan ik mijn boot zelf verkopen?", en: "Can I sell my boat myself?", de: "Kann ich mein Boot selbst verkaufen?", fr: "Puis-je vendre mon bateau moi-même ?" },
    answer: { nl: "Ja. Je houdt zelf de regie over de verkoop. Schepenkring helpt je bij de presentatie, de afspraken, de betaling en de overdracht.", en: "Yes. You stay in charge of the sale. Schepenkring helps with the presentation, the agreements, the payment and the handover.", de: "Ja. Sie behalten die Kontrolle über den Verkauf. Schepenkring hilft bei Präsentation, Vereinbarungen, Zahlung und Übergabe.", fr: "Oui. Vous gardez la main sur la vente. Schepenkring vous aide pour la présentation, les accords, le paiement et la remise." },
  },
  {
    question: { nl: "Hoe wordt de betaling geregeld?", en: "How is payment handled?", de: "Wie wird die Zahlung abgewickelt?", fr: "Comment le paiement est-il géré ?" },
    answer: { nl: "De betaling loopt via een onafhankelijke derdenrekening. Schepenkring begeleidt de afhandeling tussen koper en verkoper.", en: "Payment runs through an independent escrow account. Schepenkring guides the settlement between buyer and seller.", de: "Die Zahlung läuft über ein unabhängiges Treuhandkonto. Schepenkring begleitet die Abwicklung zwischen Käufer und Verkäufer.", fr: "Le paiement passe par un compte séquestre indépendant. Schepenkring accompagne le règlement entre acheteur et vendeur." },
  },
  {
    question: { nl: "Kan ik begeleiding krijgen als koper?", en: "Can I get guidance as a buyer?", de: "Bekomme ich als Käufer Begleitung?", fr: "Puis-je être accompagné en tant qu’acheteur ?" },
    answer: { nl: "Ja. Schepenkring biedt kopers begeleiding door NBMS-makelaars, onder andere bij de koopovereenkomst, betaling en overdracht.", en: "Yes. Schepenkring offers buyers guidance from NBMS brokers, including the purchase agreement, payment and handover.", de: "Ja. Schepenkring bietet Käufern Begleitung durch NBMS-Makler, unter anderem bei Kaufvertrag, Zahlung und Übergabe.", fr: "Oui. Schepenkring propose aux acheteurs l’accompagnement de courtiers NBMS, notamment pour le contrat, le paiement et la remise." },
  },
  {
    question: { nl: "Wat kost een brochure of bezichtiging?", en: "What does a brochure or viewing cost?", de: "Was kostet eine Broschüre oder Besichtigung?", fr: "Combien coûte une brochure ou une visite ?" },
    answer: { nl: "Niets. Je downloadt de brochure zonder account en vraagt een bezichtiging aan via de pagina van het jacht.", en: "Nothing. Download the brochure without an account and request a viewing from the yacht’s page.", de: "Nichts. Sie laden die Broschüre ohne Konto herunter und fragen eine Besichtigung auf der Seite der Yacht an.", fr: "Rien. Téléchargez la brochure sans compte et demandez une visite depuis la page du yacht." },
  },
];

type ServicePage = {
  label: L; title: L; accent: L; description: L; image: string; imageAlt: L;
  action: { label: L; href: string }; secondary: { label: L; href: string };
  highlights: { title: L; text: L }[]; overviewTitle: L; overview: L; sectionTitle: L;
  guidanceImage: string; guidanceTitle: L; guidanceText: L; steps: Step[];
};

export const servicePages: Record<"aankopen" | "verkopen", ServicePage> = {
  aankopen: {
    label: { nl: "Koop met zekerheid", en: "Buy with confidence", de: "Sicher kaufen", fr: "Achetez en toute confiance" },
    title: { nl: "Koop je jacht helder, veilig en", en: "Buy your yacht with clarity, safety and", de: "Kaufen Sie Ihre Yacht klar, sicher und", fr: "Achetez votre yacht en toute clarté et" },
    accent: { nl: "begeleid.", en: "guidance.", de: "begleitet.", fr: "sérénité." },
    description: { nl: "Van bezichtiging tot overdracht helpt Schepenkring je met de vragen en afspraken die bij de aankoop van een boot komen kijken.", en: "From viewing to handover, Schepenkring helps with every question and agreement that comes with buying a boat.", de: "Von der Besichtigung bis zur Übergabe hilft Schepenkring bei allen Fragen und Vereinbarungen rund um den Bootskauf.", fr: "De la visite à la remise, Schepenkring vous aide pour chaque question et chaque accord liés à l’achat d’un bateau." },
    image: "/images/hero-harbor.webp",
    imageAlt: { nl: "Jachthaven in de avond", en: "Marina at dusk", de: "Yachthafen am Abend", fr: "Port de plaisance au crépuscule" },
    action: { label: { nl: "Bekijk het aanbod", en: "Browse yachts", de: "Yachten ansehen", fr: "Voir les yachts" }, href: "/nl/yachts" },
    secondary: { label: { nl: "Maak een koperaccount", en: "Create a buyer account", de: "Käuferkonto erstellen", fr: "Créer un compte acheteur" }, href: "/nl/signup/buyer" },
    highlights: [
      { title: { nl: "Juiste keuze", en: "The right choice", de: "Die richtige Wahl", fr: "Le bon choix" }, text: { nl: "Onafhankelijk advies bij je aankoop.", en: "Independent advice on your purchase.", de: "Unabhängige Beratung beim Kauf.", fr: "Des conseils indépendants pour votre achat." } },
      { title: { nl: "Volledig begeleid", en: "Fully guided", de: "Rundum begleitet", fr: "Accompagnement complet" }, text: { nl: "Van zoeken en bezichtigen tot de overdracht.", en: "From searching and viewing to handover.", de: "Von der Suche über die Besichtigung bis zur Übergabe.", fr: "De la recherche et la visite jusqu’à la remise." } },
      { title: { nl: "Volledig transparant", en: "Fully transparent", de: "Voll transparent", fr: "Totalement transparent" }, text: { nl: "Inzicht in documenten, keuring en afhandeling.", en: "Insight into documents, survey and settlement.", de: "Einblick in Dokumente, Gutachten und Abwicklung.", fr: "Visibilité sur les documents, l’expertise et le règlement." } },
    ],
    overviewTitle: { nl: "Begeleiding volgens de richtlijnen van HISWA en NBMS.", en: "Guidance following HISWA and NBMS standards.", de: "Begleitung nach den Richtlinien von HISWA und NBMS.", fr: "Un accompagnement selon les normes HISWA et NBMS." },
    overview: { nl: "Krijg hulp bij het beoordelen van de boot, het controleren van documenten en het vastleggen van de voorwaarden voor de overdracht.", en: "Get help assessing the boat, checking the documents and recording the conditions for the handover.", de: "Erhalten Sie Hilfe bei der Bewertung des Bootes, der Prüfung der Dokumente und der Festlegung der Übergabebedingungen.", fr: "Obtenez de l’aide pour évaluer le bateau, vérifier les documents et fixer les conditions de la remise." },
    sectionTitle: { nl: "Van eerste indruk tot overdracht.", en: "From first impression to handover.", de: "Vom ersten Eindruck bis zur Übergabe.", fr: "De la première impression à la remise." },
    guidanceImage: "/brand/buyer-guidance.png",
    guidanceTitle: { nl: "Weet waar je aan toe bent voordat je koopt.", en: "Know where you stand before you buy.", de: "Wissen, woran Sie sind, bevor Sie kaufen.", fr: "Sachez où vous en êtes avant d’acheter." },
    guidanceText: { nl: "Bespreek open vragen over de boot, de documenten en eventuele keuringen voordat je de koop afrondt.", en: "Discuss open questions about the boat, the documents and any surveys before you complete the purchase.", de: "Klären Sie offene Fragen zu Boot, Dokumenten und Gutachten, bevor Sie den Kauf abschließen.", fr: "Abordez les questions sur le bateau, les documents et les expertises avant de conclure l’achat." },
    steps: [
      { title: { nl: "Breng je wensen in kaart", en: "Define your wishes", de: "Wünsche festlegen", fr: "Définissez vos envies" }, text: { nl: "Bepaal welk type boot, vaargebied en budget bij je passen.", en: "Decide which type of boat, cruising area and budget suit you.", de: "Legen Sie Bootstyp, Fahrgebiet und Budget fest.", fr: "Choisissez le type de bateau, la zone de navigation et le budget." } },
      { title: { nl: "Beoordeel boot en deal", en: "Assess boat and deal", de: "Boot und Angebot prüfen", fr: "Évaluez le bateau et l’offre" }, text: { nl: "Bespreek de staat, de documenten en voorwaarden voor een keuring.", en: "Discuss the condition, the documents and conditions for a survey.", de: "Besprechen Sie Zustand, Dokumente und Bedingungen für ein Gutachten.", fr: "Discutez de l’état, des documents et des conditions d’expertise." } },
      { title: { nl: "Leg afspraken vast", en: "Record the agreement", de: "Vereinbarungen festhalten", fr: "Formalisez l’accord" }, text: { nl: "Onderhandel met ondersteuning en leg alles vast in een HISWA-koopovereenkomst.", en: "Negotiate with support and record everything in a HISWA purchase agreement.", de: "Verhandeln Sie mit Unterstützung und halten Sie alles im HISWA-Kaufvertrag fest.", fr: "Négociez avec notre soutien et consignez tout dans un contrat HISWA." } },
      { title: { nl: "Regel de betaling", en: "Arrange payment", de: "Zahlung regeln", fr: "Réglez le paiement" }, text: { nl: "Gebruik een onafhankelijke derdenrekening; de documenten staan klaar.", en: "Use an independent escrow account; the documents are ready.", de: "Nutzen Sie ein unabhängiges Treuhandkonto; die Dokumente liegen bereit.", fr: "Utilisez un compte séquestre indépendant ; les documents sont prêts." } },
      { title: { nl: "Draag de boot over", en: "Take the helm", de: "Boot übernehmen", fr: "Prenez la barre" }, text: { nl: "Loop de afspraken samen na en rond de overdracht af.", en: "Review the agreements together and complete the handover.", de: "Gehen Sie die Vereinbarungen gemeinsam durch und schließen Sie die Übergabe ab.", fr: "Passez les accords en revue ensemble et finalisez la remise." } },
    ],
  },
  verkopen: {
    label: { nl: "Boot verkopen met begeleiding", en: "Sell your boat with guidance", de: "Boot mit Begleitung verkaufen", fr: "Vendre votre bateau, accompagné" },
    title: { nl: "Verkoop je boot met de zekerheid van een", en: "Sell your boat with the certainty of a", de: "Verkaufen Sie Ihr Boot mit der Sicherheit eines", fr: "Vendez votre bateau avec la sécurité d’un" },
    accent: { nl: "professional.", en: "professional.", de: "Profis.", fr: "professionnel." },
    description: { nl: "Houd zelf de regie en krijg hulp met de presentatie, het contact met kopers en de veilige afhandeling.", en: "Stay in control and get help with the presentation, buyer contact and a safe settlement.", de: "Behalten Sie die Kontrolle und erhalten Sie Hilfe bei Präsentation, Käuferkontakt und sicherer Abwicklung.", fr: "Gardez la main et faites-vous aider pour la présentation, le contact acheteurs et un règlement sûr." },
    image: "/images/hero-sailing.webp",
    imageAlt: { nl: "Zeiljacht bij zonsondergang", en: "Sailing yacht at sunset", de: "Segelyacht bei Sonnenuntergang", fr: "Voilier au coucher du soleil" },
    action: { label: { nl: "Start mijn aanmelding", en: "Start my listing", de: "Anmeldung starten", fr: "Commencer mon inscription" }, href: "/nl/verkopen/start" },
    secondary: { label: { nl: "Bekijk de werkwijze", en: "See how it works", de: "Ablauf ansehen", fr: "Voir le fonctionnement" }, href: "#stappen" },
    highlights: [
      { title: { nl: "Begeleiding", en: "Guidance", de: "Begleitung", fr: "Accompagnement" }, text: { nl: "Je weet welke stappen volgen en krijgt hulp waar nodig.", en: "You know the next steps and get help where needed.", de: "Sie kennen die nächsten Schritte und erhalten Hilfe, wo nötig.", fr: "Vous connaissez les étapes et êtes aidé quand il le faut." } },
      { title: { nl: "Presentatie", en: "Presentation", de: "Präsentation", fr: "Présentation" }, text: { nl: "Presenteer je boot aan geïnteresseerde kopers.", en: "Present your boat to interested buyers.", de: "Präsentieren Sie Ihr Boot interessierten Käufern.", fr: "Présentez votre bateau aux acheteurs intéressés." } },
      { title: { nl: "Zekerheid", en: "Certainty", de: "Sicherheit", fr: "Sécurité" }, text: { nl: "Leg afspraken vast en rond de verkoop veilig af.", en: "Record agreements and complete the sale safely.", de: "Halten Sie Vereinbarungen fest und schließen Sie sicher ab.", fr: "Formalisez les accords et concluez la vente en sécurité." } },
    ],
    overviewTitle: { nl: "Een verkoopproces dat duidelijk is voor jou en de koper.", en: "A sales process that is clear for you and the buyer.", de: "Ein Verkaufsprozess, der für Sie und den Käufer klar ist.", fr: "Un processus de vente clair pour vous et l’acheteur." },
    overview: { nl: "Bereid de verkoop voor met een heldere vraagprijs en een complete presentatie. Je houdt zicht op vragen, bezichtigingen en afspraken.", en: "Prepare the sale with a clear asking price and a complete presentation. Keep track of questions, viewings and agreements.", de: "Bereiten Sie den Verkauf mit klarem Preis und vollständiger Präsentation vor. Behalten Sie Fragen, Besichtigungen und Vereinbarungen im Blick.", fr: "Préparez la vente avec un prix clair et une présentation complète. Suivez questions, visites et accords." },
    sectionTitle: { nl: "Van aanmelding tot overdracht.", en: "From listing to handover.", de: "Von der Anmeldung bis zur Übergabe.", fr: "De l’inscription à la remise." },
    guidanceImage: "/brand/seller-guidance.png",
    guidanceTitle: { nl: "Houd overzicht tot de verkoop is afgerond.", en: "Stay on top of things until the sale is done.", de: "Behalten Sie den Überblick bis zum Abschluss.", fr: "Gardez une vue d’ensemble jusqu’à la vente." },
    guidanceText: { nl: "Schepenkring helpt je vragen van geïnteresseerden op te volgen en de afspraken, betaling en overdracht af te stemmen.", en: "Schepenkring helps you follow up enquiries and coordinate the agreements, payment and handover.", de: "Schepenkring hilft Ihnen, Anfragen zu bearbeiten und Vereinbarungen, Zahlung und Übergabe abzustimmen.", fr: "Schepenkring vous aide à suivre les demandes et à coordonner accords, paiement et remise." },
    steps: [
      { title: { nl: "Meld je boot aan", en: "List your boat", de: "Boot anmelden", fr: "Inscrivez votre bateau" }, text: { nl: "Deel de belangrijkste gegevens en wat je met de verkoop wilt bereiken.", en: "Share the key details and what you want from the sale.", de: "Teilen Sie die wichtigsten Daten und Ihre Ziele für den Verkauf.", fr: "Partagez les informations clés et vos objectifs de vente." } },
      { title: { nl: "Bespreek de vraagprijs", en: "Agree the asking price", de: "Preis besprechen", fr: "Fixez le prix" }, text: { nl: "Breng staat, uitrusting en historie in beeld voor een passende prijs.", en: "Map out condition, equipment and history for a fitting price.", de: "Zustand, Ausstattung und Historie bestimmen den passenden Preis.", fr: "État, équipement et historique déterminent le juste prix." } },
      { title: { nl: "Presenteer je boot", en: "Present your boat", de: "Boot präsentieren", fr: "Présentez votre bateau" }, text: { nl: "Foto’s en gegevens beschikbaar voor geïnteresseerde kopers.", en: "Photos and details available to interested buyers.", de: "Fotos und Daten für interessierte Käufer.", fr: "Photos et informations à disposition des acheteurs." } },
      { title: { nl: "Volg interesse op", en: "Follow up interest", de: "Interesse verfolgen", fr: "Suivez les demandes" }, text: { nl: "Hulp bij vragen, bezichtigingen en biedingen.", en: "Help with questions, viewings and offers.", de: "Hilfe bei Fragen, Besichtigungen und Angeboten.", fr: "Aide pour les questions, visites et offres." } },
      { title: { nl: "Rond de verkoop af", en: "Complete the sale", de: "Verkauf abschließen", fr: "Concluez la vente" }, text: { nl: "Afspraken vastleggen, begeleiding bij betaling en overdracht.", en: "Record agreements, guidance with payment and handover.", de: "Vereinbarungen festhalten, Begleitung bei Zahlung und Übergabe.", fr: "Accords formalisés, accompagnement au paiement et à la remise." } },
    ],
  },
};

export const harbors = {
  label: { nl: "Jachthavens", en: "Marinas", de: "Yachthäfen", fr: "Ports de plaisance" },
  title: { nl: "Een haven voor je volgende", en: "A harbour for your next", de: "Ein Hafen für Ihren nächsten", fr: "Un port pour votre prochaine" },
  accent: { nl: "tocht.", en: "voyage.", de: "Törn.", fr: "croisière." },
  description: { nl: "Ontdek waar je op let bij het kiezen van een ligplaats — en hoe jachthavens met ons samenwerken.", en: "Discover what to look for when choosing a berth — and how marinas work with us.", de: "Erfahren Sie, worauf Sie bei der Wahl eines Liegeplatzes achten — und wie Häfen mit uns zusammenarbeiten.", fr: "Découvrez quoi regarder pour choisir un anneau — et comment les ports travaillent avec nous." },
  sectionTitle: { nl: "Waar wil je aanmeren?", en: "Where would you like to moor?", de: "Wo möchten Sie festmachen?", fr: "Où souhaitez-vous amarrer ?" },
  items: [
    { title: { nl: "Vaargebied", en: "Cruising area", de: "Fahrgebiet", fr: "Zone de navigation" }, text: { nl: "Kies een locatie met toegang tot de wateren waar je het liefst vaart.", en: "Pick a location with access to the waters you love most.", de: "Wählen Sie einen Ort mit Zugang zu Ihren Lieblingsgewässern.", fr: "Choisissez un lieu proche des eaux que vous préférez." }, image: "/images/hero-sailing.webp" },
    { title: { nl: "Ligplaats", en: "Berth", de: "Liegeplatz", fr: "Anneau" }, text: { nl: "Vraag naar plaatsen voor de lengte, breedte en diepgang van je boot.", en: "Ask for berths that fit your boat’s length, beam and draught.", de: "Fragen Sie nach Plätzen für Länge, Breite und Tiefgang Ihres Bootes.", fr: "Demandez des places adaptées à la longueur, la largeur et le tirant d’eau." }, image: "/images/explore-marinas.webp" },
    { title: { nl: "Voorzieningen", en: "Facilities", de: "Einrichtungen", fr: "Services" }, text: { nl: "Stroom, water, onderhoud of winterstalling ter plekke.", en: "Shore power, water, maintenance or winter storage on site.", de: "Landstrom, Wasser, Wartung oder Winterlager vor Ort.", fr: "Électricité, eau, entretien ou hivernage sur place." }, image: "/images/hero-harbor.webp" },
  ],
  followUp: { nl: "Samenwerken als jachthaven", en: "Partner with us as a marina", de: "Als Hafen mit uns zusammenarbeiten", fr: "Devenir port partenaire" },
};

export const contact = {
  kicker: { nl: "Contact", en: "Contact", de: "Kontakt", fr: "Contact" },
  title: { nl: "Vandaag", en: "Get in touch", de: "Heute noch", fr: "Contactez-nous" },
  accent: { nl: "informeren.", en: "today.", de: "informieren.", fr: "aujourd’hui." },
  text: { nl: "Neem contact op over de aankoop of verkoop van een boot, of over samenwerken.", en: "Contact us about buying or selling a boat, or about working together.", de: "Kontaktieren Sie uns zum Kauf oder Verkauf eines Bootes oder zu einer Zusammenarbeit.", fr: "Contactez-nous pour l’achat ou la vente d’un bateau, ou pour collaborer." },
  formTitle: { nl: "Stuur een aanvraag", en: "Send an enquiry", de: "Anfrage senden", fr: "Envoyer une demande" },
  formText: { nl: "We reageren meestal binnen één werkdag.", en: "We usually reply within one working day.", de: "Wir antworten in der Regel innerhalb eines Werktags.", fr: "Nous répondons généralement sous un jour ouvré." },
  details: { nl: "Contactgegevens", en: "Contact details", de: "Kontaktdaten", fr: "Coordonnées" },
  email: { nl: "E-mail", en: "Email", de: "E-Mail", fr: "E-mail" },
  phone: { nl: "Telefoon", en: "Phone", de: "Telefon", fr: "Téléphone" },
  address: { nl: "Adres", en: "Address", de: "Adresse", fr: "Adresse" },
  otherBrand: { nl: "Gebruik het formulier om contact op te nemen.", en: "Use the form to get in touch.", de: "Nutzen Sie das Formular, um uns zu kontaktieren.", fr: "Utilisez le formulaire pour nous contacter." },
};

export const faqPage = {
  title: { nl: "Veelgestelde", en: "Frequently asked", de: "Häufig gestellte", fr: "Questions" },
  accent: { nl: "vragen.", en: "questions.", de: "Fragen.", fr: "fréquentes." },
  text: { nl: "Over begeleiding, betalen en het kopen of verkopen van een boot.", en: "About guidance, payment and buying or selling a boat.", de: "Zu Begleitung, Zahlung und dem Kauf oder Verkauf eines Bootes.", fr: "Sur l’accompagnement, le paiement et l’achat ou la vente d’un bateau." },
  group: { nl: "Kopen en verkopen", en: "Buying and selling", de: "Kaufen und verkaufen", fr: "Acheter et vendre" },
  ask: { nl: "Stel een andere vraag", en: "Ask another question", de: "Eine andere Frage stellen", fr: "Poser une autre question" },
};

export const common = {
  steps: { nl: "De werkwijze", en: "The process", de: "Der Ablauf", fr: "Le processus" },
  guidance: { nl: "Begeleiding", en: "Guidance", de: "Begleitung", fr: "Accompagnement" },
  safety: { nl: "Zekerheid en veiligheid", en: "Certainty and security", de: "Sicherheit und Schutz", fr: "Sécurité et confiance" },
  nextStep: { nl: "Zet de volgende stap.", en: "Take the next step.", de: "Machen Sie den nächsten Schritt.", fr: "Passez à l’étape suivante." },
  contactUs: { nl: "Neem contact op", en: "Contact us", de: "Kontakt aufnehmen", fr: "Nous contacter" },
  quickTitle: { nl: "Verkoop mijn boot — start in 1 minuut", en: "Sell my boat — start in 1 minute", de: "Boot verkaufen — Start in 1 Minute", fr: "Vendre mon bateau — en 1 minute" },
  quickText: { nl: "Een kort formulier. Details en foto’s vul je later aan.", en: "A short form. Add details and photos later.", de: "Ein kurzes Formular. Details und Fotos ergänzen Sie später.", fr: "Un formulaire court. Ajoutez détails et photos plus tard." },
  quickKicker: { nl: "Eenvoudig beginnen", en: "Easy start", de: "Einfach beginnen", fr: "Démarrage facile" },
  scroll: { nl: "Scroll", en: "Scroll", de: "Scrollen", fr: "Défiler" },
  dutchOnly: { nl: "", en: "Some content on this page is currently available in Dutch only.", de: "Einige Inhalte dieser Seite sind derzeit nur auf Niederländisch verfügbar.", fr: "Une partie du contenu de cette page n’est disponible qu’en néerlandais." },
};

export const notFoundCopy = {
  title: { nl: "Deze pagina bestaat niet", en: "This page does not exist", de: "Diese Seite gibt es nicht", fr: "Cette page n’existe pas" },
  accent: { nl: "(meer).", en: "(anymore).", de: "(mehr).", fr: "(ou plus)." },
  text: { nl: "Het jacht is mogelijk verkocht of uit het aanbod gehaald, of de link is niet juist.", en: "The yacht may have been sold or withdrawn, or the link is not correct.", de: "Die Yacht wurde möglicherweise verkauft oder aus dem Angebot genommen, oder der Link ist nicht korrekt.", fr: "Le yacht a peut-être été vendu ou retiré, ou le lien n’est pas correct." },
  browse: { nl: "Bekijk het aanbod", en: "Browse yachts", de: "Yachten ansehen", fr: "Voir les yachts" },
  home: { nl: "Naar de homepage", en: "Go to the homepage", de: "Zur Startseite", fr: "Retour à l’accueil" },
};

export const footerCopy = {
  explore: { nl: "Ontdek", en: "Explore", de: "Entdecken", fr: "Découvrir" },
  tagline: { nl: "Jachten kopen en verkopen met de zekerheid van een professional.", en: "Buying and selling yachts with a professional’s certainty.", de: "Yachten kaufen und verkaufen mit professioneller Sicherheit.", fr: "Acheter et vendre des yachts avec la sécurité d’un professionnel." },
  menu: { nl: "Menu", en: "Menu", de: "Menü", fr: "Menu" },
  close: { nl: "Menu sluiten", en: "Close menu", de: "Menü schließen", fr: "Fermer le menu" },
  open: { nl: "Menu openen", en: "Open menu", de: "Menü öffnen", fr: "Ouvrir le menu" },
  mobileNav: { nl: "Mobiele navigatie", en: "Mobile navigation", de: "Mobile Navigation", fr: "Navigation mobile" },
};
