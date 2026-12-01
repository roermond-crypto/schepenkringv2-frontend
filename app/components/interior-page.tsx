import { Anchor, ArrowRight, ArrowUpRight, BadgeCheck, Mail, MapPin, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import { contentLocale, type Locale as CmsLocale } from "../i18n";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicHero } from "./public-hero";
import { InlineCms, InlineSections, InlineText } from "./inline-cms";
import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { VideoWalkthrough } from "./video-walkthrough";
import { BrokerContact } from "./broker-contact";
import { questions, routes } from "../content";
import { pwaBrandName } from "../navigation-brand";
import { discoveryPages, servicePages } from "../interior-content";
import "../reference-home.css";
import "../reference-interior.css";
import { localizedHref } from "../public-navigation";

const pages = {
  ...servicePages,
  ...discoveryPages,
  contact: { label: "Contact" },
  faq: { label: "Veelgestelde vragen" },
};

type PageProps = { params: Promise<{ slug: string; locale?: CmsLocale }> };
type Action = { label: string; href: string };
type DirectoryIntroProps = {
  label: string;
  title: string;
  description: string;
  action?: Action;
};

/** Public interior slugs; the [locale]/[slug] route is limited to these. */
export const interiorSlugs = Object.keys(pages);

/** Browser-tab titles for the English and German versions of the interior pages. */
const pageTitles: Record<string, { en: string; de: string }> = {
  aankopen: { en: "Buy with confidence", de: "Sicher kaufen" },
  verkopen: { en: "Sell your boat with guidance", de: "Boot mit Begleitung verkaufen" },
  yachts: { en: "Yachts", de: "Yachten" },
  harbors: { en: "Marinas", de: "Häfen" },
  contact: { en: "Contact", de: "Kontakt" },
  faq: { en: "Frequently asked questions", de: "Häufige Fragen" },
};

/** CMS SEO wins, but an empty CMS canonical or hreflang keeps the default. */
function withDefaults(published: Metadata, defaults: NonNullable<Metadata["alternates"]>): Metadata {
  return { ...published, alternates: { ...defaults, ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, value]) => value)) } };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, locale = "nl" } = await params;
  if (!Object.hasOwn(pages, slug)) notFound();
  const page = pages[slug as keyof typeof pages];
  const localized = locale === "nl" ? undefined : pageTitles[slug]?.[locale === "fr" ? "en" : locale];
  return {
    title: `${localized ?? page.label} | ${pwaBrandName}`,
    description: "description" in page ? page.description : undefined,
    alternates: localeAlternates(locale, "/" + slug),
    ...((slug === "aankopen" || slug === "verkopen") ? withDefaults(publishedMetadata(await publishedPage("/" + locale + "/" + slug, locale)), localeAlternates(locale, "/" + slug)) : {}),
  };
}

function DirectoryIntro({ label, title, description, action }: DirectoryIntroProps) {
  return (
    <section className="reference-directory-intro">
      <div className="reference-width">
        <p className="reference-directory-label"><Anchor size={16} aria-hidden="true" />{label}</p>
        <h1>{title}</h1>
        <p>{description}</p>
        {action && <Link className="button button-dark" href={action.href}>{action.label} <ArrowUpRight size={17} aria-hidden="true" /></Link>}
      </div>
    </section>
  );
}

function QuestionList() {
  return (
    <div className="faq-list reference-questions">
      {questions.map(({ question, answer }) => (
        <details key={question} name="vragen">
          <summary>{question}<Plus size={22} aria-hidden="true" /></summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}

export default async function InteriorPage({ params }: PageProps) {
  const { slug, locale = "nl" } = await params;
  const local = (href: string) => localizedHref(href, locale);
  if (slug === "aankopen" || slug === "verkopen") {
    const source = servicePages[slug];
    const page = {...source, action: {...source.action, href: local(source.action.href)}, secondary: {...source.secondary, href: local(source.secondary.href)}};
    const published = await publishedPage("/" + locale + "/" + slug, locale);
    const binding = {path: "/" + slug, key: slug === "aankopen" ? "buying" : "selling", fields: {
      "hero.title": page.title, "hero.description": page.description, "cta.label": page.action.label, "cta.href": page.action.href,
      "body.title": page.overviewTitle, "body.description": page.overview,
    }};
    return (
      <InlineCms locale={contentLocale(locale)} binding={binding} published={published}>
      <main id="inhoud" className="reference-home reference-interior">
        <PublicHero {...page} variant="reference" photoFirst={slug === "aankopen"} />
        {slug === "verkopen" && <section className="reference-width" style={{ paddingBlock: 30, display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between" }} aria-labelledby="quick-start-title">
          <div><p className="eyebrow">Eenvoudig beginnen</p><h2 id="quick-start-title">Verkoop mijn boot — Start in 1 minuut</h2><p>Een kort formulier. Details en foto's kun je later aanvullen.</p></div>
          <Link className="button button-dark" href={`/${locale}/verkopen/start`}>Start mijn aanmelding <ArrowRight size={17} aria-hidden="true" /></Link>
        </section>}
        <section className="reference-width reference-service-overview" aria-labelledby="overview-title">
          <div className="reference-service-heading">
            <p className="eyebrow">Begeleiding</p>
            <h2 id="overview-title"><InlineText name="body.title" label="Sectiekop" fallback={page.overviewTitle} /></h2>
            <p><InlineText name="body.description" label="Sectietekst" fallback={page.overview} /></p>
          </div>
          <div className="reference-service-benefits">
            {page.highlights.map(({ title, text }) => (
              <article key={title}><BadgeCheck size={23} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>
            ))}
          </div>
        </section>
        <section className="reference-services reference-interior-steps" id="stappen" aria-labelledby="steps-title">
          <div className="reference-width">
            <div className="reference-service-heading">
              <p className="eyebrow">De werkwijze</p>
              <h2 id="steps-title">{page.sectionTitle}</h2>
            </div>
            <ol className="reference-service-grid">
              {page.steps.map(({ title, text }, index) => (
                <li key={title}><article><span>{String(index + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{text}</p></article></li>
              ))}
            </ol>
          </div>
        </section>
        <section className="reference-width reference-split reference-safety" aria-labelledby="guidance-title">
          <figure className="reference-image reference-image-dark">
            <Image src={page.guidanceImage} alt="" fill sizes="(max-width: 760px) 100vw, 50vw" />
            <figcaption><strong>{page.notes[1].title}</strong><p>{page.notes[1].text}</p></figcaption>
          </figure>
          <div>
            <p className="eyebrow">Zekerheid en veiligheid</p>
            <h2 id="guidance-title">{page.guidanceTitle}</h2>
            <p>{page.guidanceText}</p>
          </div>
        </section>
        <InlineSections />
        <VideoWalkthrough initialAudience={slug === "aankopen" ? 1 : 2} />
        <section className="reference-width reference-service-faq" aria-labelledby="answers-title">
          <h2 id="answers-title">Veelgestelde vragen</h2>
          <QuestionList />
        </section>
        <section className="reference-closing" aria-labelledby="next-step-title">
          <div><p className="eyebrow">{page.label}</p><h2 id="next-step-title">Zet de volgende stap.</h2></div>
          <div className="button-group">
            <Link className="button button-primary" href={page.action.href}>{page.action.label}<ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className="button button-outline" href={local(routes.contact)}>Neem contact op</Link>
          </div>
        </section>
      </main>
      </InlineCms>
    );
  }

  if (slug === "harbors") {
    const page = discoveryPages[slug];
    return (
      <main id="inhoud" className="reference-home reference-interior">
        <DirectoryIntro {...page} />
        <section className="reference-width reference-directory-body" aria-labelledby="explore-title">
          <h2 id="explore-title">{page.sectionTitle}</h2>
          <div className="reference-directory-grid">
            {page.items.map(({ title, text, image }) => (
              <article className="discovery-card" key={title}>
                <div className="journey-image"><Image src={image} alt="" width={768} height={512} sizes="(max-width: 760px) 100vw, 33vw" /></div>
                <div className="journey-content"><div><h3>{title}</h3><p>{text}</p></div></div>
              </article>
            ))}
          </div>
          <Link className="text-link" href={local(page.followUp.href)}>{page.followUp.label} <ArrowRight size={17} aria-hidden="true" /></Link>
        </section>
      </main>
    );
  }

  if (slug === "contact") {
    return (
      <main id="inhoud" className="reference-home reference-interior">
        <section className="reference-contact-hero" aria-labelledby="contact-page-title">
          <Image src="/images/hero-harbor.webp" alt="" fill sizes="100vw" preload />
          <div className="reference-width">
            <p className="eyebrow">Contact</p>
            <h1 id="contact-page-title">{locale === "en" ? "Get in touch today" : "Vandaag informeren"}</h1>
            <p>{locale === "en" ? "Contact us about buying or selling a boat, or working together." : "Neem contact op over de aankoop of verkoop van een boot, of over samenwerken."}</p>
          </div>
        </section>
        <section className="reference-width reference-contact-grid" aria-labelledby="contact-title">
          <div className="reference-contact-card">
            <h2 id="contact-title">{locale === "en" ? "Send an enquiry" : "Een aanvraag sturen"}</h2>
            <p>{locale === "en" ? "Ask your question using the contact form." : "Stel je vraag via het contactformulier."}</p>
            <BrokerContact locale={locale} />
          </div>
          <div className="reference-contact-card">
            <h2>Contactgegevens</h2>
            {pwaBrandName === "NauticSecure" ? <ul className="contact-list">
              <li><Mail size={22} aria-hidden="true" /><div><h3>E-mail</h3><a href="mailto:info@nauticsecure.nl">info@nauticsecure.nl</a></div></li>
              <li><Phone size={22} aria-hidden="true" /><div><h3>Telefoon</h3><a href="tel:+31320711340">+31 320 711 340</a></div></li>
              <li><MapPin size={22} aria-hidden="true" /><div><h3>Adres</h3><address>Hertenerweg 2<br />6049 AA Herten</address></div></li>
            </ul> : <p>{locale === "en" ? "Use the form to contact Schepenkring." : "Gebruik het formulier om contact op te nemen met Schepenkring."}</p>}
          </div>
        </section>
      </main>
    );
  }

  if (slug === "faq") {
    return (
      <main id="inhoud" className="reference-home reference-interior">
        <DirectoryIntro label="FAQ" title="Veelgestelde vragen" description="Lees meer over begeleiding, betalen en het kopen of verkopen van een boot." />
        <section className="reference-width reference-service-faq" aria-labelledby="answers-title">
          <h2 id="answers-title">Kopen en verkopen</h2>
          <QuestionList />
          <Link className="text-link" href={local(routes.contact)}>Stel een andere vraag <ArrowRight size={17} aria-hidden="true" /></Link>
        </section>
      </main>
    );
  }

  notFound();
}
