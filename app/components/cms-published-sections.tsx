import Link from "next/link";
import { internalHref, type Snapshot } from "../cms";
import { CmsPicture } from "./cms-image";
import { RichView } from "./cms-rich-view";

/** CMS page sections as visitors see them (no editor code: see cms-sections.tsx for the editors). */
export function PublishedSections({ snapshot, privatePreview = false }: {snapshot?: Snapshot; privatePreview?: boolean}) {
  const sections = snapshot?.fields.sections;
  if (!snapshot || !Array.isArray(sections) || !sections.length) return null;
  return <div className="reference-width cms-sections">
    {sections.map(section => {
      const image = snapshot.media?.find(i => i.field_key === `sections.${section.id}.image`);
      const href = section.cta && internalHref(section.cta.href, "");
      return <section key={section.id} className={image ? "reference-split" : undefined}>
        {image && <figure className="cms-section-image"><CmsPicture image={image} locale={snapshot.locale} privatePreview={privatePreview} /></figure>}
        <div><h2>{section.title}</h2>
          {section.body && <RichView value={section.body} />}
          {section.type === "steps" && <ol>{section.items?.map((step, i) => <li key={i}><h3>{step.title}</h3><RichView value={step.body ?? ""} /></li>)}</ol>}
          {href && <Link className="button button-dark" href={href}>{section.cta?.label}</Link>}
        </div>
      </section>;
    })}
  </div>;
}
