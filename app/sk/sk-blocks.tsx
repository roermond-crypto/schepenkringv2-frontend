"use client";

import { ArrowRight, ArrowUpRight, Check, MapPin, Pencil, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { fieldText, internalHref, mediaPath, type Section } from "../cms";
import { CmsPicture } from "../components/cms-image";
import { EditField, InlineText, useInlineCms } from "../components/inline-cms";
import { RichView } from "../components/cms-rich-view";
import { photoSrcSet, skLocations, telHref } from "./sk-data";

const headless = (id: string) => id.endsWith("-nohead");

/** Plain-text CMS body → paragraphs; lines starting with "- " become a list. */
export function RichText({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n").map(line => line.trim()).filter(Boolean);
    if (lines.length && lines.every(line => line.startsWith("- "))) return <ul key={i}>{lines.map((line, j) => <li key={j}>{line.slice(2)}</li>)}</ul>;
    return <p key={i}>{lines.join(" ")}</p>;
  })}</>;
}

/** CMS text: formatted rich text (sanitized by the backend) through the shared renderer, older plain text through RichText. */
export function SkRich({ text, className }: { text?: string; className?: string }) {
  if (!text?.trim()) return null;
  if (/<(h2|h3|p|ol|ul|strong|em|a)[\s>]/i.test(text)) return <RichView value={text} as="div" className={className} />;
  return className ? <div className={className}><RichText text={text} /></div> : <RichText text={text} />;
}

/** CMS image for a field, else the built-in photo. */
export function SkImage({ field, src, alt, priority = false, sizes = "(max-width: 1024px) 100vw, 50vw" }: { field: string; src?: string; alt: string; priority?: boolean; sizes?: string }) {
  const { snapshot, preview } = useInlineCms();
  const asset = snapshot?.media?.find(item => item.field_key === field);
  if (asset && snapshot && mediaPath(asset.url, preview)) return <CmsPicture image={asset} locale={snapshot.locale} fallbackAlt={alt} priority={priority} privatePreview={preview} />;
  if (!src) return null;
  const small = src.replace(/\.webp$/, "-960.webp");
  return <img src={src} srcSet={/^\/sk\/[^/]+\.webp$/.test(src) ? `${src.replace(/\.webp$/, "-480.webp")} 480w, ${small} 960w, ${src} 2000w` : undefined} sizes={sizes} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "low"} decoding={priority ? undefined : "async"} />;
}

/** Section link: internal route, or an external page / phone / e-mail link kept from the old site. */
const outside = (href?: string) => !!href && /^(https?:\/\/|tel:\+?\d|mailto:|#[A-Za-z])/.test(href);
function SectionLink({ cta }: { cta?: { label: string; href: string } }) {
  if (!cta?.label) return null;
  if (outside(cta.href)) return <p><a className="sk-link" href={cta.href} {...(/^https?:/.test(cta.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{cta.label}<ArrowUpRight size={16} aria-hidden="true" /></a></p>;
  const href = internalHref(cta.href, "");
  return href ? <p><Link className="sk-link" href={href}>{cta.label}<ArrowRight size={16} aria-hidden="true" /></Link></p> : null;
}

/** Contact cards for every branch (address, phone, page) where the old site listed them. */
function BranchCards() {
  const locale = usePathname()?.split("/")[1] || "nl";
  const more = ({ nl: "Bekijk deze vestiging", en: "View this location", de: "Standort ansehen", fr: "Voir cette agence" } as Record<string, string>)[locale] ?? "Bekijk deze vestiging";
  return <ul className="sk-branch-cards">{skLocations.map(item => <li key={item.slug} className="sk-card">
    <h3 className="sk-h3">{item.name}</h3>
    <p className="sk-muted"><MapPin size={14} aria-hidden="true" /> {[item.street, [item.postcode, item.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</p>
    {item.phone && <p><a href={telHref(item.phone)}><Phone size={14} aria-hidden="true" /> {item.phone}</a></p>}
    <p><Link className="sk-link" href={`/${locale}/vestigingen/${item.slug}`}>{more}<ArrowRight size={16} aria-hidden="true" /></Link></p>
  </li>)}</ul>;
}

const badgeText: Record<string, string> = { nl: "Erkend jacht- en scheepsmakelaar", en: "Qualified yacht & ship broker", de: "Anerkannter Yacht- und Schiffsmakler", fr: "Courtier agréé en yachts et navires" };

/** Editors open the section list from any block. */
function SectionPencil({ label }: { label: string }) {
  const { editing, open } = useInlineCms();
  if (!editing) return null;
  return <button type="button" className="cms-pencil" aria-label={label} title={label} onClick={() => open?.("sections")}><Pencil size={14} aria-hidden="true" /></button>;
}

export type Crumb = { href?: string; label: string };
export type PageHeroProps = { crumbs: Crumb[]; eyebrow: string; title: string; intro: string; image?: string; imageAlt: string; action?: { label: string; href: string }; secondary?: { label: string; href: string }; phone?: { label: string; number: string }; children?: ReactNode };

/** Interior split hero: text + CTA + phone on the left, editable photo on the right. */
export function SkPageHero({ crumbs, eyebrow, title, intro, image, imageAlt, action, secondary, phone, children }: PageHeroProps) {
  const { snapshot } = useInlineCms();
  const lang = usePathname()?.split("/")[1] ?? "nl";
  const href = action ? internalHref(fieldText(snapshot?.fields, "cta.href"), action.href) : undefined;
  return <div className="sk-hero-frame"><section className="sk-page-hero" data-sk-hero>
    <div className="sk-page-hero-media"><SkImage field="hero.image" src={image ?? "/sk/hero-blue.webp"} alt={imageAlt} priority sizes="100vw" /><EditField name="hero.image" label="Hoofdfoto" /></div>
    <div className="sk-page-hero-content">
      <nav aria-label={({ en: "Breadcrumb", de: "Brotkrumen", fr: "Fil d’Ariane" } as Record<string, string>)[lang] ?? "Kruimelpad"}><ol className="sk-crumbs">{crumbs.map((crumb, i) => <li key={i}>{crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}</li>)}</ol></nav>
      <div className="sk-page-hero-grid">
        <div>
          <p className="sk-hero-tag">{eyebrow} /</p>
          <h1 className="sk-h1"><InlineText name="hero.title" label="Paginakop" fallback={title} /></h1>
        </div>
        <div className="sk-page-hero-aside">
          <div className="sk-hero-lead"><InlineText name="hero.description" label="Introductie" fallback={intro} /></div>
          {(action || secondary) && <div className="sk-actions">
            {action && href && <Link className="sk-btn sk-btn-light" href={href}>{fieldText(snapshot?.fields, "cta.label", action.label)}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
            {action && <EditField name="cta.label" label="Hoofdknop" />}
            {secondary && <Link className="sk-btn sk-btn-glass" href={secondary.href}>{secondary.label}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
          </div>}
          {phone && <a className="sk-phone-cta" href={telHref(phone.number)}><span><Phone size={17} aria-hidden="true" /></span><span><small>{phone.label}</small><strong>{phone.number}</strong></span></a>}
          {children}
        </div>
      </div>
    </div>
  </section></div>;
}

/**
 * Page sections from the CMS (published or private preview) or, until an editor saves the page, the built-in
 * defaults. Section ids decide the layout: "faq-*" accordion, "cards-*" cards, "steps-*" numbered steps,
 * image_text alternating photo rows, text prose, cta a navy band.
 */
export function SkSections({ defaults, images = {}, phone, exclude = [] }: { defaults: Section[]; images?: Record<string, string>; phone?: { label: string; number: string }; exclude?: string[] }) {
  const { snapshot } = useInlineCms();
  const cmsImage = (id: string) => snapshot?.media?.some(item => item.field_key === `sections.${id}.image`);
  const lang = usePathname()?.split("/")[1] ?? "nl";
  const sections = (Array.isArray(snapshot?.fields.sections) && snapshot.fields.sections.length ? snapshot.fields.sections : defaults).filter(section => !exclude.includes(section.id));
  if (!sections.length) return null;
  let photo = 0;
  return <div className="sk-blocks">
    {sections.map(section => {
      if (section.type !== "cta" && !section.body?.trim() && !section.items?.length && !section.cta?.label && !images[section.id] && !section.image_id && !section.image_path && !section.id.startsWith("branches") && !section.id.startsWith("members")) return null;
      // hide_title (CMS) or the older "-nohead" id suffix: the text continues without a visible heading.
      const head = section.hide_title || headless(section.id) ? <SectionPencil label="Secties bewerken" /> : <><h2 className="sk-h2">{section.title}<SectionPencil label="Secties bewerken" /></h2></>;
      if (section.id.startsWith("faq") ) return <section key={section.id} className="sk-wrap sk-text-row">
        <div className="sk-text-head">{head}<SkRich text={section.body} className="sk-lead" /></div>
        <div className="sk-faq">{section.items?.map((item, i) => <details key={i}><summary>{item.title}<Plus size={20} aria-hidden="true" /></summary><SkRich text={item.body ?? undefined} className="sk-prose" /></details>)}</div>
      </section>;
      if (section.id.startsWith("cards") || (section.type === "steps" && !section.id.startsWith("steps"))) return <section key={section.id} className="sk-wrap">
        <div className="sk-head"><div>{head}<SkRich text={section.body} className="sk-lead" /></div></div>
        <div className="sk-cards3">{section.items?.map((item, i) => <article key={i} className="sk-card"><span className="sk-card-icon"><Check size={22} aria-hidden="true" /></span><h3 className="sk-h3">{item.title}</h3><SkRich text={item.body ?? undefined} className="sk-prose sk-card-text" /></article>)}</div>
        <SectionLink cta={section.cta} />
      </section>;
      if (section.type === "steps") return <section key={section.id} className="sk-wrap">
        <div className="sk-head"><div>{head}<SkRich text={section.body} className="sk-lead" /></div></div>
        <ol className="sk-steps" style={{ ["--n" as string]: Math.min(4, section.items?.length ?? 4) }}>{section.items?.map((item, i) => <li key={i}><h3 className="sk-h3">{item.title}</h3><SkRich text={item.body ?? undefined} className="sk-step-text" /></li>)}</ol>
        <SectionLink cta={section.cta} />
      </section>;
      if (section.type === "cta") {
        const href = section.cta && (outside(section.cta.href) ? section.cta.href : internalHref(section.cta.href, ""));
        return <section key={section.id} className="sk-wrap"><div className="sk-cta">
          <img src="/sk/closing-bluehour-960.webp" srcSet={photoSrcSet("/sk/closing-bluehour-960.webp")} sizes="(max-width: 720px) 100vw, 50vw" alt="" loading="lazy" fetchPriority="low" decoding="async" />
          <div><h2 className="sk-h2">{section.title}<SectionPencil label="Secties bewerken" /></h2><SkRich text={section.body} className="sk-prose sk-cta-text" /></div>
          <div className="sk-cta-side">
            {href && (outside(href) ? <a className="sk-btn sk-btn-red" href={href}>{section.cta?.label}<ArrowUpRight size={17} aria-hidden="true" /></a> : <Link className="sk-btn sk-btn-red" href={href}>{section.cta?.label}<ArrowRight size={17} aria-hidden="true" /></Link>)}
            {phone && <a className="sk-phone-cta" href={telHref(phone.number)}><span><Phone size={18} aria-hidden="true" /></span><span><small>{phone.label}</small><strong>{phone.number}</strong></span></a>}
          </div>
        </div></section>;
      }
      if (section.id.startsWith("branches")) return <section key={section.id} className="sk-wrap">
        <div className="sk-head"><div>{head}<SkRich text={section.body} className="sk-lead" /></div></div>
        <BranchCards />
      </section>;
      if (section.id.startsWith("members")) return <section key={section.id} className="sk-wrap sk-text-row">
        <div className="sk-text-head">{head}</div>
        <div>
          <SkRich text={section.body} className="sk-prose" />
          <ul className="sk-badges" aria-label="HISWA · NBMS">
            <li><img src="/sk/hiswa.png" alt="HISWA" width={155} height={90} /><span><strong>HISWA</strong>{badgeText[lang] ?? badgeText.nl}</span></li>
            <li><img src="/sk/nbms.png" alt="NBMS" width={212} height={65} /><span><strong>NBMS</strong>Nederlandse Bond van Makelaars in Schepen</span></li>
          </ul>
          <div style={{ marginTop: 20 }}><SectionLink cta={section.cta} /></div>
        </div>
      </section>;
      // Static site photo: the section's own image_path (CMS) wins over the built-in default for older published data.
      const image = (section.type === "image_text" ? section.image_path : undefined) ?? images[section.id];
      const hasImage = Boolean(image || (section.image_id && cmsImage(section.id)));
      if (hasImage) {
        const reversed = photo++ % 2 === 1;
        return <section key={section.id} className={`sk-wrap sk-split${reversed ? " is-reversed" : ""}`}>
          <div className="sk-split-media"><SkImage field={`sections.${section.id}.image`} src={image} alt={section.title} /></div>
          <div className="sk-prose">{head}<SkRich text={section.body} /><SectionLink cta={section.cta} /></div>
        </section>;
      }
      return <section key={section.id} className="sk-wrap sk-text-row">
        <div className="sk-text-head">{head}</div>
        <div className="sk-prose"><SkRich text={section.body} /><SectionLink cta={section.cta} /></div>
      </section>;
    })}
  </div>;
}

function useSection(fallback: Section) {
  const { snapshot } = useInlineCms();
  const list = Array.isArray(snapshot?.fields.sections) ? snapshot.fields.sections : [];
  return list.find(item => item.id === fallback.id) ?? fallback;
}

/** One part of a fixed page block that is stored as a CMS section (home page): heading, text or button. */
export function SkPart({ section, part, className, suffix }: { section: Section; part: "title" | "body"; className?: string; suffix?: ReactNode }) {
  const current = useSection(section);
  if (part === "title") return <>{current.title}{current.title === section.title && suffix}<SectionPencil label="Secties bewerken" /></>;
  return <SkRich text={current.body} className={className} />;
}

export function SkPartButton({ section, className }: { section: Section; className: string }) {
  const current = useSection(section);
  const href = internalHref(current.cta?.href ?? "", section.cta?.href ?? "");
  const label = current.cta?.label || section.cta?.label;
  return href && label ? <Link className={className} href={href}>{label}<ArrowUpRight size={16} aria-hidden="true" /></Link> : null;
}
