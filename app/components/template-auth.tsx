import Link from "next/link";
import { Anchor, CalendarDays, FileText, MessageCircle, ShieldCheck } from "lucide-react";
import { SignIn } from "./sign-in";
import type { IdentityMode } from "./identity-entry";
import { pwaBrand } from "../pwa-brand";
import { LanguagePicker } from "./language-picker";
import { navigationCopy } from "../public-navigation";
import "../account.css";
import "../template-auth.css";
import { contentLocale, type Locale } from "../i18n";

export function TemplateAuth({mode,locale="nl"}: {mode?:IdentityMode;locale?:Locale}) {
  const text = (nl: string, en: string, de: string) => locale === "de" ? de : locale === "en" ? en : nl;
  const buyer = mode === "register";
  const modern = !mode || buyer;
  const headline = buyer ? text("Vind jouw plek op het water.", "Find your place on the water.", "Finden Sie Ihren Platz auf dem Wasser.") : text("Alles rondom je jachten. Op één plek.", "Everything around your yachts. In one place.", "Alles rund um Ihre Yachten. An einem Ort.");
  return <main className={`ns-auth${modern ? " ns-auth-modern" : ""}`} id="inhoud" lang={locale}>
    <section className="ns-auth-visual">
      <Link className="ns-auth-brand" href={`/${locale}`}>{modern && <span className="auth-brand-mark"><Anchor size={25} aria-hidden="true" /></span>}<span>{modern ? pwaBrand.name : pwaBrand.name.toUpperCase()}<small>YACHT PLATFORM</small></span></Link>
      <div className="auth-story"><p className="ns-auth-kicker">{buyer ? text("JOUW VOLGENDE AVONTUUR BEGINT HIER", "YOUR NEXT ADVENTURE STARTS HERE", "IHR NÄCHSTES ABENTEUER BEGINNT HIER") : text("JOUW VEILIGE OMGEVING OP HET WATER", "YOUR SECURE WORKSPACE ON THE WATER", "IHR SICHERER ARBEITSBEREICH AUF DEM WASSER")}</p>
        {modern ? <h2>{headline}</h2> : <h1>{headline}</h1>}
        <p>{buyer ? text("Bewaar je favoriete jachten en houd je berichten, bezichtigingen en aankoopdossier bij elkaar.", "Keep your favorite yachts, messages, viewings and purchase dossier together.", "Behalten Sie Ihre Lieblingsyachten, Nachrichten, Besichtigungen und Kaufunterlagen im Blick.") : text("Een veilige plek voor je berichten, afspraken en het hele verkoopproces.", "A secure place for messages, appointments and the entire sales process.", "Ein sicherer Ort für Nachrichten, Termine und den gesamten Verkaufsprozess.")}</p>
        {modern && <div className="auth-story-tags"><span><MessageCircle size={15} aria-hidden="true" />{text("Berichten", "Messages", "Nachrichten")}</span><span><CalendarDays size={15} aria-hidden="true" />{text("Bezichtigingen", "Viewings", "Besichtigungen")}</span><span><FileText size={15} aria-hidden="true" />{text("Dossiers", "Documents", "Unterlagen")}</span></div>}
      </div>
      <p className="ns-auth-footer"><ShieldCheck size={19}/>{text("Eén veilige omgeving voor jouw team en klanten", "One secure workspace for your team and customers", "Ein sicherer Arbeitsbereich für Ihr Team und Ihre Kunden")}</p>
    </section>
    <section className="ns-auth-panel"><div className="ns-auth-inner">
      <div className="auth-page-navigation"><Link href={`/${locale}`}>{navigationCopy[locale].home}</Link><LanguagePicker /></div>
      <p className="ns-auth-kicker">{text("WELKOM BIJ", "WELCOME TO", "WILLKOMMEN BEI")} {pwaBrand.name.toUpperCase()}</p>
      <SignIn locale={contentLocale(locale)} initialMode={mode}/>
      <Link className="ns-auth-back" href={`/${locale}`}>{text("Terug naar de website", "Back to website", "Zurück zur Website")}</Link>
    </div></section>
  </main>;
}
