import { imageProps, labelFor, listingStatus, metres, money, vesselName, type PublicListing } from "../marketplace";
import type { ReactNode } from "react";
import { MarketplaceGallery } from "./marketplace-gallery";

export type ListingPresentationData = Pick<PublicListing, "title" | "status" | "location" | "asking_price_minor" | "currency" | "images" | "description" | "yacht" | "specifications">;

type SpecField = ListingPresentationData["specifications"][number]["fields"][number];

/** Option keys (e.g. "power_yacht") read as words when an older snapshot has no option label. */
const readableKey = (value: string) => /^[a-z][a-z0-9_]*$/.test(value) && value.includes("_") ? (value.charAt(0).toUpperCase() + value.slice(1)).replaceAll("_", " ") : value;

function specValue(value: unknown, selectType = false): string {
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  if (typeof value === "string") return selectType ? readableKey(value) : value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(item => specValue(item, selectType)).join(", ");
  return "–";
}

function specDisplay(field: SpecField): string {
  const label = field.value_label_i18n;
  if (Array.isArray(label) && label.length) return label.map(item => labelFor(item, "nl", "")).filter(Boolean).join(", ");
  if (label && !Array.isArray(label)) return labelFor(label, "nl", specValue(field.value, true));
  return specValue(field.value, field.type === "single_select" || field.type === "multi_select");
}

export function ListingPresentation({data, children, preview = false}: {data: ListingPresentationData; children?: ReactNode; preview?: boolean}) {
  const yacht = data.yacht;
  const facts = [["Merk", yacht.make], ["Model", yacht.model], ["Type", vesselName(yacht.vessel_type)], ["Bouwjaar", yacht.build_year],
    ["Lengte", metres(yacht.loa_cm)], ["Breedte", metres(yacht.beam_cm)], ["Diepgang", metres(yacht.draft_cm)], ["Materiaal", yacht.hull_material]];
  return <>
      <p className="eyebrow">{preview ? "Voorbeeld" : listingStatus(data.status)}{data.location && " · " + data.location}</p>{preview ? <h4>{data.title}</h4> : <h1>{data.title}</h1>}
      {data.status !== "sold" && <p className="yacht-market-price">{money(data.asking_price_minor, data.currency) ?? "Prijs op aanvraag"}</p>}
      {preview ? <div className="yacht-market-gallery">{data.images.map((image, index) => {
        const props = imageProps(image, data.title + " — foto " + (index + 1));
        const caption = labelFor(image.caption_i18n, "nl", "");
        return props.src && <figure key={image.asset_id}><img {...props} loading={index ? "lazy" : "eager"} sizes={index ? "(max-width: 680px) 100vw, 50vw" : "100vw"} />{caption && <figcaption>{caption}</figcaption>}</figure>;
      })}</div> : <MarketplaceGallery images={data.images} title={data.title} />}
      <div className={preview ? undefined : "market-detail-layout"}><div>
      {data.description && <section><h2>Over dit jacht</h2><p className="yacht-market-description">{data.description}</p></section>}
      <h2>Specificaties</h2>
      <dl className="yacht-market-specs">{facts.map(([label, value]) => value != null && value !== "" ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>
      {data.specifications.map(section => {
        const rows = new Map<string | null, typeof section.fields>();
        section.fields.forEach(field => rows.set(field.repeat_instance_key, [...(rows.get(field.repeat_instance_key) ?? []), field]));
        const group = labelFor(section.label_i18n, "nl", section.section_key);
        return <section key={section.section_key}><h3>{group}</h3>
          {Array.from(rows, ([row, fields], index) => <div key={row ?? "single"}>{row && <h4>{group} · {index + 1}</h4>}
            <dl className="yacht-market-specs">{fields.map(field => <div key={field.field_key}><dt>{labelFor(field.label_i18n, "nl", field.field_key)}</dt>
              <dd>{field.unknown ? "Onbekend" : [specDisplay(field), field.unit].filter(Boolean).join(" ")}</dd></div>)}</dl></div>)}
        </section>;
      })}
      </div>{children && <aside className="market-detail-contact"><h2>Interesse in dit jacht?</h2><p>Stel je vraag of vraag een bezichtiging aan. Een account is vooraf niet nodig.</p>{children}</aside>}</div>
  </>;
}
