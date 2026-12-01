import { Anchor, ArrowRight, BadgeCheck, Compass, FileCheck, Sparkles, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublicHero } from "./components/public-hero";
import { InlineCms, InlineSections, InlineText } from "./components/inline-cms";
import { publishedPage } from "./cms-public";
import { contentLocale, type Locale as CmsLocale } from "./i18n";
import { VideoWalkthrough } from "./components/video-walkthrough";
import { routes } from "./content";
import "./reference-home.css";
import { pwaBrandName } from "./navigation-brand";

const overview = [
  { icon: Anchor, title: "Wie wij zijn", text: "NauticSecure helpt particulieren bij de aan- en verkoop van pleziervaartuigen, met ervaring vanuit HISWA en NBMS." },
  { icon: Compass, title: "Wat wij doen", text: "We brengen informatie over de boot, de belangstelling en het verkoopproces bij elkaar, zodat je weet wat de volgende stap is." },
  { icon: BadgeCheck, title: "Waarom met ons werken", text: "Je weet welke afspraken zijn gemaakt en krijgt ondersteuning van ervaren makelaars op de momenten die ertoe doen." },
];

const advantages = [
  "Een complete en duidelijke presentatie van de boot",
  "Inzicht in de stappen van interesse tot aankoop",
  "Ondersteuning voor verkopers en maritieme partners",
  "Duidelijke informatie voordat het eerste gesprek begint",
];

const services = [
  { title: "Professionele presentatie", text: "Foto’s, specificaties en informatie over de staat van de boot helpen kopers om het aanbod te beoordelen." },
  { title: "Inzicht in belangstelling", text: "Houd overzicht over vragen en bezichtigingen en weet waar opvolging nodig is." },
  { title: "Zekerheid bij de overdracht", text: "NauticSecure helpt bij de afspraken, de betaling en de overdracht van de boot." },
];

const binding = {path: "/", key: "home", fields: {
  "hero.title": "Koop en verkoop als particulier met de zekerheid van een professional.",
  "hero.description": "Met een HISWA-contract, een onafhankelijke derdenrekening en NBMS-begeleiding houd je zelf de regie. Je krijgt professionele ondersteuning zonder de volledige makelaarskosten.",
  "cta.label": "Start met kopen", "cta.href": routes.buy,
  "body.title": "Een duidelijk proces voor koper en verkoper.",
  "body.description": "Een complete bootpresentatie en heldere vervolgstappen helpen beide partijen beslissen. NauticSecure ondersteunt het traject vanaf de eerste interesse.",
}};

export async function HomePage({ locale = "nl" }: {locale?: CmsLocale} = {}) {
  const published = await publishedPage("/" + locale, locale);
  const en = locale === "en";
  const text = (nl: string, english: string) => (en ? english : nl).replaceAll("NauticSecure", pwaBrandName);
  const local = (href: string) => href.replace(/^\/nl(?=\/|$)/, "/" + locale);
  const pageBinding = {...binding, fields: {...binding.fields,
    "hero.title": text(binding.fields["hero.title"], "Buy and sell privately with professional guidance."),
    "hero.description": text(binding.fields["hero.description"], "Stay in control with support for the agreement, payment and transfer of your boat."),
    "cta.label": text(binding.fields["cta.label"], "Start buying"), "cta.href":local(routes.buy),
    "body.title": text(binding.fields["body.title"], "A clear process for buyers and sellers."),
    "body.description": text(binding.fields["body.description"], "A complete boat presentation and clear next steps help both parties make decisions."),
  }};
  const intro = en ? [
    {icon:Anchor,title:"Who we are",text:`${pwaBrandName} supports private boat buyers and sellers.`},
    {icon:Compass,title:"What we do",text:"We bring boat information, enquiries and the sales process together so you know what comes next."},
    {icon:BadgeCheck,title:"Why work with us",text:"Keep track of agreements and get professional support when you need it."},
  ] : overview;
  const benefits = en ? ["A complete and clear boat presentation", "Visibility from first enquiry to purchase", "Support for sellers and maritime partners", "Clear information before the first conversation"] : advantages;
  const offerings = en ? [
    {title:"Professional presentation",text:"Photos, specifications and condition details help buyers assess the boat."},
    {title:"Track enquiries",text:"Keep an overview of questions, viewings and follow-up."},
    {title:"Confidence at transfer",text:"Get support with agreements, payment and transfer."},
  ] : services;
  return (
    <InlineCms locale={contentLocale(locale)} nativeFallback={en} binding={pageBinding} published={published}>
    <main id="inhoud" className="reference-home" lang={locale}>
      <PublicHero
        label={text("Veilige aankoop en verkoopbegeleiding", "Guidance for buying and selling safely")}
        title={pageBinding.fields["hero.title"]}
        description={pageBinding.fields["hero.description"]}
        action={{ label: pageBinding.fields["cta.label"], href: local(routes.buy) }}
        secondary={{ label: text("Verkoop mijn boot", "Sell my boat"), href: local("/nl/verkopen/start") }}
        image="/brand/home-hero.png"
        imageAlt={text("Begeleiding bij een jachtoverdracht", "Guidance during a yacht transfer")}
        highlights={[
          { title: "HISWA", text: text("Aangesloten bij de brancheorganisatie voor watersportbedrijven.", "The trade association for watersports businesses.") },
          { title: "NBMS", text: text("Begeleiding door gecertificeerde makelaars bij aankoop en verkoop.", "Guidance from certified brokers when buying and selling.") },
          { title: text("Veiligheid", "Security"), text: text("De betaling verloopt via een onafhankelijke derdenrekening.", "Payment through an independent escrow account.") },
        ]}
        notes={[
          { title: text("Begeleiding met zekerheid", "Guidance with confidence"), text: text("Van het eerste contact tot de overdracht weet je wat de volgende stap is.", "Know the next step from first contact to transfer.") },
          { title: text("Zekerheid voor kopers", "Confidence for buyers"), text: text("Hulp bij de koopovereenkomst, betaling en overdracht.", "Support with the purchase agreement, payment and transfer.") },
        ]}
        variant="reference"
      />

      <div className="reference-width reference-overview">
        {intro.map(({ icon: Icon, title, text }) => (
          <article key={title}>
            <span className="reference-icon"><Icon size={21} aria-hidden="true" /></span>
            <h2>{title}</h2><p>{text.replaceAll("NauticSecure", pwaBrandName)}</p>
          </article>
        ))}
      </div>

      <section className="reference-width reference-split reference-process" id="werkwijze" aria-labelledby="process-title">
        <figure className="reference-image reference-image-dark">
          <Image src="/brand/home-interior.png" alt="Interieur van een jacht" fill sizes="(max-width: 900px) 100vw, 50vw" />
          <figcaption><strong>{text("Ontworpen voor duidelijkheid", "Designed for clarity")}</strong><p>{text("Een overzichtelijke bootpresentatie helpt serieuze kopers bij hun keuze.", "A clear boat presentation helps serious buyers decide.")}</p></figcaption>
        </figure>
        <div>
          <p className="eyebrow">{text("Waarom dit werkt", "Why it works")}</p>
          <h2 id="process-title"><InlineText name="body.title" label="Sectiekop" fallback={pageBinding.fields["body.title"]} /></h2>
          <p><InlineText name="body.description" label="Sectietekst" fallback={pageBinding.fields["body.description"]} /></p>
          <ul className="reference-checklist">
            {benefits.map(text => <li key={text}><Sparkles size={19} aria-hidden="true" />{text}</li>)}
          </ul>
        </div>
      </section>

      <section className="reference-services" aria-labelledby="services-title">
        <div className="reference-width">
          <div className="reference-split reference-services-intro">
            <div><p className="eyebrow">{text("Hoe wij helpen", "How we help")}</p><h2 id="services-title">{text("Van bootpresentatie tot veilige overdracht.", "From boat presentation to a secure transfer.")}</h2></div>
            <p>{text("NauticSecure helpt kopers, verkopers en maritieme partners van de eerste interesse tot betaling en overdracht.", "NauticSecure supports buyers, sellers and maritime partners from first enquiry to payment and transfer.")}</p>
          </div>
          <div className="reference-service-grid">
            {offerings.map(({ title, text }, index) => (
              <article key={title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{text.replaceAll("NauticSecure", pwaBrandName)}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="reference-width reference-split reference-safety" aria-labelledby="transfer-title">
        <div>
          <p className="eyebrow">{text("Zekerheid en veiligheid", "Confidence and security")}</p>
          <h2 id="transfer-title">{text("Afspraken vastleggen, veilig overdragen.", "Clear agreements and a secure transfer.")}</h2>
          <p>{text("NauticSecure helpt je met de HISWA-overeenkomst en de betaling via een derdenrekening. Koper en verkoper houden zicht op de voortgang.", "NauticSecure supports the agreement and escrow payment. Buyers and sellers can follow progress.")}</p>
          <div className="reference-audiences">
            <article><Users size={23} aria-hidden="true" /><h3>{text("Voor kopers", "For buyers")}</h3><p>{text("Bekijk de afspraken en voorwaarden voordat je de aankoop afrondt.", "Review agreements and terms before completing your purchase.")}</p></article>
            <article><FileCheck size={23} aria-hidden="true" /><h3>{text("Voor verkopers", "For sellers")}</h3><p>{text("Houd zicht op de afspraken en de vervolgstappen tot aan de overdracht.", "Keep track of agreements and next steps through to transfer.")}</p></article>
          </div>
        </div>
        <figure className="reference-image reference-image-light">
          <Image src="/brand/home-listing.png" alt="Presentatie van een jacht" fill sizes="(max-width: 900px) 100vw, 50vw" />
          <figcaption><strong>{text("Vertrouwen door duidelijkheid", "Trust through clarity")}</strong><p>{text("Beide partijen kunnen zien wat is afgesproken en welke stap volgt.", "Both parties can see the agreements and the next step.")}</p></figcaption>
        </figure>
      </section>

      <InlineSections />
      <VideoWalkthrough locale={locale} />

      <section className="reference-closing" aria-labelledby="closing-title">
        <div><p className="eyebrow">{text("Koop en verkoop met zekerheid", "Buy and sell with confidence")}</p><h2 id="closing-title">{text("Voor wie de aan- of verkoop professioneel wil regelen.", "Professional support for your purchase or sale.")}</h2><p>{text("Krijg ondersteuning bij je overeenkomst, betaling en overdracht.", "Get support with your agreement, payment and transfer.")}</p></div>
        <div className="button-group">
          <Link className="button button-primary" href={local(routes.yachts)}>{text("Bekijk het aanbod", "Browse yachts")} <ArrowRight size={17} aria-hidden="true" /></Link>
          <Link className="button button-outline" href={local("/nl/auth/register")}>{text("Begin met verkopen", "Start selling")}</Link>
        </div>
      </section>
    </main>
    </InlineCms>
  );
}
