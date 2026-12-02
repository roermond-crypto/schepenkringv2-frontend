import { Select } from "./components/ui-select";
import { Anchor, ArrowRight, ArrowUpRight, MapPin, Plus, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublicHero } from "./components/public-hero";
import { InlineCms, InlineSections, InlineText } from "./components/inline-cms";
import { publishedPage } from "./cms-public";
import { contentLocale, intlLocale, type Locale as CmsLocale } from "./i18n";
import { VideoWalkthrough } from "./components/video-walkthrough";
import { publicYachtData } from "./marketplace-public";
import { imageProps, listingPath, metres, money, vesselName, type Facets, type ListingCard } from "./marketplace";
import { home, questions, tx } from "./public-content";
import { routes } from "./content";
import "./reference-home.css";

const typeNames: Record<string, Record<CmsLocale, string>> = {
  motor_yacht: { nl: "Motorjacht", en: "Motor yacht", de: "Motoryacht", fr: "Yacht à moteur" },
  sailing_yacht: { nl: "Zeiljacht", en: "Sailing yacht", de: "Segelyacht", fr: "Voilier" },
  tender: { nl: "Sloep / tender", en: "Launch / tender", de: "Schaluppe / Tender", fr: "Chaloupe / annexe" },
  rib: { nl: "RIB", en: "RIB", de: "RIB", fr: "Semi-rigide" },
  catamaran: { nl: "Catamaran", en: "Catamaran", de: "Katamaran", fr: "Catamaran" },
};
const typeName = (value: string, locale: CmsLocale) => typeNames[value]?.[locale] ?? value.replaceAll("_", " ").replace(/^./, char => char.toUpperCase());

const binding = {path: "/", key: "home", fields: {
  "hero.title": home.title.nl,
  "hero.description": home.description.nl,
  "cta.label": home.cta.nl, "cta.href": routes.buy,
  "body.title": home.bodyTitle.nl,
  "body.description": home.bodyText.nl,
}};

type FacetsWithStats = Facets & { total?: number; build_year?: { min: number | null; max: number | null } };

export async function HomePage({ locale = "nl" }: {locale?: CmsLocale} = {}) {
  const [published, list, facetRead] = await Promise.all([
    publishedPage("/" + locale, locale),
    publicYachtData<ListingCard[]>("?sort=newest"),
    publicYachtData<FacetsWithStats>("/filters"),
  ]);
  const t = (text: Parameters<typeof tx>[1]) => tx(locale, text);
  const local = (href: string) => href.replace(/^\/nl(?=\/|$)/, "/" + locale);
  const pageBinding = {...binding, fields: {...binding.fields,
    "hero.title": t(home.title), "hero.description": t(home.description), "cta.label": t(home.cta), "cta.href": local(routes.buy),
    "body.title": t(home.bodyTitle), "body.description": t(home.bodyText),
  }};
  const available = list.payload?.data ?? [];
  // Full rows only (3 per row on desktop) so a lone card never trails the grid.
  const listings = available.slice(0, available.length >= 3 ? Math.min(6, available.length - (available.length % 3)) : available.length);
  const facets = facetRead.payload?.data;
  const types = facets?.vessel_type ?? [];
  const number = new Intl.NumberFormat(intlLocale[locale]);
  const euro = (value: number) => new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency: "EUR", notation: value >= 1_000_000 ? "compact" : "standard", maximumFractionDigits: value >= 1_000_000 ? 1 : 0 }).format(value);
  const years = facets?.build_year?.min && facets.build_year.max ? `${facets.build_year.min}–${facets.build_year.max}` : undefined;
  const total = facets?.total ?? available.length;
  const prices = available.filter(item => item.status !== "sold" && item.asking_price_minor != null && item.currency === "EUR").map(item => item.asking_price_minor! / 100);
  const priceFrom = prices.length ? euro(Math.min(...prices)) : undefined;
  const priceTo = prices.length > 1 ? euro(Math.max(...prices)) : undefined;
  const typeMax = Math.max(1, ...types.map(item => item.count));
  const catalogue = `/${locale}/yachts`;
  const brandCount = facets?.make?.length ?? 0;

  return (
    <InlineCms locale={published?.locale === "fr" ? "fr" : contentLocale(locale)} nativeFallback={locale !== "nl"} binding={pageBinding} published={published}>
    <main id="inhoud" className="pb-page pb-home" lang={locale}>
      <PublicHero
        size="full"
        label={t(home.label)}
        title={pageBinding.fields["hero.title"]}
        accent={t(home.accent)}
        description={pageBinding.fields["hero.description"]}
        action={{ label: pageBinding.fields["cta.label"], href: local(routes.buy) }}
        secondary={{ label: t(home.secondary), href: local("/nl/verkopen/start") }}
        image="/images/hero-open-water.webp"
        imageAlt={t(home.imageAlt)}
      >
        <form className="pb-search" action={`/${locale}/yachts`} role="search" aria-label={t(home.search.title)}>
          <label><span>{t(home.search.type)}</span>
            <Select name="vessel_type[]" defaultValue="">
              <option value="">{t(home.search.any)}</option>
              {types.map(item => <option key={item.value} value={item.value}>{typeName(item.value, locale)} ({item.count})</option>)}
            </Select>
          </label>
          <label><span>{t(home.search.brand)}</span>
            <Select name="make" defaultValue="">
              <option value="">{t(home.search.anyBrand)}</option>
              {(facets?.make ?? []).map(item => <option key={item.value} value={item.value}>{item.value}</option>)}
            </Select>
          </label>
          <label><span>{t(home.search.price)}</span>
            <Select name="max_amount" defaultValue="">
              <option value="">{t(home.search.anyBudget)}</option>
              {[50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000].map(value => <option key={value} value={value}>{t(home.search.upTo)} {euro(value)}</option>)}
            </Select>
          </label>
          <label><span>{t(home.search.location)}</span>
            <Select name="location" defaultValue="">
              <option value="">{t(home.search.anyLocation)}</option>
              {(facets?.location ?? []).map(item => <option key={item.value} value={item.value}>{item.value}</option>)}
            </Select>
          </label>
          <input type="hidden" name="currency" value="EUR" />
          <button className="pb-btn pb-btn-accent" type="submit"><Search size={17} aria-hidden="true" />{t(home.search.submit)}</button>
        </form>
      </PublicHero>

      <section className="pb-trust" id="pb-next" aria-label="HISWA · NBMS">
        <ul className="pb-wrap">
          {home.trust.map(item => {
            const title = typeof item.title === "string" ? item.title : t(item.title);
            return <li key={title}><strong>{title}</strong><span>{t(item.text)}</span></li>;
          })}
        </ul>
      </section>

      <section className="pb-section pb-featured" aria-labelledby="featured-title">
        <div className="pb-wrap">
          <header className="pb-section-head pb-reveal">
            <div><p className="pb-kicker"><span className="pb-kicker-line" aria-hidden="true" />{t(home.featured.kicker)}</p><h2 id="featured-title" className="pb-h2">{t(home.featured.title)}</h2></div>
            <Link className="pb-link" href={`/${locale}/yachts`}>{t(home.featured.all)}<ArrowUpRight size={17} aria-hidden="true" /></Link>
          </header>
        </div>
        {listings.length ? <div className="pb-wrap"><div className="pb-yacht-grid">
          {listings.map(listing => {
            const image = listing.hero_image ? imageProps(listing.hero_image, listing.title, locale) : undefined;
            const price = listing.status === "sold" ? undefined : money(listing.asking_price_minor, listing.currency, locale) ?? t(home.featured.onRequest);
            const facts = [listing.build_year, metres(listing.loa_cm, locale), typeName(listing.vessel_type, locale)].filter(Boolean).join(" · ");
            return <article className="pb-yacht-card" key={listing.id}>
              <Link href={listingPath(locale, listing.slug)} className="pb-yacht-media" aria-label={listing.title}>
                {image?.src ? <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 420px" alt={image.alt} loading="lazy" /> : <span className="pb-yacht-placeholder"><Anchor size={34} aria-hidden="true" />{t(home.featured.photoSoon)}</span>}
                {price && <span className="pb-price-chip">{price}</span>}
              </Link>
              <div className="pb-yacht-body">
                <p className="pb-yacht-make">{[listing.make, listing.model].filter(Boolean).join(" ")}</p>
                <h3><Link href={listingPath(locale, listing.slug)}>{listing.title}</Link></h3>
                <p className="pb-yacht-facts">{facts}</p>
                {listing.location && <p className="pb-yacht-location"><MapPin size={14} aria-hidden="true" />{listing.location}</p>}
              </div>
            </article>;
          })}
        </div></div> : <div className="pb-wrap"><p className="pb-muted">{t(home.featured.empty)}</p></div>}
      </section>

      <section className="pb-section pb-audiences" aria-label={`${t(home.split.buy.kicker)} · ${t(home.split.sell.kicker)}`}>
        <div className="pb-wrap pb-audience-grid">
          {([["buy", "/brand/buyer-hero.png", local(routes.buy)], ["sell", "/brand/seller-hero.png", local("/nl/verkopen")]] as const).map(([key, image, href]) => {
            const copy = home.split[key];
            return <Link key={key} href={href} className="pb-audience pb-reveal">
              <span className="pb-audience-media"><Image src={image} alt="" fill sizes="(max-width: 900px) 100vw, 40vw" /></span>
              <span className="pb-audience-copy">
                <span className="pb-kicker"><span className="pb-kicker-line" aria-hidden="true" />{t(copy.kicker)}</span>
                <strong className="pb-h3">{t(copy.title)}</strong>
                <span className="pb-muted">{t(copy.text)}</span>
                <span className="pb-audience-cta">{t(copy.cta)}<ArrowRight size={16} aria-hidden="true" /></span>
              </span>
            </Link>;
          })}
        </div>
      </section>

      <section className="pb-section pb-how" aria-labelledby="how-title">
        <div className="pb-wrap pb-how-grid">
          <div className="pb-how-sticky">
            <p className="pb-kicker"><span className="pb-kicker-line" aria-hidden="true" />{t(home.how.kicker)}</p>
            <h2 id="how-title" className="pb-h2"><InlineText name="body.title" label="Sectiekop" fallback={pageBinding.fields["body.title"]} /></h2>
            <p className="pb-lead"><InlineText name="body.description" label="Sectietekst" fallback={pageBinding.fields["body.description"]} /></p>
            <figure className="pb-how-photo"><Image src="/brand/home-interior.png" alt="" fill sizes="(max-width: 900px) 100vw, 40vw" /></figure>
          </div>
          <ol className="pb-steps">
            {home.how.steps.map((step, index) => <li key={index} className="pb-reveal">
              <span className="pb-step-number">{String(index + 1).padStart(2, "0")}</span>
              <div><h3>{t(step.title)}</h3><p>{t(step.text)}</p></div>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="pb-stats" aria-labelledby="stats-title">
        <div className="pb-wrap pb-stats-grid">
          <div className="pb-stats-intro">
            <p className="pb-kicker"><span className="pb-kicker-line" aria-hidden="true" />{t(home.stats.kicker)}</p>
            <h2 id="stats-title" className="pb-h2">{t(home.stats.title).replace("{n}", number.format(total))}</h2>
            <p className="pb-stats-lead">{t(home.stats.lead)}</p>
            <div className="pb-stats-actions">
              <Link className="pb-btn pb-btn-light" href={catalogue}>{t(home.stats.browse)}<ArrowRight size={17} aria-hidden="true" /></Link>
              <Link className="pb-btn pb-btn-glass" href={local("/nl/verkopen/start")}>{t(home.stats.sell)}</Link>
            </div>
          </div>
          <div className="pb-bento">
            <Link className="pb-bento-card pb-bento-total pb-reveal" href={catalogue}>
              <span className="pb-bento-label">{t(home.stats.yachts)}</span>
              <strong className="pb-bento-number">{number.format(total)}</strong>
              {priceFrom && <span className="pb-bento-meta">{priceTo ? t(home.stats.range).replace("{from}", priceFrom).replace("{to}", priceTo) : t(home.stats.from).replace("{from}", priceFrom)}</span>}
              <span className="pb-bento-go" aria-hidden="true"><ArrowUpRight size={18} /></span>
            </Link>
            {types.length > 0 && <div className="pb-bento-card pb-bento-types pb-reveal">
              <span className="pb-bento-label">{t(home.stats.byType)}</span>
              <ul>{types.map(item => <li key={item.value}><Link href={`${catalogue}?vessel_type%5B%5D=${encodeURIComponent(item.value)}`}>
                <span className="pb-type-name">{vesselName(item.value, locale)}</span><span className="pb-type-count">{number.format(item.count)}</span>
                <span className="pb-type-bar" aria-hidden="true"><i style={{ width: `${Math.max(8, Math.round(item.count / typeMax * 100))}%` }} /></span>
              </Link></li>)}</ul>
            </div>}
            {(facets?.location?.length ?? 0) > 0 && <div className="pb-bento-card pb-bento-places pb-reveal">
              <span className="pb-bento-label">{t(home.stats.places)}</span>
              <ul>{facets!.location.map(item => <li key={item.value}><Link href={`${catalogue}?location=${encodeURIComponent(item.value)}`}><MapPin size={14} aria-hidden="true" />{item.value}<em>{number.format(item.count)}</em></Link></li>)}</ul>
            </div>}
            <div className="pb-bento-card pb-bento-facts pb-reveal">
              {years && <div><span className="pb-bento-label">{t(home.stats.years)}</span><strong>{years}</strong></div>}
              {brandCount > 0 && <div><span className="pb-bento-label">{t(home.stats.brands)}</span><strong>{number.format(brandCount)}</strong></div>}
              <div><span className="pb-bento-label">{t(home.stats.languages)}</span><strong>NL · EN · DE · FR</strong></div>
            </div>
          </div>
        </div>
      </section>

      <div className="pb-cms-sections"><InlineSections /></div>
      {(locale === "nl" || locale === "en") && <div className="pb-video"><VideoWalkthrough locale={locale} /></div>}

      <section className="pb-section pb-faq" aria-labelledby="faq-title">
        <div className="pb-wrap pb-faq-grid">
          <div>
            <h2 id="faq-title" className="pb-h2">{t(home.faqTitle)}</h2>
            <Link className="pb-link" href={`/${locale}/faq`}>{t(home.faqMore)}<ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="pb-accordion">
            {questions.map(item => <details key={item.question.nl} name="home-faq">
              <summary>{t(item.question)}<Plus size={20} aria-hidden="true" /></summary>
              <p>{t(item.answer)}</p>
            </details>)}
          </div>
        </div>
      </section>

      <section className="pb-closing" aria-labelledby="closing-title">
        <Image src="/images/hero-harbor.webp" alt="" fill sizes="100vw" />
        <div className="pb-closing-veil" aria-hidden="true" />
        <div className="pb-wrap pb-closing-inner pb-reveal">
          <p className="pb-kicker pb-kicker-light"><span className="pb-kicker-line" aria-hidden="true" />{t(home.closing.kicker)}</p>
          <h2 id="closing-title" className="pb-display">{t(home.closing.title)}</h2>
          <p className="pb-hero-lead">{t(home.closing.text)}</p>
          <div className="pb-actions">
            <Link className="pb-btn pb-btn-light" href={`/${locale}/yachts`}>{t(home.closing.browse)}<ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className="pb-btn pb-btn-glass" href={`/${locale}/verkopen/start`}>{t(home.closing.sell)}</Link>
          </div>
        </div>
      </section>
    </main>
    </InlineCms>
  );
}
