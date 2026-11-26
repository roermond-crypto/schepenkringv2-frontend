import { routes } from "./content";
import { pwaBrandName } from "./navigation-brand";

export const servicePages = {
  aankopen: {
    label: "Koop met zekerheid",
    title: "Koop uw jacht via een proces dat helder, veilig en professioneel begeleid is.",
    description: `Van bezichtiging tot overdracht helpt ${pwaBrandName} je met de vragen en afspraken die bij de aankoop van een boot komen kijken.`,
    image: "/brand/buyer-hero.png",
    imageAlt: `Jacht uit de ${pwaBrandName}-aankoopgids`,
    action: { label: "Bekijk aanbod", href: routes.yachts },
    secondary: { label: "Maak een koperaccount", href: "/nl/auth/register?role=buyer" },
    highlights: [
      { title: "Juiste keuze", text: "Krijg onafhankelijk advies bij je aankoop." },
      { title: "Volledig begeleid", text: "Van het zoeken en bezichtigen tot de overdracht." },
      { title: "Volledig transparant", text: "Inzicht in documenten, keuring en de afhandeling." },
    ],
    notes: [
      { title: "Zorgeloze transacties", text: "Ondersteuning van overeenkomst tot overdracht." },
      { title: "Zekerheid bij elke transactie", text: "Krijg begeleiding bij het vastleggen en uitvoeren van afspraken." },
    ],
    overviewTitle: "Begeleiding volgens de richtlijnen van HISWA en NBMS.",
    overview: "Krijg hulp bij het beoordelen van de boot, het controleren van documenten en het vastleggen van de voorwaarden voor de overdracht.",
    sectionTitle: "Van eerste indruk tot overdracht.",
    guidanceImage: "/brand/buyer-guidance.png",
    guidanceTitle: "Weet waar je aan toe bent voordat je koopt.",
    guidanceText: "Bespreek open vragen over de boot, de documenten en eventuele keuringen voordat je de koop afrondt.",
    steps: [
      { title: "Breng je wensen in kaart", text: "Bepaal welk type boot, vaargebied en budget bij je passen." },
      { title: "Beoordeel de boot en de deal", text: "Bespreek de staat van de boot, de beschikbare documenten en eventuele voorwaarden voor een keuring." },
      { title: "Leg je afspraken vast", text: "Krijg ondersteuning bij de onderhandelingen en leg afspraken vast in een HISWA-koopovereenkomst." },
      { title: "Regel de betaling", text: "Gebruik een onafhankelijke derdenrekening en zorg dat de benodigde documenten klaarstaan." },
      { title: "Draag de boot over", text: "Loop de afspraken samen na en rond de overdracht af." },
    ],
  },
  verkopen: {
    label: "Boot verkopen met begeleiding",
    title: "Verkoop je boot met de regie van jezelf en de zekerheid van een professional.",
    description: "Houd zelf de regie en krijg hulp met de presentatie, het contact met kopers en de veilige afhandeling.",
    image: "/brand/seller-hero.png",
    imageAlt: `Jacht uit de ${pwaBrandName}-verkoopgids`,
    action: { label: "Start als verkoper", href: "/nl/auth/register?role=seller" },
    secondary: { label: "Bekijk de werkwijze", href: "#stappen" },
    highlights: [
      { title: "Begeleiding", text: "Je weet welke stappen volgen en krijgt hulp waar nodig." },
      { title: "Presentatie", text: "Presenteer je boot aan geïnteresseerde kopers." },
      { title: "Zekerheid", text: "Leg afspraken vast en rond de verkoop veilig af." },
    ],
    notes: [
      { title: "Sterkere marktpositie", text: "Een heldere presentatie helpt kopers je boot te beoordelen." },
      { title: "Veilige afronding", text: "Houd zicht op de afspraken, betaling en overdracht." },
    ],
    overviewTitle: "Een verkoopproces dat duidelijk is voor jou en de koper.",
    overview: "Bereid de verkoop voor met een heldere vraagprijs en een complete presentatie. Je houdt zicht op vragen, bezichtigingen en afspraken.",
    sectionTitle: "Van aanmelding tot overdracht.",
    guidanceImage: "/brand/seller-guidance.png",
    guidanceTitle: "Houd overzicht tot de verkoop is afgerond.",
    guidanceText: `${pwaBrandName} helpt je vragen van geïnteresseerden op te volgen en de afspraken, betaling en overdracht af te stemmen.`,
    steps: [
      { title: "Meld je boot aan", text: "Deel de belangrijkste gegevens van je boot en bespreek wat je met de verkoop wilt bereiken." },
      { title: "Bespreek de vraagprijs", text: "Breng de staat, uitrusting en historie van je boot in beeld en bespreek een passende prijs." },
      { title: "Presenteer je boot", text: "Maak de belangrijkste gegevens en foto’s beschikbaar voor geïnteresseerde kopers." },
      { title: "Volg interesse op", text: "Krijg hulp bij vragen van kopers, bezichtigingen en het bespreken van biedingen." },
      { title: "Rond de verkoop af", text: "Leg de afspraken vast en ontvang begeleiding bij betaling en overdracht." },
    ],
  },
} as const;

export const discoveryPages = {
  yachts: {
    label: "Jachten",
    title: "Vind een boot die bij je past.",
    description: "Bekijk het actuele aanbod of bepaal eerst welk type boot past bij hoe jij het water op wilt.",
    action: { label: "Bekijk het actuele aanbod", href: routes.yachts },
    sectionTitle: "Welk type boot zoek je?",
    items: [
      { title: "Motorjachten", text: "Voor langere vaartochten met ruimte om te verblijven.", image: "/images/sell-a-boat.webp" },
      { title: "Zeiljachten", text: "Voor wie graag op de wind vaart en actief aan boord is.", image: "/images/hero-sailing.webp" },
      { title: "Dagboten", text: "Voor korte tochten, open kuipen en dagen op het water.", image: "/images/buy-a-boat.webp" },
    ],
    followUp: { label: "Zo werkt aankopen", href: routes.buy },
  },
  harbors: {
    label: "Jachthavens",
    title: "Een haven voor je volgende tocht.",
    description: "Verken het jachthavenoverzicht en ontdek waar je op kunt letten bij het kiezen van een ligplaats.",
    action: { label: "Open het jachthavenoverzicht", href: routes.harbors },
    sectionTitle: "Waar wil je aanmeren?",
    items: [
      { title: "Vaargebied", text: "Kies een locatie met toegang tot de wateren waar je het liefst vaart.", image: "/images/hero-sailing.webp" },
      { title: "Ligplaats", text: "Vraag naar beschikbare plaatsen voor de lengte, breedte en diepgang van je boot.", image: "/images/explore-marinas.webp" },
      { title: "Voorzieningen", text: "Bekijk of je ter plekke stroom, water, onderhoud of winterstalling kunt regelen.", image: "/images/hero-harbor.webp" },
    ],
    followUp: { label: "Samenwerken als jachthaven", href: routes.contact },
  },
} as const;
