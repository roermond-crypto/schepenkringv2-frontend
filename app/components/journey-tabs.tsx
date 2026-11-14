"use client";

import { Anchor, ArrowUpRight, Compass, Tag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { routes } from "../content";

const journeys = [
  {
    label: "Boot kopen", icon: Compass, title: "Van eerste bezichtiging tot overdracht.",
    text: "Ontdek waar je op let bij een bezichtiging en hoe NauticSecure helpt met documenten, de koopovereenkomst en betaling.",
    action: "Bekijk de aankoopbegeleiding", href: routes.buy,
    image: "/images/buy-a-boat.webp", alt: "Witte dagboot op open water",
  },
  {
    label: "Boot verkopen", icon: Tag, title: "Zelf verkopen, met begeleiding.",
    text: "Bereid de presentatie van je boot voor, volg vragen van geïnteresseerden op en leg afspraken met de koper vast.",
    action: "Bekijk de verkoopbegeleiding", href: routes.sell,
    image: "/images/sell-a-boat.webp", alt: "Motorjacht naast een houten steiger",
  },
  {
    label: "Jachthavens", icon: Anchor, title: "Vind een ligplaats die bij je past.",
    text: "Kijk naar het vaargebied, de afmetingen van je boot en voorzieningen zoals walstroom, onderhoud en winterstalling.",
    action: "Ontdek jachthavens", href: routes.harbors,
    image: "/images/explore-marinas.webp", alt: "Zeilboten langs steigers in een jachthaven",
  },
];

export function JourneyTabs() {
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();

  return (
    <section className="section container journey-section" aria-labelledby="journeys-title">
      <div className="section-intro journey-intro">
        <h2 id="journeys-title">Wat wil je doen?</h2>
        <p>Bekijk welke stappen passen bij je plannen op het water.</p>
      </div>
      <div className="journey-tabs" role="tablist" aria-labelledby="journeys-title">
        {journeys.map(({ label, icon: Icon }, index) => (
          <button
            key={label}
            ref={(element) => { tabs.current[index] = element; }}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel-${index}`}
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              const last = journeys.length - 1;
              const destinations: Record<string, number> = {
                ArrowLeft: index === 0 ? last : index - 1,
                ArrowRight: index === last ? 0 : index + 1,
                Home: 0,
                End: last,
              };
              const destination = destinations[event.key];
              if (typeof destination !== "number") return;
              event.preventDefault();
              setActive(destination);
              tabs.current[destination]?.focus();
            }}
          ><Icon size={18} aria-hidden="true" />{label}</button>
        ))}
      </div>
      {journeys.map(({ label, title, text, action, href, image, alt }, index) => (
        <div key={label} className="split-card journey-panel" role="tabpanel" id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} tabIndex={0} hidden={index !== active}>
          <div className="split-card-copy">
            <h3>{title}</h3>
            <p>{text}</p>
            <Link className="button button-dark" href={href}>{action}<ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
          <Image src={image} alt={alt} width={768} height={512} sizes="(max-width: 780px) 100vw, 50vw" />
        </div>
      ))}
    </section>
  );
}
