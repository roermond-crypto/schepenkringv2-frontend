import { availabilityTone, imageProps, labelFor, listingStatus, metres, money, type PublicListing } from "../marketplace";
import type { ReactNode } from "react";
import { BedDouble, Calendar, Compass, Fuel, Gauge, MapPin, MoveHorizontal, Ruler, Ship, Waves } from "lucide-react";
import { MarketplaceGallery } from "./marketplace-gallery";
import { translate, type Locale } from "../i18n";
import { fieldSum, fieldValue, findField, localizedDescription, materialLabel, presentSpecifications, vesselTypeLabel } from "../yacht-specs";

export type ListingPresentationData = Pick<PublicListing, "title" | "status" | "location" | "asking_price_minor" | "currency" | "images" | "description" | "yacht" | "specifications">;

/** Key facts shown as cards under the gallery; only values that exist. */
function keyFacts(data: ListingPresentationData, locale: Locale) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const specs = data.specifications ?? [];
  const yacht = data.yacht;
  const number = new Intl.NumberFormat(locale === "nl" ? "nl-NL" : locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "en-GB");
  const engines = findField(specs, "number_of_engines");
  const power = specs.find(section => section.section_key === "engines")?.fields.filter(field => field.field_key === "engine_power_hp" && typeof field.value === "number") ?? [];
  const totalHp = power.reduce((sum, field) => sum + (field.value as number), 0);
  const engineCount = typeof engines?.value === "number" ? engines.value : power.length || null;
  const fuelField = findField(specs, "engine_fuel");
  const berths = fieldSum(specs, ["berths_fixed", "berths_extra"]);
  const category = findField(specs, "boat_category");
  const cruise = findField(specs, "cruising_speed_kmh") ?? findField(specs, "cruising_speed_kn");
  const hp = { nl: "pk", en: "hp", de: "PS", fr: "ch" }[locale];
  const facts: { icon: ReactNode; label: string; value: string | null | undefined }[] = [
    { icon: <Calendar size={18} />, label: t("Bouwjaar", "Build year", "Baujahr", "Année"), value: yacht.build_year ? String(yacht.build_year) : null },
    { icon: <Ruler size={18} />, label: t("Lengte", "Length", "Länge", "Longueur"), value: metres(yacht.loa_cm, locale) },
    { icon: <MoveHorizontal size={18} />, label: t("Breedte", "Beam", "Breite", "Largeur"), value: metres(yacht.beam_cm, locale) },
    { icon: <Waves size={18} />, label: t("Diepgang", "Draft", "Tiefgang", "Tirant d’eau"), value: metres(yacht.draft_cm, locale) },
    { icon: <Gauge size={18} />, label: engineCount && engineCount > 1 ? t("Motoren", "Engines", "Motoren", "Moteurs") : t("Motor", "Engine", "Motor", "Moteur"), value: totalHp ? `${engineCount && engineCount > 1 ? engineCount + " × " : ""}${number.format(engineCount && engineCount > 1 ? totalHp / power.length : totalHp)} ${hp}` : engineCount ? String(engineCount) : null },
    { icon: <Fuel size={18} />, label: t("Brandstof", "Fuel", "Kraftstoff", "Carburant"), value: fuelField ? fieldValue(fuelField, locale) : null },
    { icon: <BedDouble size={18} />, label: t("Slaapplaatsen", "Berths", "Kojen", "Couchages"), value: berths != null ? number.format(berths) : null },
    { icon: <Compass size={18} />, label: t("Kruissnelheid", "Cruising speed", "Reisegeschwindigkeit", "Vitesse de croisière"), value: cruise ? fieldValue(cruise, locale) : null },
    { icon: <Ship size={18} />, label: t("Categorie", "Category", "Kategorie", "Catégorie"), value: category ? fieldValue(category, locale) : vesselTypeLabel(yacht.vessel_type, locale) },
    { icon: <Ship size={18} />, label: t("Rompmateriaal", "Hull material", "Rumpfmaterial", "Matériau de coque"), value: materialLabel(yacht.hull_material, locale) },
  ];
  return facts.filter(fact => fact.value);
}

export function SpecificationGroups({ data, locale, openFirst = 2 }: { data: Pick<ListingPresentationData, "specifications">; locale: Locale; openFirst?: number }) {
  const groups = presentSpecifications(data.specifications ?? [], locale);
  return <div className="ym-specs">{groups.map((group, index) => <details key={group.key} className="ym-spec-group" open={index < openFirst}>
    <summary><span>{group.title}</span><span className="ym-spec-count">{group.rows.length + group.instances.reduce((sum, item) => sum + item.rows.length, 0)}</span></summary>
    {group.rows.length > 0 && <dl className={group.checklist ? "ym-spec-list ym-spec-checklist" : "ym-spec-list"}>{group.rows.map(row => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>}
    {group.instances.map((instance, position) => <div key={position} className="ym-spec-instance">{instance.title && <h4>{instance.title}</h4>}<dl className="ym-spec-list">{instance.rows.map(row => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl></div>)}
  </details>)}</div>;
}

/** Public advert layout (also used as broker preview with `preview`). `children` fill the sticky action column, `media` sits under the description. */
export function ListingPresentation({ data, children, media, preview = false, locale = "nl", reference, back }: { data: ListingPresentationData; children?: ReactNode; media?: ReactNode; preview?: boolean; locale?: Locale; reference?: string | null; back?: ReactNode }) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  const yacht = data.yacht;
  const sold = data.status === "sold";
  const vat = findField(data.specifications ?? [], "vat_status");
  const ref = reference ?? (findField(data.specifications ?? [], "public_reference")?.value as string | undefined);
  const price = money(data.asking_price_minor, data.currency, locale);
  const facts = keyFacts(data, locale);
  const description = localizedDescription(data.specifications ?? [], locale, data.description);
  const eyebrow = [yacht.make, yacht.model].filter(Boolean).join(" ");
  const Heading = preview ? "h2" : "h1";
  const eyebrowText = [yacht.build_year, yacht.make, yacht.model].filter(Boolean).join(" · ");
  const head = <header className="ym-head">
    <div className="ym-head-main">
      <p className="ym-kicker">{preview ? t("Voorbeeld", "Preview", "Vorschau", "Aperçu") + " · " : ""}{eyebrowText || eyebrow}</p>
      <Heading className="ym-title">{data.title}</Heading>
      <p className="ym-head-meta">{data.location && <span><MapPin size={15} aria-hidden="true" />{data.location}</span>}{yacht.name && <span>“{yacht.name}”</span>}{ref && <span className="ym-ref">{t("Ref.", "Ref.", "Ref.", "Réf.")} {ref}</span>}</p>
    </div>
    <div className="ym-head-price">
      {sold ? <strong className="ym-price ym-price-sold">{t("Verkocht", "Sold", "Verkauft", "Vendu")}</strong> : <strong className="ym-price">{price ?? t("Prijs op aanvraag", "Price on request", "Preis auf Anfrage", "Prix sur demande")}</strong>}
      <span className="ym-head-tags"><span className={`ym-pill ym-pill-${availabilityTone(data.status)}`}><span className="ym-pill-dot" />{listingStatus(data.status, locale)}</span>{!sold && price && vat && <small>{fieldValue(vat, locale)}</small>}</span>
    </div>
  </header>;
  return <div className={`ym-advert${preview ? " ym-advert-preview" : ""}`}>
    {preview ? <>{head}<div className="ym-preview-photos">{data.images.slice(0, 6).map((image, index) => {
      const props = imageProps(image, data.title + " — " + (index + 1), locale);
      const caption = labelFor(image.caption_i18n, locale, "");
      return props.src && <figure key={image.asset_id}><img {...props} loading={index ? "lazy" : "eager"} sizes="(max-width: 680px) 100vw, 33vw" />{caption && <figcaption>{caption}</figcaption>}</figure>;
    })}</div></> : <MarketplaceGallery images={data.images} title={data.title}><div className="ym-shell">{head}</div></MarketplaceGallery>}
    <div className="ym-body">
      <div className="ym-shell">
        {back}
        {facts.length > 0 && <ul className="ym-facts">{facts.map(fact => <li key={fact.label}><span className="ym-fact-icon" aria-hidden="true">{fact.icon}</span><span className="ym-fact-label">{fact.label}</span><strong>{fact.value}</strong></li>)}</ul>}
        <div className={children ? "ym-detail-grid market-detail-layout" : "ym-detail-single"}>
          <div className="ym-detail-main">
            {description && <section className="ym-section"><p className="ym-section-kicker">{t("Overzicht", "Overview", "Überblick", "Aperçu")}</p><div className="ym-description yacht-market-description" lang={locale}>{description}</div></section>}
            {media}
            <section className="ym-section" id="specificaties"><p className="ym-section-kicker">{t("Specificaties", "Specifications", "Spezifikationen", "Caractéristiques")}</p>
              <SpecificationGroups data={data} locale={locale} openFirst={preview ? 1 : 3} />
            </section>
          </div>
          {children && <aside className="ym-detail-aside market-detail-contact">{children}</aside>}
        </div>
      </div>
    </div>
  </div>;
}
