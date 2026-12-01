"use client";

import { useState, type ReactNode } from "react";
import { Anchor, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useSession } from "./session-workspace";
import { IdentityEntry, type IdentityMode } from "./identity-entry";
import "../reference-dashboard.css";
import { translate, type Locale, type Translation } from "../i18n";

const headings: Record<string, { en: string; nl: string; de: string; kicker: Translation; description?: Translation }> = {
  "admin/schedule": { en: "Sailing Schedule", nl: "Vaarplanning", de: "Törnplanung", kicker: { nl: "PLANNING & BELEVING", en: "OPERATIONS & EXPERIENCE MANAGEMENT", de: "PLANUNG & ERLEBNIS" }, description: { nl: "Volg elke proefvaart en bezichtiging en wissel snel tussen maand-, week- en dagplanning.", en: "Track every test sail and viewing with quick switches between month, week, and day planning.", de: "Verfolgen Sie jede Probefahrt und Besichtigung und wechseln Sie schnell zwischen Monats-, Wochen- und Tagesplanung." } },
  "admin/users": { en: "Users", nl: "Gebruikers", de: "Benutzer", kicker: { nl: "MENSEN & TOEGANG", en: "PEOPLE & ACCESS", de: "PERSONEN & ZUGRIFF" } },
  "admin/biddings": { en: "Bid Management", nl: "Biedingen beheren", de: "Angebotsverwaltung", kicker: { nl: "ALLE BIEDINGEN OP JACHTEN", en: "ALL OFFERS ON VESSELS", de: "ALLE ANGEBOTE FÜR YACHTEN" } },
  "admin/harbors": { en: "Harbors", nl: "Jachthavens", de: "Yachthäfen", kicker: { nl: "JACHTHAVENBEHEER", en: "MARINA OPERATIONS", de: "HAFENBETRIEB" }, description: { nl: "Middelen, ligplaatsen, afspraken en havenplanning.", en: "Resources, berths, appointments and harbor planning.", de: "Ressourcen, Liegeplätze, Termine und Hafenplanung." } },
  "admin/keywords": { en: "Keywords", nl: "Zoekwoorden", de: "Suchbegriffe", kicker: { nl: "ZOEKWOORDINZICHTEN", en: "KEYWORD INTELLIGENCE ENGINE", de: "SUCHBEGRIFF-ANALYSE" }, description: { nl: "Begrijp zoekopdrachten op de website en organische zoekopdrachten.", en: "Understand on-site searches and organic search queries.", de: "Verstehen Sie Suchen auf der Website und organische Suchanfragen." } },
  "admin/yachts": { en: "Registry Command", nl: "Vlootbeheer", de: "Flottenverwaltung", kicker: { nl: "VLOOTBEHEER", en: "FLEET MANAGEMENT SYSTEM", de: "FLOTTENVERWALTUNG" } },
  chat: { en: "Messages", nl: "Berichten", de: "Nachrichten", kicker: { nl: "COMMUNICATIECENTRUM", en: "COMMUNICATION CENTER", de: "KOMMUNIKATIONSZENTRALE" } },
  account: { en: "Account", nl: "Account", de: "Konto", kicker: { nl: "MIJN ACCOUNT", en: "MY ACCOUNT", de: "MEIN KONTO" } },
};

export function ReferenceDashboard({ page, children, locale }: { page: string; children: ReactNode; locale: Locale }) {
  const heading = headings[page];
  if (!heading) return children;
  return <div className={`reference-dashboard reference-${page.replace("admin/", "")}`}>
    <header className="reference-heading"><div><p className="reference-kicker">{translate(locale, heading.kicker)}</p><h1>{translate(locale, heading)}</h1>{heading.description && <p className="reference-description">{translate(locale, heading.description)}</p>}</div>{page === "admin/harbors" && <Anchor size={36} aria-hidden="true" />}</header>
    <div className="reference-content">{children}</div>
  </div>;
}

export function AccountIdentity({children, locale}: {children: ReactNode; locale: Locale}) {
  const {account} = useSession();
  return <section className="workspace-panel"><h2>{account.display_name}</h2><dl className="ns-detail"><div><dt>{translate(locale, { nl: "E-mail", en: "Email", de: "E-Mail" })}</dt><dd>{account.email}</dd></div><div><dt>Status</dt><dd>{account.status}</dd></div><div><dt>{translate(locale, { nl: "Rollen", en: "Roles", de: "Rollen" })}</dt><dd>{account.roles.map(role => role.key.replaceAll("_", " ")).join(", ")}</dd></div></dl>{children}</section>;
}

function PasswordRecovery({locale}:{locale:Locale}) {
  const [mode,setMode]=useState<IdentityMode>("recover");const [notice,setNotice]=useState("");
  return <>{notice&&<p role="status">{notice}</p>}<IdentityEntry locale={locale} mode={mode} setMode={setMode} completed={message=>{setNotice(message);setMode("recover");}}/></>;
}

export function ReferenceMetrics({ items }: { items: { label: string; value: string | number }[] }) {
  return <dl className="reference-metrics ns-summary-metrics">{items.map(({ label, value },index) => <div key={label}><dt>{label}</dt><dd>{value}</dd><span aria-hidden="true">{index%3===0?<Anchor size={19}/>:index%3===1?<ShieldCheck size={19}/>:<UserRound size={19}/>}</span></div>)}</dl>;
}
