import { Anchor, ArrowRight, BadgeCheck, Compass, FileCheck, Sparkles, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublicHero } from "./components/public-hero";
import { InlineCms, InlineSections, InlineText } from "./components/inline-cms";
import { publishedPage } from "./cms-public";
import { VideoWalkthrough } from "./components/video-walkthrough";
import { liveSite, routes } from "./content";
import "./reference-home.css";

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

export async function HomePage() {
  const published = await publishedPage("/nl");
  return (
    <InlineCms binding={binding} published={published}>
    <main id="inhoud" className="reference-home">
      <PublicHero
        label="Veilige aankoop en verkoopbegeleiding"
        title={binding.fields["hero.title"]}
        description={binding.fields["hero.description"]}
        action={{ label: binding.fields["cta.label"], href: routes.buy }}
        secondary={{ label: "Verkoop mijn boot", href: "/nl/verkopen/start" }}
        image="/brand/home-hero.png"
        imageAlt="Begeleiding bij een jachtoverdracht"
        highlights={[
          { title: "HISWA", text: "Aangesloten bij de brancheorganisatie voor watersportbedrijven." },
          { title: "NBMS", text: "Begeleiding door gecertificeerde makelaars bij aankoop en verkoop." },
          { title: "Veiligheid", text: "De betaling verloopt via een onafhankelijke derdenrekening." },
        ]}
        notes={[
          { title: "Begeleiding met zekerheid", text: "Van het eerste contact tot de overdracht weet je wat de volgende stap is." },
          { title: "Zekerheid voor kopers", text: "Hulp bij de koopovereenkomst, betaling en overdracht." },
        ]}
        variant="reference"
      />

      <div className="reference-width reference-overview">
        {overview.map(({ icon: Icon, title, text }) => (
          <article key={title}>
            <span className="reference-icon"><Icon size={21} aria-hidden="true" /></span>
            <h2>{title}</h2><p>{text}</p>
          </article>
        ))}
      </div>

      <section className="reference-width reference-split reference-process" id="werkwijze" aria-labelledby="process-title">
        <figure className="reference-image reference-image-dark">
          <Image src="/brand/home-interior.png" alt="Interieur van een jacht" fill sizes="(max-width: 900px) 100vw, 50vw" />
          <figcaption><strong>Ontworpen voor duidelijkheid</strong><p>Een overzichtelijke bootpresentatie helpt serieuze kopers bij hun keuze.</p></figcaption>
        </figure>
        <div>
          <p className="eyebrow">Waarom dit werkt</p>
          <h2 id="process-title"><InlineText name="body.title" label="Sectiekop" fallback={binding.fields["body.title"]} /></h2>
          <p><InlineText name="body.description" label="Sectietekst" fallback={binding.fields["body.description"]} /></p>
          <ul className="reference-checklist">
            {advantages.map(text => <li key={text}><Sparkles size={19} aria-hidden="true" />{text}</li>)}
          </ul>
        </div>
      </section>

      <section className="reference-services" aria-labelledby="services-title">
        <div className="reference-width">
          <div className="reference-split reference-services-intro">
            <div><p className="eyebrow">Hoe wij helpen</p><h2 id="services-title">Van bootpresentatie tot veilige overdracht.</h2></div>
            <p>NauticSecure helpt kopers, verkopers en maritieme partners van de eerste interesse tot betaling en overdracht.</p>
          </div>
          <div className="reference-service-grid">
            {services.map(({ title, text }, index) => (
              <article key={title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{text}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="reference-width reference-split reference-safety" aria-labelledby="transfer-title">
        <div>
          <p className="eyebrow">Zekerheid en veiligheid</p>
          <h2 id="transfer-title">Afspraken vastleggen, veilig overdragen.</h2>
          <p>NauticSecure helpt je met de HISWA-overeenkomst en de betaling via een derdenrekening. Koper en verkoper houden zicht op de voortgang.</p>
          <div className="reference-audiences">
            <article><Users size={23} aria-hidden="true" /><h3>Voor kopers</h3><p>Bekijk de afspraken en voorwaarden voordat je de aankoop afrondt.</p></article>
            <article><FileCheck size={23} aria-hidden="true" /><h3>Voor verkopers</h3><p>Houd zicht op de afspraken en de vervolgstappen tot aan de overdracht.</p></article>
          </div>
        </div>
        <figure className="reference-image reference-image-light">
          <Image src="/brand/home-listing.png" alt="Presentatie van een jacht" fill sizes="(max-width: 900px) 100vw, 50vw" />
          <figcaption><strong>Vertrouwen door duidelijkheid</strong><p>Beide partijen kunnen zien wat is afgesproken en welke stap volgt.</p></figcaption>
        </figure>
      </section>

      <InlineSections />
      <VideoWalkthrough />

      <section className="reference-closing" aria-labelledby="closing-title">
        <div><p className="eyebrow">Koop en verkoop met zekerheid</p><h2 id="closing-title">Voor wie de aan- of verkoop professioneel wil regelen.</h2><p>Krijg ondersteuning bij je overeenkomst, betaling en overdracht.</p></div>
        <div className="button-group">
          <Link className="button button-primary" href={routes.yachts}>Bekijk het aanbod <ArrowRight size={17} aria-hidden="true" /></Link>
          <a className="button button-outline" href={liveSite + "/nl/auth"}>Begin met verkopen</a>
        </div>
      </section>
    </main>
    </InlineCms>
  );
}
