"use client";

import { Anchor, ArrowRight, ArrowUpRight, Compass, LayoutDashboard, MessageCircle, ShipWheel, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { liveSite, routes } from "../content";

const sections = [
  { key: "overview", label: "Overzicht", icon: LayoutDashboard },
  { key: "journeys", label: "Mijn trajecten", icon: ShipWheel },
  { key: "messages", label: "Berichten", icon: MessageCircle },
  { key: "account", label: "Account", icon: UserRound },
] as const;

type SectionKey = (typeof sections)[number]["key"];

const emptyStates = {
  journeys: {
    title: "Nog geen trajecten",
    description: "Een aankoop- of verkooptraject verschijnt hier zodra het aan je account is gekoppeld.",
    action: "Bekijk de aankoopbegeleiding",
    href: routes.buy,
  },
  messages: {
    title: "Nog geen berichten",
    description: "Op deze plek zie je later gesprekken over je aankoop of verkoop.",
    action: "Neem contact op",
    href: routes.contact,
  },
  account: {
    title: "Je accountgegevens",
    description: "Gebruik je account op de live website om je profiel te bekijken.",
    action: "Inloggen op de live website",
    href: `${liveSite}/nl/auth`,
  },
};

export function DashboardPreview() {
  const [active, setActive] = useState<SectionKey>("overview");
  const journeysButton = useRef<HTMLButtonElement>(null);
  const section = sections.find(({ key }) => key === active)!;
  const SectionIcon = section.icon;
  const empty = active === "overview" ? null : emptyStates[active];

  return (
    <main id="inhoud" className="account-dashboard">
      <div className="container">
        <div className="account-dashboard-heading">
          <div><p className="account-kicker">Dashboardvoorbeeld</p><h1>Mijn NauticSecure</h1></div>
          <Link className="account-dashboard-back" href={routes.login}>Terug naar inloggen <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="account-dashboard-grid">
          <aside className="account-sidebar">
            <div className="account-sidebar-profile">
              <span><UserRound size={22} aria-hidden="true" /></span>
              <div><strong>Demo-account</strong><p>Geen live gegevens</p></div>
            </div>
            <nav aria-label="Dashboard">
              {sections.map(({ key, label, icon: Icon }) => (
                <button key={key} ref={key === "journeys" ? journeysButton : undefined} type="button" aria-current={active === key ? "true" : undefined} aria-controls="dashboard-content" onClick={() => setActive(key)}>
                  <Icon size={18} aria-hidden="true" />{label}
                </button>
              ))}
            </nav>
          </aside>

          <section id="dashboard-content" className="account-dashboard-content" aria-labelledby="dashboard-section-title">
            <h2 id="dashboard-section-title" className="account-sr-only" aria-live="polite">{section.label}</h2>
            {empty ? (
              <div className="account-empty">
                <span className="account-feature-icon"><SectionIcon size={23} aria-hidden="true" /></span>
                <h3>{empty.title}</h3>
                <p>{empty.description}</p>
                <Link className="button button-dark" href={empty.href}>{empty.action}<ArrowUpRight size={16} aria-hidden="true" /></Link>
              </div>
            ) : (
              <>
                <div className="account-dashboard-hero">
                  <Image src="/brand/buyer-guidance.png" alt="" fill sizes="(max-width: 780px) 100vw, 70vw" preload />
                  <div>
                    <h3>Welkom aan boord.</h3>
                    <p>Volg je aankoop, verkoop en berichten vanuit één overzicht.</p>
                    <button className="button button-primary" type="button" onClick={() => {
                      setActive("journeys");
                      journeysButton.current?.focus();
                    }}>Bekijk mijn trajecten <ArrowRight size={16} aria-hidden="true" /></button>
                  </div>
                </div>
                <div className="account-quick-links">
                  <Link href={routes.buy}><span className="account-feature-icon"><Compass size={21} aria-hidden="true" /></span><span><strong>Een boot kopen</strong><span>Bekijk de stappen voor kopers</span></span><ArrowUpRight size={18} aria-hidden="true" /></Link>
                  <Link href={routes.sell}><span className="account-feature-icon"><Anchor size={21} aria-hidden="true" /></span><span><strong>Een boot verkopen</strong><span>Bekijk de stappen voor verkopers</span></span><ArrowUpRight size={18} aria-hidden="true" /></Link>
                </div>
                <div className="account-dashboard-status">
                  <div><h3>Recente activiteit</h3><p>Er is nog geen activiteit in dit dashboardvoorbeeld.</p></div>
                  <ShipWheel size={23} aria-hidden="true" />
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
