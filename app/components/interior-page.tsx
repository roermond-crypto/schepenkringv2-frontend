import { ArrowRight, ArrowUpRight, Check, Mail, MapPin, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { contentLocale, type Locale as CmsLocale } from "../i18n";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicHero } from "./public-hero";
import { InlineCms, InlineSections, InlineText } from "./inline-cms";
import { localeAlternates, publishedMetadata, publishedPage } from "../cms-public";
import { VideoWalkthrough } from "./video-walkthrough";
import { BrokerContact } from "./broker-contact";
import { routes } from "../content";
import { pwaBrandName } from "../navigation-brand";
import { common, contact, faqPage, harbors, questions, servicePages, tx, type L } from "../public-content";
import "../reference-home.css";
import { localizedHref } from "../public-navigation";

/** Public interior slugs; the [locale]/[slug] route is limited to these. */
export const interiorSlugs = ["aankopen", "verkopen", "harbors", "contact", "faq"];

type PageProps = { params: Promise<{ slug: string; locale?: CmsLocale }> };

/** Browser-tab titles per language. */
const pageTitles: Record<string, L> = {
  aankopen: { nl: "Koop met zekerheid", en: "Buy with confidence", de: "Sicher kaufen", fr: "Acheter en toute confiance" },
  verkopen: { nl: "Boot verkopen met begeleiding", en: "Sell your boat with guidance", de: "Boot mit Begleitung verkaufen", fr: "Vendre votre bateau, accompagné" },
  harbors: { nl: "Jachthavens", en: "Marinas", de: "Yachthäfen", fr: "Ports de plaisance" },
  contact: { nl: "Contact", en: "Contact", de: "Kontakt", fr: "Contact" },
  faq: { nl: "Veelgestelde vragen", en: "Frequently asked questions", de: "Häufige Fragen", fr: "Questions fréquentes" },
};

/** CMS SEO wins, but an empty CMS canonical or hreflang keeps the default. */
function withDefaults(published: Metadata, defaults: NonNullable<Metadata["alternates"]>): Metadata {
  return { ...published, alternates: { ...defaults, ...Object.fromEntries(Object.entries(published.alternates ?? {}).filter(([, value]) => value)) } };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, locale = "nl" } = await params;
  if (!interiorSlugs.includes(slug)) notFound();
  const service = slug === "aankopen" || slug === "verkopen" ? servicePages[slug] : undefined;
  return {
    title: `${tx(locale, pageTitles[slug])} | ${pwaBrandName}`,
    description: service ? tx(locale, service.description) : undefined,
    alternates: localeAlternates(locale, "/" + slug),
    ...(service ? withDefaults(publishedMetadata(await publishedPage("/" + locale + "/" + slug, locale)), localeAlternates(locale, "/" + slug)) : {}),
  };
}

function Kicker({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <p className={`pb-kicker${light ? " pb-kicker-light" : ""}`}><span className="pb-kicker-line" aria-hidden="true" />{children}</p>;
}

function QuestionList({ locale }: { locale: CmsLocale }) {
  return (
    <div className="pb-accordion">
      {questions.map(({ question, answer }) => (
        <details key={question.nl} name="vragen">
          <summary>{tx(locale, question)}<Plus size={20} aria-hidden="true" /></summary>
          <p>{tx(locale, answer)}</p>
        </details>
      ))}
    </div>
  );
}

function Closing({ locale, kicker, action }: { locale: CmsLocale; kicker: string; action: { label: string; href: string } }) {
  return <section className="pb-closing pb-closing-compact" aria-labelledby="next-step-title">
    <Image src="/images/hero-open-water.webp" alt="" fill sizes="100vw" />
    <div className="pb-closing-veil" aria-hidden="true" />
    <div className="pb-wrap pb-closing-inner pb-reveal">
      <Kicker light>{kicker}</Kicker>
      <h2 id="next-step-title" className="pb-display">{tx(locale, common.nextStep)}</h2>
      <div className="pb-actions">
        <Link className="pb-btn pb-btn-light" href={action.href}>{action.label}<ArrowRight size={17} aria-hidden="true" /></Link>
        <Link className="pb-btn pb-btn-glass" href={localizedHref(routes.contact, locale)}>{tx(locale, common.contactUs)}</Link>
      </div>
    </div>
  </section>;
}

export default async function InteriorPage({ params }: PageProps) {
  const { slug, locale = "nl" } = await params;
  const t = (text: L) => tx(locale, text);
  const local = (href: string) => href.startsWith("#") ? href : localizedHref(href, locale);

  if (slug === "aankopen" || slug === "verkopen") {
    const page = servicePages[slug];
    const action = { label: t(page.action.label), href: local(page.action.href) };
    const secondary = { label: t(page.secondary.label), href: local(page.secondary.href) };
    const published = await publishedPage("/" + locale + "/" + slug, locale);
    const binding = {path: "/" + slug, key: slug === "aankopen" ? "buying" : "selling", fields: {
      "hero.title": t(page.title), "hero.description": t(page.description), "cta.label": action.label, "cta.href": action.href,
      "body.title": t(page.overviewTitle), "body.description": t(page.overview),
    }};
    return (
      <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={binding} published={published}>
      <main id="inhoud" className="pb-page pb-interior" lang={locale}>
        <PublicHero label={t(page.label)} title={t(page.title)} accent={t(page.accent)} description={t(page.description)} action={action} secondary={secondary} image={page.image} imageAlt={t(page.imageAlt)} />

        {slug === "verkopen" && <section className="pb-quickstart" id="pb-next" aria-labelledby="quick-start-title">
          <div className="pb-wrap pb-quickstart-inner">
            <div><Kicker>{t(common.quickKicker)}</Kicker><h2 id="quick-start-title" className="pb-h3">{t(common.quickTitle)}</h2><p className="pb-muted">{t(common.quickText)}</p></div>
            <Link className="pb-btn pb-btn-dark" href={`/${locale}/verkopen/start`}>{action.label}<ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        </section>}

        <section className="pb-section pb-overview" id={slug === "aankopen" ? "pb-next" : undefined} aria-labelledby="overview-title">
          <div className="pb-wrap pb-overview-grid">
            <div className="pb-reveal">
              <Kicker>{t(common.guidance)}</Kicker>
              <h2 id="overview-title" className="pb-h2"><InlineText name="body.title" label="Sectiekop" fallback={binding.fields["body.title"]} /></h2>
              <p className="pb-lead"><InlineText name="body.description" label="Sectietekst" fallback={binding.fields["body.description"]} /></p>
            </div>
            <ul className="pb-feature-list">
              {page.highlights.map(({ title, text }) => (
                <li key={title.nl} className="pb-reveal"><span className="pb-feature-icon" aria-hidden="true"><Check size={18} /></span><div><h3>{t(title)}</h3><p>{t(text)}</p></div></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="pb-section pb-timeline-section" id="stappen" aria-labelledby="steps-title">
          <div className="pb-wrap">
            <header className="pb-section-head pb-reveal"><div><Kicker light>{t(common.steps)}</Kicker><h2 id="steps-title" className="pb-h2">{t(page.sectionTitle)}</h2></div></header>
            <ol className="pb-timeline">
              {page.steps.map(({ title, text }, index) => (
                <li key={title.nl} className="pb-reveal"><span className="pb-step-number">{String(index + 1).padStart(2, "0")}</span><h3>{t(title)}</h3><p>{t(text)}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="pb-section" aria-labelledby="guidance-title">
          <div className="pb-wrap pb-feature-split">
            <figure className="pb-feature-photo pb-reveal"><Image src={page.guidanceImage} alt="" fill sizes="(max-width: 900px) 100vw, 45vw" /></figure>
            <div className="pb-reveal">
              <Kicker>{t(common.safety)}</Kicker>
              <h2 id="guidance-title" className="pb-h2">{t(page.guidanceTitle)}</h2>
              <p className="pb-lead">{t(page.guidanceText)}</p>
              <Link className="pb-link" href={action.href}>{action.label}<ArrowUpRight size={17} aria-hidden="true" /></Link>
            </div>
          </div>
        </section>

        <div className="pb-cms-sections"><InlineSections /></div>
        {(locale === "nl" || locale === "en") && <div className="pb-video"><VideoWalkthrough initialAudience={slug === "aankopen" ? 1 : 2} locale={locale} /></div>}

        <section className="pb-section pb-faq" aria-labelledby="answers-title">
          <div className="pb-wrap pb-faq-grid">
            <div><h2 id="answers-title" className="pb-h2">{t(faqPage.title)} <em>{t(faqPage.accent)}</em></h2></div>
            <QuestionList locale={locale} />
          </div>
        </section>
        <Closing locale={locale} kicker={t(page.label)} action={action} />
      </main>
      </InlineCms>
    );
  }

  if (slug === "harbors") {
    return (
      <main id="inhoud" className="pb-page pb-interior" lang={locale}>
        <PublicHero editable={false} label={t(harbors.label)} title={t(harbors.title)} accent={t(harbors.accent)} description={t(harbors.description)} action={{ label: t(harbors.followUp), href: local(routes.contact) }} image="/images/hero-harbor.webp" imageAlt="" />
        <section className="pb-section" id="pb-next" aria-labelledby="explore-title">
          <div className="pb-wrap">
            <header className="pb-section-head pb-reveal"><div><Kicker>{t(harbors.label)}</Kicker><h2 id="explore-title" className="pb-h2">{t(harbors.sectionTitle)}</h2></div></header>
            <div className="pb-card-grid">
              {harbors.items.map(({ title, text, image }, index) => (
                <article className="pb-photo-card pb-reveal" key={title.nl}>
                  <div className="pb-photo-card-media"><Image src={image} alt="" fill sizes="(max-width: 760px) 100vw, 33vw" /><span className="pb-step-number">{String(index + 1).padStart(2, "0")}</span></div>
                  <h3>{t(title)}</h3><p>{t(text)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <Closing locale={locale} kicker={t(harbors.label)} action={{ label: t(harbors.followUp), href: local(routes.contact) }} />
      </main>
    );
  }

  if (slug === "contact") {
    return (
      <main id="inhoud" className="pb-page pb-interior" lang={locale}>
        <PublicHero editable={false} label={t(contact.kicker)} title={t(contact.title)} accent={t(contact.accent)} description={t(contact.text)} image="/images/hero-harbor.webp" imageAlt="" />
        <section className="pb-section pb-contact" id="pb-next" aria-labelledby="contact-title">
          <div className="pb-wrap pb-contact-grid">
            <div className="pb-contact-card">
              <h2 id="contact-title" className="pb-h3">{t(contact.formTitle)}</h2>
              <p className="pb-muted">{t(contact.formText)}</p>
              <BrokerContact locale={locale} />
            </div>
            <aside className="pb-contact-aside">
              <h2 className="pb-h3">{t(contact.details)}</h2>
              {pwaBrandName === "NauticSecure" ? <ul className="pb-contact-list">
                <li><span className="pb-feature-icon" aria-hidden="true"><Mail size={18} /></span><div><h3>{t(contact.email)}</h3><a href="mailto:info@nauticsecure.nl">info@nauticsecure.nl</a></div></li>
                <li><span className="pb-feature-icon" aria-hidden="true"><Phone size={18} /></span><div><h3>{t(contact.phone)}</h3><a href="tel:+31320711340">+31 320 711 340</a></div></li>
                <li><span className="pb-feature-icon" aria-hidden="true"><MapPin size={18} /></span><div><h3>{t(contact.address)}</h3><address>Hertenerweg 2<br />6049 AA Herten</address></div></li>
              </ul> : <p>{t(contact.otherBrand)}</p>}
              <figure className="pb-contact-photo"><Image src="/images/explore-marinas.webp" alt="" fill sizes="(max-width: 900px) 100vw, 30vw" /></figure>
            </aside>
          </div>
        </section>
      </main>
    );
  }

  if (slug === "faq") {
    return (
      <main id="inhoud" className="pb-page pb-interior" lang={locale}>
        <PublicHero editable={false} label="FAQ" title={t(faqPage.title)} accent={t(faqPage.accent)} description={t(faqPage.text)} image="/images/hero-sailing.webp" imageAlt="" />
        <section className="pb-section pb-faq" id="pb-next" aria-labelledby="answers-title">
          <div className="pb-wrap pb-faq-grid">
            <div><h2 id="answers-title" className="pb-h2">{t(faqPage.group)}</h2><Link className="pb-link" href={local(routes.contact)}>{t(faqPage.ask)}<ArrowRight size={17} aria-hidden="true" /></Link></div>
            <QuestionList locale={locale} />
          </div>
        </section>
      </main>
    );
  }

  notFound();
}
