"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, FileText, Loader2, Mail, MessageSquareText, UserRound, UsersRound } from "lucide-react";
import { api, errorMessage } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { StatusBadge } from "./ui";
import { useSession } from "./session-workspace";
import { intlLocale, translator, type Locale } from "../i18n";

type Activity = {
  totals: { all: number; downloads: number; email_requests: number; known: number; anonymous: number; last_7_days: number; last_30_days: number };
  by_day: { date: string; count: number }[];
  by_locale: Record<string, number>;
  by_version: { revision_no: number; count: number }[];
  events: { id: string; at: string; channel: "download" | "email"; locale: string; revision_no: number | null; source: string | null; outcome: "served" | "queued" | "sent" | "failed";
    contact: { id: string; name: string | null; email: string | null } | null; case: { id: string; reference: string | null } | null }[];
};
type Version = { id: string; revision_no: number; locale: string; asking_price_minor: number | null; currency: string | null; bytes: number; created_at: string; current: boolean };

/**
 * Brochure activity in the yacht dossier: every brochure delivery stored by Laravel (time, language, version,
 * channel), anonymous downloads counted separately from known contacts, and a direct "Contact customer" for known ones.
 */
export function BrochureActivity({ listingId, locale }: { listingId: string; locale: Locale }) {
  const t = translator(locale);
  const router = useRouter();
  const { account } = useSession();
  const state = useApi<Activity>("/listings/" + encodeURIComponent(listingId) + "/brochure-activity");
  const versions = useApi<Version[]>("/listings/" + encodeURIComponent(listingId) + "/brochures");
  const [busy, setBusy] = useState("");
  const [fault, setFault] = useState("");
  const data = state.result?.data;
  const when = (value: string) => new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value.replace(" ", "T") + (value.includes("Z") || value.includes("+") ? "" : "Z")));
  const money = (minor: number | null, currency: string | null) => minor == null ? "—" : new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency: currency ?? "EUR", maximumFractionDigits: 0 }).format(minor / 100);
  const canContact = account.capabilities.includes("conversations.read");

  async function contact(caseId: string) {
    setBusy(caseId); setFault("");
    try {
      const { data: result } = await api<{ conversation_id: string }>("/cases/" + encodeURIComponent(caseId) + "/contact-customer", { method: "POST", body: { language: locale }, idempotencyKey: crypto.randomUUID() });
      router.push(`/${locale}/dashboard/messages?conversation=${encodeURIComponent(result.conversation_id)}`);
    } catch (error) { setFault(errorMessage(error)); setBusy(""); }
  }

  const max = Math.max(1, ...(data?.by_day.map(day => day.count) ?? [1]));
  const outcome = { served: t({ nl: "Geleverd", en: "Delivered", de: "Ausgeliefert", fr: "Livrée" }), queued: t({ nl: "In wachtrij", en: "Queued", de: "In Warteschlange", fr: "En attente" }), sent: t({ nl: "Verzonden", en: "Sent", de: "Gesendet", fr: "Envoyée" }), failed: t({ nl: "Mislukt", en: "Failed", de: "Fehlgeschlagen", fr: "Échec" }) };

  return <section className="ba" aria-labelledby="ba-title">
    <header className="ba-head">
      <div><p className="ba-kicker">{t({ nl: "Brochure", en: "Brochure", de: "Broschüre", fr: "Brochure" })}</p><h3 id="ba-title">{t({ nl: "Brochure-activiteit", en: "Brochure activity", de: "Broschüren-Aktivität", fr: "Activité de la brochure" })}</h3>
        <p className="ba-sub">{t({ nl: "Elke download en e-mailaanvraag, vastgelegd met tijd, taal en versie. Een download is geen lead: anonieme downloads blijven anoniem.", en: "Every download and email request, recorded with time, language and version. A download is not a lead: anonymous downloads stay anonymous.", de: "Jeder Download und jede E-Mail-Anfrage, erfasst mit Zeit, Sprache und Version. Ein Download ist kein Lead: anonyme Downloads bleiben anonym.", fr: "Chaque téléchargement et demande par e-mail, enregistré avec heure, langue et version. Un téléchargement n’est pas un prospect : les téléchargements anonymes restent anonymes." })}</p></div>
      <button type="button" className="ba-refresh" onClick={() => { state.reload(); versions.reload(); }}>{t({ nl: "Vernieuwen", en: "Refresh", de: "Aktualisieren", fr: "Actualiser" })}</button>
    </header>
    <ApiState error={state.error} retry={state.reload}>{data && <>
      <div className="ba-tiles">
        <div className="ba-tile ba-tile-main"><span>{t({ nl: "Totaal", en: "Total", de: "Gesamt", fr: "Total" })}</span><strong>{data.totals.all}</strong><small>{data.totals.last_7_days} {t({ nl: "in de laatste 7 dagen", en: "in the last 7 days", de: "in den letzten 7 Tagen", fr: "ces 7 derniers jours" })}</small></div>
        <div className="ba-tile"><Download size={16} aria-hidden="true" /><span>{t({ nl: "Downloads", en: "Downloads", de: "Downloads", fr: "Téléchargements" })}</span><strong>{data.totals.downloads}</strong></div>
        <div className="ba-tile"><Mail size={16} aria-hidden="true" /><span>{t({ nl: "Per e-mail", en: "By email", de: "Per E-Mail", fr: "Par e-mail" })}</span><strong>{data.totals.email_requests}</strong></div>
        <div className="ba-tile"><UserRound size={16} aria-hidden="true" /><span>{t({ nl: "Bekende klanten", en: "Known customers", de: "Bekannte Kunden", fr: "Clients connus" })}</span><strong>{data.totals.known}</strong></div>
        <div className="ba-tile"><UsersRound size={16} aria-hidden="true" /><span>{t({ nl: "Anoniem", en: "Anonymous", de: "Anonym", fr: "Anonymes" })}</span><strong>{data.totals.anonymous}</strong></div>
      </div>
      <div className="ba-grid">
        <figure className="ba-chart" aria-label={t({ nl: "Brochures per dag, laatste 30 dagen", en: "Brochures per day, last 30 days", de: "Broschüren pro Tag, letzte 30 Tage", fr: "Brochures par jour, 30 derniers jours" })}>
          <figcaption>{t({ nl: "Per dag · laatste 30 dagen", en: "Per day · last 30 days", de: "Pro Tag · letzte 30 Tage", fr: "Par jour · 30 derniers jours" })}</figcaption>
          <div className="ba-bars">{data.by_day.map(day => <span key={day.date} title={`${day.date}: ${day.count}`} style={{ height: `${Math.max(day.count ? 10 : 2, day.count / max * 100)}%` }} data-active={day.count > 0 || undefined} />)}</div>
          <div className="ba-axis"><span>{new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short" }).format(new Date(data.by_day[0]?.date ?? Date.now()))}</span><span>{t({ nl: "vandaag", en: "today", de: "heute", fr: "aujourd’hui" })}</span></div>
        </figure>
        <div className="ba-breakdown">
          <p className="ba-label">{t({ nl: "Per taal", en: "By language", de: "Nach Sprache", fr: "Par langue" })}</p>
          <div className="ba-chips">{["nl", "en", "de", "fr"].map(code => <span key={code}><b>{code.toUpperCase()}</b>{data.by_locale[code] ?? 0}</span>)}</div>
          <p className="ba-label">{t({ nl: "Per brochureversie", en: "By brochure version", de: "Nach Broschürenversion", fr: "Par version" })}</p>
          <div className="ba-chips">{data.by_version.length ? data.by_version.map(row => <span key={row.revision_no}><b>v{row.revision_no}</b>{row.count}</span>) : <span>—</span>}</div>
        </div>
      </div>
      {fault && <p className="ba-error" role="alert">{fault}</p>}
      <div className="ba-table-wrap"><table className="ba-table">
        <thead><tr><th>{t({ nl: "Datum en tijd", en: "Date and time", de: "Datum und Zeit", fr: "Date et heure" })}</th><th>{t({ nl: "Kanaal", en: "Channel", de: "Kanal", fr: "Canal" })}</th><th>{t({ nl: "Taal", en: "Language", de: "Sprache", fr: "Langue" })}</th><th>{t({ nl: "Versie", en: "Version", de: "Version", fr: "Version" })}</th><th>{t({ nl: "Klant", en: "Customer", de: "Kunde", fr: "Client" })}</th><th>{t({ nl: "Status", en: "Status", de: "Status", fr: "Statut" })}</th><th /></tr></thead>
        <tbody>{data.events.length ? data.events.map(event => <tr key={event.id}>
          <td>{when(event.at)}</td>
          <td><span className="ba-channel">{event.channel === "email" ? <Mail size={14} aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}{event.channel === "email" ? t({ nl: "E-mail", en: "Email", de: "E-Mail", fr: "E-mail" }) : t({ nl: "Download", en: "Download", de: "Download", fr: "Téléchargement" })}</span></td>
          <td>{event.locale.toUpperCase()}</td>
          <td>{event.revision_no ? "v" + event.revision_no : "—"}</td>
          <td>{event.contact ? <span className="ba-person"><strong>{event.contact.name || event.contact.email}</strong>{event.contact.name && <small>{event.contact.email}</small>}</span> : <span className="ba-anon">{t({ nl: "Anoniem", en: "Anonymous", de: "Anonym", fr: "Anonyme" })}</span>}</td>
          <td><StatusBadge tone={event.outcome === "failed" ? "danger" : event.outcome === "queued" ? "warning" : "success"}>{outcome[event.outcome]}</StatusBadge></td>
          <td className="ba-actions">{event.case && <>
            <Link href={`/${locale}/dashboard/sales/dossiers/${event.case.id}`} className="ba-link">{event.case.reference ?? t({ nl: "Dossier", en: "Case", de: "Vorgang", fr: "Dossier" })}</Link>
            {canContact && <button type="button" className="ba-contact" disabled={!!busy} onClick={() => void contact(event.case!.id)}>{busy === event.case.id ? <Loader2 size={14} className="inbox-spin" aria-hidden="true" /> : <MessageSquareText size={14} aria-hidden="true" />}{t({ nl: "Contact klant", en: "Contact customer", de: "Kunden kontaktieren", fr: "Contacter le client" })}</button>}
          </>}</td>
        </tr>) : <tr><td colSpan={7} className="ba-empty">{t({ nl: "Nog geen brochures gedownload of aangevraagd.", en: "No brochures downloaded or requested yet.", de: "Noch keine Broschüren heruntergeladen oder angefordert.", fr: "Aucune brochure téléchargée ou demandée pour l’instant." })}</td></tr>}</tbody>
      </table></div>
      <p className="ba-foot">{t({ nl: "Een geleverde download betekent dat de server de PDF heeft verstuurd, niet dat de bezoeker hem heeft opgeslagen of gelezen. Geen IP-adressen of vingerafdrukken; bots en herhalingen binnen 30 minuten tellen niet mee.", en: "A delivered download means the server sent the PDF, not that the visitor saved or read it. No IP addresses or fingerprints; bots and repeats within 30 minutes are not counted.", de: "Ein ausgelieferter Download bedeutet, dass der Server das PDF gesendet hat, nicht dass es gespeichert oder gelesen wurde. Keine IP-Adressen oder Fingerprints; Bots und Wiederholungen innerhalb von 30 Minuten zählen nicht.", fr: "Un téléchargement livré signifie que le serveur a envoyé le PDF, pas que le visiteur l’a enregistré ou lu. Pas d’adresses IP ni d’empreintes ; les robots et les répétitions en moins de 30 minutes ne sont pas comptés." })}</p>
    </>}</ApiState>
    <ApiState error={versions.error} retry={versions.reload}>{versions.result && versions.result.data.length > 0 && <div className="ba-versions">
      <p className="ba-label"><FileText size={14} aria-hidden="true" />{t({ nl: "Gegenereerde versies", en: "Generated versions", de: "Erzeugte Versionen", fr: "Versions générées" })}</p>
      <ul>{versions.result.data.slice(0, 8).map(version => <li key={version.id}>
        <span><b>v{version.revision_no}</b> · {version.locale.toUpperCase()} · {money(version.asking_price_minor, version.currency)}</span>
        <span className="ba-muted">{when(version.created_at)}</span>
        {version.current ? <StatusBadge tone="success">{t({ nl: "Actueel", en: "Current", de: "Aktuell", fr: "Actuelle" })}</StatusBadge> : <StatusBadge tone="neutral">{t({ nl: "Archief", en: "Archive", de: "Archiv", fr: "Archive" })}</StatusBadge>}
        <a href={`/api/v1/listings/${encodeURIComponent(listingId)}/brochures/${encodeURIComponent(version.id)}`} className="ba-link">PDF</a>
      </li>)}</ul>
    </div>}</ApiState>
  </section>;
}
