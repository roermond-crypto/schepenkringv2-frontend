import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { SaveMarketplace } from "../../../components/marketplace-account";
import { publicListing } from "../../../marketplace-public";
import { imageProps, labelFor, listingHref, listingStatus, marketplace, metres, money, vesselName } from "../../../marketplace";
import "../../yacht-market.css";

type Props = { params: Promise<{slug: string}> };
const valid = (slug: string) => slug.length <= 191 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const {slug} = await params;
  const data = valid(slug) ? (await publicListing(slug)).payload?.data : undefined;
  if (!data || "redirect_to" in data) return { title: "Jacht", robots: {index: false, follow: false} };
  const {seo} = data;
  return {
    title: data.title, description: data.description ?? undefined, robots: seo.robots,
    alternates: { canonical: seo.canonical_url, languages: { nl: seo.hreflang.nl ?? seo.canonical_url, "x-default": seo.canonical_url } },
    openGraph: { title: data.title, description: data.description ?? undefined, url: seo.canonical_url, images: seo.open_graph.image ? [seo.open_graph.image] : undefined },
  };
}

function specValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(specValue).join(", ");
  return "–";
}

export default async function YachtDetail({params}: Props) {
  const {slug} = await params;
  if (!valid(slug)) notFound();
  const {status, payload} = await publicListing(slug);
  if (status === 404) notFound();
  const data = payload?.data;
  if (status === 301 && data && "redirect_to" in data && valid(data.redirect_to) && data.redirect_to !== slug) permanentRedirect(listingHref(data.redirect_to));
  if (!data || "redirect_to" in data) return <main id="inhoud" className="reference-width yacht-market"><h1>Jacht tijdelijk niet beschikbaar</h1><Link href={marketplace}>Terug naar het aanbod</Link></main>;
  const yacht = data.yacht;
  const facts = [["Merk", yacht.make], ["Model", yacht.model], ["Type", vesselName(yacht.vessel_type)], ["Bouwjaar", yacht.build_year],
    ["Lengte", metres(yacht.loa_cm)], ["Breedte", metres(yacht.beam_cm)], ["Diepgang", metres(yacht.draft_cm)], ["Materiaal", yacht.hull_material]];
  return <main id="inhoud" className="reference-home reference-interior">
    <article className="reference-width yacht-market">
      <Link className="text-link" href={marketplace}>← Terug naar het aanbod</Link>
      <p className="eyebrow">{listingStatus(data.status)}{data.location && " · " + data.location}</p><h1>{data.title}</h1>
      {data.status !== "sold" && <p className="yacht-market-price">{money(data.asking_price_minor, data.currency) ?? "Prijs op aanvraag"}</p>}
      <div className="yacht-market-gallery">{data.images.map((image, index) => {
        const props = imageProps(image, data.title + " — foto " + (index + 1));
        const caption = labelFor(image.caption_i18n, "nl", "");
        return props.src && <figure key={image.asset_id}><img {...props} loading={index ? "lazy" : "eager"} sizes={index ? "(max-width: 680px) 100vw, 50vw" : "100vw"} />{caption && <figcaption>{caption}</figcaption>}</figure>;
      })}</div>
      {data.description && <p className="yacht-market-description">{data.description}</p>}
      {data.status === "sold" ? <p>Dit jacht is verkocht.</p> : <p>
        <Link className="button button-outline" href={"/nl/dashboard/admin/schedule?listing=" + encodeURIComponent(data.id)}>Bezichtiging aanvragen</Link>
      </p>}
      <SaveMarketplace listingId={data.id} />
      <h2>Specificaties</h2>
      <dl className="yacht-market-specs">{facts.map(([label, value]) => value != null && value !== "" ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>
      {data.specifications.map(section => {
        const rows = new Map<string | null, typeof section.fields>();
        section.fields.forEach(field => rows.set(field.repeat_instance_key, [...(rows.get(field.repeat_instance_key) ?? []), field]));
        const group = labelFor(section.label_i18n, "nl", section.section_key);
        return <section key={section.section_key}><h3>{group}</h3>
          {Array.from(rows, ([row, fields], index) => <div key={row ?? "single"}>{row && <h4>{group} · {index + 1}</h4>}
            <dl className="yacht-market-specs">{fields.map(field => <div key={field.field_key}><dt>{labelFor(field.label_i18n, "nl", field.field_key)}</dt>
              <dd>{field.unknown ? "Onbekend" : [specValue(field.value), field.unit].filter(Boolean).join(" ")}</dd></div>)}</dl></div>)}
        </section>;
      })}
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(data.seo.schema_org).replaceAll("<", "\\u003c")}} />
    </article>
  </main>;
}
