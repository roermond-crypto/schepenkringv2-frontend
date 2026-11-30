"use client";

import { useState, type ReactNode } from "react";
import { Anchor, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useSession } from "./session-workspace";
import { IdentityEntry, type IdentityMode } from "./identity-entry";
import "../reference-dashboard.css";
import type { Locale } from "../i18n";

const headings: Record<string, { en: string; nl: string; de: string; kicker: string; description?: string }> = {
  "admin/schedule": { en: "Sailing Schedule", nl: "Vaarplanning", de: "Törnplanung", kicker: "OPERATIONS & EXPERIENCE MANAGEMENT", description: "Track every test sail and viewing with quick switches between month, week, and day planning." },
  "admin/users": { en: "Users", nl: "Gebruikers", de: "Benutzer", kicker: "PEOPLE & ACCESS" },
  "admin/biddings": { en: "Bid Management", nl: "Biedingen beheren", de: "Angebotsverwaltung", kicker: "ALL OFFERS ON VESSELS" },
  "admin/harbors": { en: "Harbors", nl: "Jachthavens", de: "Yachthäfen", kicker: "MARINA OPERATIONS", description: "Resources, berths, appointments and harbor planning." },
  "admin/keywords": { en: "Keywords", nl: "Zoekwoorden", de: "Suchbegriffe", kicker: "KEYWORD INTELLIGENCE ENGINE", description: "Understand on-site searches and organic search queries." },
  "admin/yachts": { en: "Registry Command", nl: "Vlootbeheer", de: "Flottenverwaltung", kicker: "FLEET MANAGEMENT SYSTEM" },
  chat: { en: "Messages", nl: "Berichten", de: "Nachrichten", kicker: "COMMUNICATION CENTER" },
  account: { en: "Account", nl: "Account", de: "Konto", kicker: "MY ACCOUNT" },
};

export function ReferenceDashboard({ page, children, locale }: { page: string; children: ReactNode; locale: Locale }) {
  const heading = headings[page];
  if (!heading) return children;
  return <div className={`reference-dashboard reference-${page.replace("admin/", "")}`}>
    <header className="reference-heading"><div><p className="reference-kicker">{heading.kicker}</p><h1>{heading[locale]}</h1>{heading.description && <p className="reference-description">{heading.description}</p>}</div>{page === "admin/harbors" && <Anchor size={36} aria-hidden="true" />}</header>
    <div className="reference-content">{children}</div>
  </div>;
}

export function AccountIdentity({children, locale}: {children: ReactNode; locale: Locale}) {
  const {account} = useSession();
  return <section className="workspace-panel"><h2>{account.display_name}</h2><dl className="ns-detail"><div><dt>Email</dt><dd>{account.email}</dd></div><div><dt>Status</dt><dd>{account.status}</dd></div><div><dt>{locale === "nl" ? "Rollen" : "Roles"}</dt><dd>{account.roles.map(role => role.key.replaceAll("_", " ")).join(", ")}</dd></div></dl>{children}</section>;
}

function PasswordRecovery({locale}:{locale:Locale}) {
  const [mode,setMode]=useState<IdentityMode>("recover");const [notice,setNotice]=useState("");
  return <>{notice&&<p role="status">{notice}</p>}<IdentityEntry locale={locale} mode={mode} setMode={setMode} completed={message=>{setNotice(message);setMode("recover");}}/></>;
}

export function ReferenceMetrics({ items }: { items: { label: string; value: string | number }[] }) {
  return <dl className="reference-metrics ns-summary-metrics">{items.map(({ label, value },index) => <div key={label}><dt>{label}</dt><dd>{value}</dd><span aria-hidden="true">{index%3===0?<Anchor size={19}/>:index%3===1?<ShieldCheck size={19}/>:<UserRound size={19}/>}</span></div>)}</dl>;
}
