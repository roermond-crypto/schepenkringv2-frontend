"use client";

import { Anchor, ArrowRight, BadgeCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { fieldText, internalHref, mediaPath } from "../cms";
import { CmsPicture } from "./cms-image";
import { EditField, InlineText, useInlineCms } from "./inline-cms";

type Action = { label: string; href: string };
type Note = { title: string; text: string };

export type PublicHeroProps = {
  label: string;
  title: string;
  description: string;
  action: Action;
  secondary: Action;
  image: string;
  imageAlt: string;
  highlights: readonly Note[];
  notes: readonly [Note, Note];
  variant?: "reference";
  photoFirst?: boolean;
};

export function PublicHero({
  label, title, description, action, secondary, image, imageAlt, highlights, notes, variant, photoFirst,
}: PublicHeroProps) {
  const { snapshot, preview } = useInlineCms();
  const asset = snapshot?.media?.find(item => item.field_key === "hero.image");
  const href = internalHref(fieldText(snapshot?.fields, "cta.href"), action.href);
  return (
    <section className={variant === "reference" ? `public-hero reference-hero${photoFirst ? " reference-photo-first" : ""}` : "public-hero"} aria-labelledby="public-title">
      <div className="public-hero-grid">
        <div className="public-hero-copy">
          <p className="public-hero-label"><Anchor size={15} aria-hidden="true" />{label}</p>
          <h1 id="public-title"><InlineText name="hero.title" label="Paginakop" fallback={title} /></h1>
          <p className="public-hero-description"><InlineText name="hero.description" label="Introductie" fallback={description} /></p>
          <div className="button-group public-hero-actions">
            <Link className="button button-primary" href={href}>{fieldText(snapshot?.fields, "cta.label", action.label)}<ArrowRight size={17} aria-hidden="true" /></Link>
            <EditField name="cta.label" label="Hoofdknop" />
            <Link className="button button-outline" href={secondary.href}>{secondary.label}</Link>
          </div>
          {variant === "reference" && (
            <ul className="reference-hero-highlights">
              {highlights.map(({ title, text }) => <li key={title}><strong>{title}</strong><p>{text}</p></li>)}
            </ul>
          )}
        </div>
        <div className="public-hero-visual">
          <div className="public-hero-image">
            {asset && snapshot && mediaPath(asset.url, preview)
              ? <CmsPicture image={asset} locale={snapshot.locale} fallbackAlt={imageAlt} priority privatePreview={preview} />
              : <Image src={image} alt={imageAlt} fill preload unoptimized />}
            <EditField name="hero.image" label="Hoofdfoto" />
          </div>
          {variant === "reference" && (
            <>
              <div className="reference-note reference-note-top"><strong>{notes[0].title}</strong><p>{notes[0].text}</p></div>
              <div className="reference-note reference-note-bottom"><BadgeCheck size={17} aria-hidden="true" /><div><strong>{notes[1].title}</strong><p>{notes[1].text}</p></div></div>
            </>
          )}
        </div>
      </div>
      {variant !== "reference" && <ul className="container public-hero-highlights">
        {[...highlights, ...notes].map(({ title: heading, text }) => (
          <li key={heading}><BadgeCheck size={20} aria-hidden="true" /><strong>{heading}</strong><p>{text}</p></li>
        ))}
      </ul>}
    </section>
  );
}
