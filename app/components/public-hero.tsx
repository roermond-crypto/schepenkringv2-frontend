"use client";

import { ArrowDown, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { fieldText, internalHref, mediaPath } from "../cms";
import { CmsPicture } from "./cms-image";
import { EditField, InlineText, useInlineCms } from "./inline-cms";

type Action = { label: string; href: string };

export type PublicHeroProps = {
  label: string;
  title: string;
  /** Italic display line under the title; hidden once an editor publishes a custom title. */
  accent?: string;
  description: string;
  action?: Action;
  secondary?: Action;
  image: string;
  imageAlt: string;
  /** "full" = full viewport (home), "tall" = interior pages. */
  size?: "full" | "tall";
  /** Extra content under the actions, e.g. the yacht search bar. */
  children?: ReactNode;
  scrollLabel?: string;
  /** Inline CMS keys; disable when the page has no CMS binding. */
  editable?: boolean;
};

/** Full-bleed cinematic hero with an editorial serif headline. Works inside and outside InlineCms. */
export function PublicHero({ label, title, accent, description, action, secondary, image, imageAlt, size = "tall", children, scrollLabel, editable = true }: PublicHeroProps) {
  const { snapshot, preview } = useInlineCms();
  const asset = editable ? snapshot?.media?.find(item => item.field_key === "hero.image") : undefined;
  const customTitle = editable && typeof snapshot?.fields["hero.title"] === "string" && snapshot.fields["hero.title"] !== title;
  const href = action ? (editable ? internalHref(fieldText(snapshot?.fields, "cta.href"), action.href) : action.href) : undefined;
  return (
    <section className={`pb-hero pb-hero-${size}`} aria-labelledby="public-title">
      <div className="pb-hero-media">
        {asset && snapshot && mediaPath(asset.url, preview)
          ? <CmsPicture image={asset} locale={snapshot.locale} fallbackAlt={imageAlt} priority privatePreview={preview} />
          : <Image src={image} alt={imageAlt} fill priority sizes="100vw" />}
      </div>
      <div className="pb-hero-veil" aria-hidden="true" />
      {/* Outside the media layer (z-index -2, under the veil) so the photo's edit button stays clickable. */}
      {editable && <div className="pb-hero-media-edit"><EditField name="hero.image" label="Hoofdfoto" /></div>}
      <div className="pb-wrap pb-hero-inner">
        <p className="pb-kicker pb-kicker-light"><span className="pb-kicker-line" aria-hidden="true" />{label}</p>
        <h1 id="public-title" className="pb-display">
          {editable ? <InlineText name="hero.title" label="Paginakop" fallback={title} /> : title}
          {accent && !customTitle && <> <em>{accent}</em></>}
        </h1>
        <p className="pb-hero-lead">{editable ? <InlineText name="hero.description" label="Introductie" fallback={description} /> : description}</p>
        {(action || secondary) && <div className="pb-actions">
          {action && href && <Link className="pb-btn pb-btn-light" href={href}>{editable ? fieldText(snapshot?.fields, "cta.label", action.label) : action.label}<ArrowRight size={17} aria-hidden="true" /></Link>}
          {action && editable && <EditField name="cta.label" label="Hoofdknop" />}
          {secondary && <Link className="pb-btn pb-btn-glass" href={secondary.href}>{secondary.label}</Link>}
        </div>}
        {children}
      </div>
      {scrollLabel && <a className="pb-hero-scroll" href="#pb-next"><span>{scrollLabel}</span><ArrowDown size={15} aria-hidden="true" /></a>}
    </section>
  );
}
