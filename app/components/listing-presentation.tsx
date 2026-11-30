import { imageProps, labelFor, listingStatus, metres, money, vesselName, type PublicListing } from "../marketplace";
import type { ReactNode } from "react";
import { MarketplaceGallery } from "./marketplace-gallery";
import { translate, type Locale } from "../i18n";

export type ListingPresentationData = Pick<PublicListing, "title" | "status" | "location" | "asking_price_minor" | "currency" | "images" | "description" | "yacht" | "specifications">;

type SpecField = ListingPresentationData["specifications"][number]["fields"][number];

/** Option keys (e.g. "power_yacht") read as words when an older snapshot has no option label. */
const readableKey = (value: string) => /^[a-z][a-z0-9_]*$/.test(value) && value.includes("_") ? (value.charAt(0).toUpperCase() + value.slice(1)).replaceAll("_", " ") : value;

const yes = { nl: "Ja", en: "Yes", de: "Ja" }, no = { nl: "Nee", en: "No", de: "Nein" };

function specValue(value: unknown, selectType = false, locale: Locale = "nl"): string {
  if (typeof value === "boolean") return translate(locale, value ? yes : no);
  if (typeof value === "string") return selectType ? readableKey(value) : value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(item => specValue(item, selectType, locale)).join(", ");
  return "–";
}

function specDisplay(field: SpecField, locale: Locale): string {
  const label = field.value_label_i18n;
  if (Array.isArray(label) && label.length) return label.map(item => labelFor(item, locale, "")).filter(Boolean).join(", ");
  if (label && !Array.isArray(label)) return labelFor(label, locale, specValue(field.value, true, locale));
  return specValue(field.value, field.type === "single_select" || field.type === "multi_select", locale);
}

export function ListingPresentation({data, children, preview = false, locale = "nl"}: {data: ListingPresentationData; children?: ReactNode; preview?: boolean; locale?: Locale}) {
  const yacht = data.yacht;
  const t = (nl: string, en: string, de: string) => translate(locale, {nl, en, de});
  const facts = [[t("Merk", "Make", "Marke"), yacht.make], [t("Model", "Model", "Modell"), yacht.model], [t("Type", "Type", "Typ"), vesselName(yacht.vessel_type, locale)], [t("Bouwjaar", "Build year", "Baujahr"), yacht.build_year],
    [t("Lengte", "Length", "Länge"), metres(yacht.loa_cm, locale)], [t("Breedte", "Beam", "Breite"), metres(yacht.beam_cm, locale)], [t("Diepgang", "Draft", "Tiefgang"), metres(yacht.draft_cm, locale)], [t("Materiaal", "Hull material", "Rumpfmaterial"), yacht.hull_material]];
  return <>
      <p className="eyebrow">{preview ? t("Voorbeeld", "Preview", "Vorschau") : listingStatus(data.status, locale)}{data.location && " · " + data.location}</p>{preview ? <h4>{data.title}</h4> : <h1>{data.title}</h1>}
      {data.status !== "sold" && <p className="yacht-market-price">{money(data.asking_price_minor, data.currency, locale) ?? t("Prijs op aanvraag", "Price on request", "Preis auf Anfrage")}</p>}
      {preview ? <div className="yacht-market-gallery">{data.images.map((image, index) => {
        const props = imageProps(image, data.title + t(" — foto ", " — photo ", " — Foto ") + (index + 1), locale);
        const caption = labelFor(image.caption_i18n, locale, "");
        return props.src && <figure key={image.asset_id}><img {...props} loading={index ? "lazy" : "eager"} sizes={index ? "(max-width: 680px) 100vw, 50vw" : "100vw"} />{caption && <figcaption>{caption}</figcaption>}</figure>;
      })}</div> : <MarketplaceGallery images={data.images} title={data.title} />}
      <div className={preview ? undefined : "market-detail-layout"}><div>
      {data.description && <section><h2>{t("Over dit jacht", "About this yacht", "Über diese Yacht")}</h2><p className="yacht-market-description">{data.description}</p></section>}
      <h2>{t("Specificaties", "Specifications", "Spezifikationen")}</h2>
      <dl className="yacht-market-specs">{facts.map(([label, value]) => value != null && value !== "" ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>
      {data.specifications.map(section => {
        const rows = new Map<string | null, typeof section.fields>();
        section.fields.forEach(field => rows.set(field.repeat_instance_key, [...(rows.get(field.repeat_instance_key) ?? []), field]));
        const group = labelFor(section.label_i18n, locale, section.section_key);
        return <section key={section.section_key}><h3>{group}</h3>
          {Array.from(rows, ([row, fields], index) => <div key={row ?? "single"}>{row && <h4>{group} · {index + 1}</h4>}
            <dl className="yacht-market-specs">{fields.map(field => <div key={field.field_key}><dt>{labelFor(field.label_i18n, locale, field.field_key)}</dt>
              <dd>{field.unknown ? t("Onbekend", "Unknown", "Unbekannt") : [specDisplay(field, locale), field.unit].filter(Boolean).join(" ")}</dd></div>)}</dl></div>)}
        </section>;
      })}
      </div>{children && <aside className="market-detail-contact"><h2>{t("Interesse in dit jacht?", "Interested in this yacht?", "Interesse an dieser Yacht?")}</h2><p>{t("Stel je vraag of vraag een bezichtiging aan. Een account is vooraf niet nodig.", "Ask a question or request a viewing. You do not need an account first.", "Stellen Sie Ihre Frage oder fragen Sie eine Besichtigung an. Ein Konto ist vorab nicht nötig.")}</p>{children}</aside>}</div>
  </>;
}
