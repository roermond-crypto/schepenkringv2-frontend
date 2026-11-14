import { Anchor, ArrowRight, BadgeCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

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
  return (
    <section className={variant === "reference" ? `public-hero reference-hero${photoFirst ? " reference-photo-first" : ""}` : "public-hero"} aria-labelledby="public-title">
      <div className="public-hero-grid">
        <div className="public-hero-copy">
          <p className="public-hero-label"><Anchor size={15} aria-hidden="true" />{label}</p>
          <h1 id="public-title">{title}</h1>
          <p className="public-hero-description">{description}</p>
          <div className="button-group public-hero-actions">
            <Link className="button button-primary" href={action.href}>{action.label}<ArrowRight size={17} aria-hidden="true" /></Link>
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
            <Image src={image} alt={imageAlt} fill preload unoptimized />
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
