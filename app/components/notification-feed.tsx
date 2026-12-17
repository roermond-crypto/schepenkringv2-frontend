"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { mutation } from "../api-client";
import { translate, type Locale, type Translation } from "../i18n";
import { ApiState, useApi } from "./api-state";

type Notice = { id: string; event_key: string; deep_link: string | null; created_at: string | null; read_at: string | null };
type Feed = Notice[];
const changed = "ns-notifications-changed";

/** Readable title per backend event key (most specific prefix wins). */
const titles: [string, Translation][] = [
  ["operational_task.assigned", { nl: "Nieuwe taak voor jou", en: "New task for you", de: "Neue Aufgabe für Sie", fr: "Nouvelle tâche pour vous" }],
  ["appointment.", { nl: "Afspraak bijgewerkt", en: "Appointment updated", de: "Termin aktualisiert", fr: "Rendez-vous mis à jour" }],
  ["inbox.", { nl: "Nieuw bericht", en: "New message", de: "Neue Nachricht", fr: "Nouveau message" }],
  ["mail_intake.", { nl: "E-mail wacht op beoordeling", en: "Email awaiting review", de: "E-Mail wartet auf Prüfung", fr: "E-mail en attente de vérification" }],
  ["contract.issued", { nl: "Contract klaar om te tekenen", en: "Contract ready to sign", de: "Vertrag bereit zur Unterschrift", fr: "Contrat prêt à signer" }],
  ["contract.completed", { nl: "Contract door iedereen getekend", en: "Contract signed by everyone", de: "Vertrag von allen unterschrieben", fr: "Contrat signé par tous" }],
  ["contract.", { nl: "Contract bijgewerkt", en: "Contract updated", de: "Vertrag aktualisiert", fr: "Contrat mis à jour" }],
  ["workflow.completed", { nl: "Traject afgerond", en: "Journey completed", de: "Ablauf abgeschlossen", fr: "Parcours terminé" }],
  ["workflow.", { nl: "Volgende stap in je traject", en: "Next step in your journey", de: "Nächster Schritt in Ihrem Ablauf", fr: "Prochaine étape de votre parcours" }],
  ["form.submitted", { nl: "Formulier ingediend", en: "Form submitted", de: "Formular eingereicht", fr: "Formulaire envoyé" }],
  ["form.", { nl: "Probleem met een formulier", en: "Problem with a form", de: "Problem mit einem Formular", fr: "Problème avec un formulaire" }],
  ["listing.review_requested", { nl: "Advertentie wacht op beoordeling", en: "Listing awaiting review", de: "Inserat wartet auf Prüfung", fr: "Annonce en attente de vérification" }],
  ["listing.review_decided", { nl: "Besluit over je advertentie", en: "Decision on your listing", de: "Entscheidung zu Ihrem Inserat", fr: "Décision sur votre annonce" }],
  ["listing.saved_search_match", { nl: "Nieuw jacht voor je zoekopdracht", en: "New yacht for your search", de: "Neue Yacht für Ihre Suche", fr: "Nouveau yacht pour votre recherche" }],
  ["yacht.ownership_reviewed", { nl: "Eigendom beoordeeld", en: "Ownership reviewed", de: "Eigentum geprüft", fr: "Propriété vérifiée" }],
  ["intake.", { nl: "Aanmelding: actie nodig", en: "Submission: action needed", de: "Anmeldung: Aktion erforderlich", fr: "Inscription : action requise" }],
  ["location.suggestion", { nl: "Locatievoorstel te beoordelen", en: "Location suggestion to review", de: "Standortvorschlag zu prüfen", fr: "Suggestion de lieu à vérifier" }],
];
const fallbackTitle: Translation = { nl: "Nieuwe melding", en: "New notification", de: "Neue Benachrichtigung", fr: "Nouvelle notification" };

/** Backend deep links are portal-neutral paths; map them onto this dashboard's routes. */
export function notificationHref(locale: Locale, link: string | null): string {
  const home = `/${locale}/dashboard`;
  if (!link || !link.startsWith("/") || link.startsWith("//")) return home;
  if (/^\/(nl|en|de|fr)(\/|$)/.test(link)) return link;
  if (link.startsWith("/dashboard")) return `/${locale}${link}`;
  const [path, query = ""] = link.split("?");
  const params = new URLSearchParams(query);
  if (path === "/harbour/tasks") return `${home}/planning/tasks?status=mine${params.get("task") ? "&task=" + encodeURIComponent(params.get("task")!) : ""}`;
  if (path === "/calendar") return params.get("appointment") ? `${home}/planning/appointments/${encodeURIComponent(params.get("appointment")!)}` : `${home}/planning`;
  if (path === "/inbox" || path === "/admin/mail-intake") return `${home}/messages${params.get("conversation") ? "?conversation=" + encodeURIComponent(params.get("conversation")!) : ""}`;
  if (path.startsWith("/my/yachts")) return `${home}/yachts`;
  return home;
}

function when(locale: Locale, value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat({ nl: "nl-NL", en: "en-GB", de: "de-DE", fr: "fr-FR" }[locale], sameDay ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

/** Unread count on the bell; refreshes every minute and whenever the list marks something read. */
export function NotificationBadge() {
  const feed = useApi<Feed>("/me/notifications?limit=1");
  const { refresh } = feed;
  useEffect(() => {
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener(changed, refresh);
    return () => { window.clearInterval(timer); window.removeEventListener(changed, refresh); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const count = (feed.result?.meta as { unread_count?: number } | undefined)?.unread_count ?? 0;
  return count > 0 ? <span className="ns-bell-badge" aria-hidden="true">{count > 9 ? "9+" : count}</span> : null;
}

/** The bell's list: the user's own in-app notifications, newest first. Opening one marks it read. */
export function NotificationFeed({ locale, close }: { locale: Locale; close?: () => void }) {
  const t = (value: Translation) => translate(locale, value);
  const feed = useApi<Feed>("/me/notifications?limit=8");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const items = feed.result?.data;
  const unread = (feed.result?.meta as { unread_count?: number } | undefined)?.unread_count ?? 0;
  const done = () => { feed.refresh(); window.dispatchEvent(new Event(changed)); };
  async function open(item: Notice) {
    const href = notificationHref(locale, item.deep_link);
    if (!item.read_at) await mutation(`/me/notifications/${encodeURIComponent(item.id)}/read`, "POST", {}).catch(() => undefined);
    done(); close?.(); router.push(href);
  }
  return <ApiState error={feed.error} retry={feed.reload}>
    {items && (items.length ? <>
      <ul className="ns-notice-list">
        {items.map(item => <li key={item.id} className={item.read_at ? undefined : "is-unread"}>
          <Link href={notificationHref(locale, item.deep_link)} onClick={event => { event.preventDefault(); void open(item); }}>
            <strong>{t(titles.find(([prefix]) => item.event_key.startsWith(prefix))?.[1] ?? fallbackTitle)}</strong>
            <small>{when(locale, item.created_at)}</small>
          </Link>
        </li>)}
      </ul>
      {unread > 0 && <button type="button" className="admin-inline-link" disabled={busy} onClick={async () => {
        setBusy(true); await mutation("/me/notifications/read-all", "POST", {}).catch(() => undefined); setBusy(false); done();
      }}>{t({ nl: "Alles als gelezen markeren", en: "Mark all as read", de: "Alle als gelesen markieren", fr: "Tout marquer comme lu" })}</button>}
    </> : <p>{t({ nl: "Geen meldingen.", en: "No notifications.", de: "Keine Benachrichtigungen.", fr: "Aucune notification." })}</p>)}
  </ApiState>;
}
