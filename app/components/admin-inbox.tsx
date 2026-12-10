"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  AlertTriangle, ArrowLeft, Bot, CalendarClock, CheckCheck, ChevronDown, Clock3, ExternalLink, FileSignature, Filter, Inbox as InboxIcon,
  Loader2, Mail, MessageCircle, MessageSquare, PanelRightClose, PanelRightOpen, Pin, RefreshCw, Search, Send, Ship, StickyNote, UserRound, X,
} from "lucide-react";
import { api, ApiError, mutation } from "../api-client";
import { mediaPath } from "../cms";
import { intlLocale, translator, type Locale, type Translation } from "../i18n";
import { statusLabel, term } from "../i18n-terms";
import { ApiState, useApi } from "./api-state";
import { InboxScopeFilters } from "./inbox-scope-filters";
import { BrandedEmail, createReplyDraft, ReplyDrafts } from "./inbox-replies";
import { AttachmentList, SafeEmail, type EvidenceMessage, MessageEvidence } from "./mail-evidence";
import { MailReview, MailboxHealth } from "./mail-review";
import { useSession } from "./session-workspace";
import { Avatar, EmptyState, Skeleton, StatusBadge, YachtThumb, formatMoney, statusTone } from "./ui";
import { useYachtCards } from "./sales-context";
import { stageLabel, useDealProgress } from "./deal-progress";
import { UpcomingSchedule } from "./viewing-flow";
import "../inbox.css";

type Conversation = { id: string; subject: string | null; channel: string; status: string; unread: number; review_status?: string | null; communication_mode?: string; case_id?: string | null; assignee_id?: string | number | null; assignee_name?: string | null; last_message_at?: string | null; version?: number;
  /* Optional fields the API may add later (rendered when present). */
  customer_name?: string | null; last_message_preview?: string | null };
type Message = EvidenceMessage;
type VisitorPlace = Record<string, string | number | boolean | null>;
type Thread = Conversation & { messages: Message[]; email_reply?: boolean; customer_language?: string | null; visitor_location?: { address?: VisitorPlace | null; marina?: VisitorPlace | null } | null };
const placeText = (place?: VisitorPlace | null) => !place ? "" : String(place.label ?? place.display_label ?? ["street", "house_number", "addition", "postal_code", "city", "country"].map(key => place[key]).filter(Boolean).join(" "));
type CaseRow = { id: string; yacht_id: string | null; listing_id: string | null; status: string; stage: string; priority?: string; broker_id: string | number | null; broker_name?: string | null; buyer_id?: string | number | null; seller_id?: string | number | null; last_activity_at?: string | null; source?: string };
type ListingRow = { id: string; yacht_id: string; title: string; status: string; slug?: string | null; asking_price_minor: number | null; currency: string; location_public?: string | null };
type PublicRow = { id: string; slug: string; make?: string | null; model?: string | null; build_year?: number | null; hero_image?: { url?: string | null; variants?: { profile?: string; format?: string; url?: string | null }[] } | null };
type Note = { id: string; author_id: string | number | null; body: string; created_at: string };
type Offer = { id: string; status: string; amount_minor: number; currency: string; terms?: { conditions?: string } | null; proposer_role?: string; created_at: string };
type Summary = { customer: string | null; email: string | null; preview: string | null };
type Folder = "all" | "unread" | "mine" | "open" | "closed";

const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

const copy = {
  inbox: { nl: "Inbox", en: "Inbox", de: "Posteingang", fr: "Boîte de réception" },
  untitled: { nl: "Gesprek zonder onderwerp", en: "Untitled conversation", de: "Gespräch ohne Betreff", fr: "Conversation sans objet" },
  visitor: { nl: "Websitebezoeker", en: "Website visitor", de: "Website-Besucher", fr: "Visiteur du site" },
  customer: { nl: "Klant", en: "Customer", de: "Kunde", fr: "Client" },
  you: { nl: "Jij", en: "You", de: "Sie", fr: "Vous" },
  system: { nl: "Automatische melding", en: "Automatic notification", de: "Automatische Benachrichtigung", fr: "Notification automatique" },
  search: { nl: "Zoek op naam, jacht of onderwerp…", en: "Search name, yacht or subject…", de: "Name, Yacht oder Betreff suchen…", fr: "Rechercher un nom, un yacht ou un objet…" },
  needsAction: { nl: "Actie nodig", en: "Needs action", de: "Aktion nötig", fr: "Action requise" },
  everything: { nl: "Alle gesprekken", en: "All conversations", de: "Alle Gespräche", fr: "Toutes les conversations" },
  pick: { nl: "Kies een gesprek", en: "Select a conversation", de: "Gespräch auswählen", fr: "Sélectionnez une conversation" },
  pickHint: { nl: "Kies links een gesprek om de berichten, het jacht en het dossier te zien.", en: "Choose a conversation on the left to see its messages, yacht and case.", de: "Wählen Sie links ein Gespräch, um Nachrichten, Yacht und Vorgang zu sehen.", fr: "Choisissez une conversation à gauche pour voir les messages, le yacht et le dossier." },
  back: { nl: "Terug", en: "Back", de: "Zurück", fr: "Retour" },
  details: { nl: "Details", en: "Details", de: "Details", fr: "Détails" },
  more: { nl: "Meer filters", en: "More filters", de: "Weitere Filter", fr: "Plus de filtres" },
  noResults: { nl: "Geen gesprekken met dit filter.", en: "No conversations match this filter.", de: "Keine Gespräche für diesen Filter.", fr: "Aucune conversation pour ce filtre." },
  noResultsHint: { nl: "Kies een ander filter of wis de zoekopdracht.", en: "Pick another filter or clear the search.", de: "Wählen Sie einen anderen Filter oder leeren Sie die Suche.", fr: "Choisissez un autre filtre ou effacez la recherche." },
  older: { nl: "Eerdere berichten laden", en: "Load earlier messages", de: "Frühere Nachrichten laden", fr: "Charger les messages précédents" },
  today: { nl: "Vandaag", en: "Today", de: "Heute", fr: "Aujourd’hui" },
  yesterday: { nl: "Gisteren", en: "Yesterday", de: "Gestern", fr: "Hier" },
  refresh: { nl: "Vernieuwen", en: "Refresh", de: "Aktualisieren", fr: "Actualiser" },
  previous: { nl: "Vorige", en: "Previous", de: "Zurück", fr: "Précédent" },
  next: { nl: "Volgende", en: "Next", de: "Weiter", fr: "Suivant" },
  note: { nl: "Interne notitie", en: "Internal note", de: "Interne Notiz", fr: "Note interne" },
  reply: { nl: "Antwoord", en: "Reply", de: "Antwort", fr: "Réponse" },
} satisfies Record<string, Translation>;

const folders: { key: Folder; label: Translation; query: string }[] = [
  { key: "all", label: { nl: "Alles", en: "All", de: "Alle", fr: "Tout" }, query: "" },
  { key: "unread", label: { nl: "Ongelezen", en: "Unread", de: "Ungelesen", fr: "Non lus" }, query: "unread=1" },
  { key: "mine", label: { nl: "Aan mij", en: "Assigned to me", de: "Mir zugewiesen", fr: "Assignés à moi" }, query: "view=assigned" },
  { key: "open", label: { nl: "Open", en: "Open", de: "Offen", fr: "Ouverts" }, query: "" },
  { key: "closed", label: { nl: "Gesloten", en: "Closed", de: "Geschlossen", fr: "Fermés" }, query: "" },
];

const extraFilters: { label: Translation; query: string }[] = [
  { label: { nl: "Te beoordelen", en: "Needs review", de: "Zu prüfen", fr: "À vérifier" }, query: "review_status=needs_review" },
  { label: { nl: "Niet toegewezen", en: "Unassigned", de: "Nicht zugewiesen", fr: "Non assignés" }, query: "view=unassigned" },
  { label: { nl: "Wacht op antwoord", en: "Awaiting reply", de: "Wartet auf Antwort", fr: "En attente de réponse" }, query: "view=needs_action" },
  { label: { nl: "Alleen e-mail", en: "Email only", de: "Nur E-Mail", fr: "E-mail uniquement" }, query: "channel=email" },
  { label: { nl: "Alleen websitechat", en: "Website chat only", de: "Nur Website-Chat", fr: "Chat du site uniquement" }, query: "channel=site_chat" },
];

const deliveryStatus: Record<string, Translation> = {
  sent: { nl: "Verzonden", en: "Sent", de: "Gesendet", fr: "Envoyé" },
  delivered: { nl: "Afgeleverd", en: "Delivered", de: "Zugestellt", fr: "Distribué" },
  released: { nl: "Geplaatst", en: "Posted", de: "Veröffentlicht", fr: "Publié" },
  received: { nl: "Ontvangen", en: "Received", de: "Empfangen", fr: "Reçu" },
  processed: { nl: "Ontvangen", en: "Received", de: "Empfangen", fr: "Reçu" },
  queued: { nl: "In wachtrij", en: "Queued", de: "In Warteschlange", fr: "En file d’attente" },
  sending: { nl: "Wordt verzonden", en: "Sending", de: "Wird gesendet", fr: "Envoi en cours" },
  failed: { nl: "Niet verzonden", en: "Not sent", de: "Nicht gesendet", fr: "Non envoyé" },
  pending_review: { nl: "Wacht op beoordeling", en: "Awaiting review", de: "Wartet auf Prüfung", fr: "En attente de vérification" },
};

/** Coloured action tag per conversation, derived from the linked case stage and review state. */
function actionTag(conversation: Conversation, caseRow?: CaseRow): { label: Translation; tone: "danger" | "warning" | "info" | "accent" | "brass" } | null {
  if (conversation.review_status === "needs_review") return { label: { nl: "Controleren", en: "Review", de: "Prüfen", fr: "À vérifier" }, tone: "danger" };
  switch (caseRow?.stage) {
    case "offer_pending": case "negotiating": return { label: { nl: "Bod", en: "Offer", de: "Angebot", fr: "Offre" }, tone: "warning" };
    case "viewing_requested": return { label: { nl: "Bezichtiging", en: "Viewing", de: "Besichtigung", fr: "Visite" }, tone: "accent" };
    case "contract_pending": case "agreed": return { label: { nl: "Contract", en: "Contract", de: "Vertrag", fr: "Contrat" }, tone: "brass" };
    case "new": return { label: { nl: "Nieuwe aanvraag", en: "New enquiry", de: "Neue Anfrage", fr: "Nouvelle demande" }, tone: "info" };
    default: return null;
  }
}

/** Stable "needs action" group: review required, or an offer/viewing waiting on the broker (does not jump when read). */
function needsAction(conversation: Conversation, caseRow?: CaseRow) {
  return conversation.review_status === "needs_review" || (conversation.status === "open" && ["offer_pending", "negotiating", "viewing_requested"].includes(caseRow?.stage ?? ""));
}

/* ----- derived customer / preview from real message data ----- */
const fromLine = /^(?:Van|From|Von|De)\s*:\s*([^<\n]+?)\s*(?:<([^>\s]+)>)?\s*$/m;
const bodyLine = /^(?:Bericht|Message|Nachricht)\s*:\s*(.+)$/m;
function summarize(messages: Message[]): Summary {
  const inbound = [...messages].reverse().find(message => message.direction === "inbound" && message.from && (message.from.name || message.from.address));
  let customer = inbound?.from?.name || inbound?.from?.address || null;
  let email = inbound?.from?.address || null;
  if (!customer) for (const message of messages) { const match = message.text?.match(fromLine); if (match) { customer = match[1].trim(); email = match[2] ?? null; break; } }
  const last = messages.at(-1);
  const text = last?.text ?? "";
  const quoted = text.match(bodyLine)?.[1];
  const preview = (quoted ?? text.split(/\n—|\n-- ?\n/)[0]).replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 160) || null;
  return { customer, email, preview };
}

/** Lazily loads the first visible conversations once (3 at a time) to show customer and last message.
 *  Capped to stay well inside the per-IP API rate limit; the API should expose these fields on the list. */
const SUMMARY_LIMIT = 15;
function useSummaries(source: Conversation[] | undefined) {
  const rows = source?.filter(row => !row.customer_name || !row.last_message_preview).slice(0, SUMMARY_LIMIT);
  const [summaries, setSummaries] = useState<Record<string, Summary>>({});
  const [loading, setLoading] = useState<Set<string>>(new Set());
  const requested = useRef(new Set<string>());
  const signature = rows?.map(row => row.id + "@" + (row.last_message_at ?? "")).join("|") ?? "";
  useEffect(() => {
    if (!rows?.length) return;
    const controller = new AbortController();
    const queue = rows.filter(row => !requested.current.has(row.id + "@" + (row.last_message_at ?? "")));
    queue.forEach(row => requested.current.add(row.id + "@" + (row.last_message_at ?? "")));
    let index = 0;
    setLoading(new Set(queue.map(row => row.id)));
    const worker = async () => {
      while (index < queue.length && !controller.signal.aborted) {
        const row = queue[index++];
        try {
          const { data } = await api<Thread>("/conversations/" + encodeURIComponent(row.id), { signal: controller.signal });
          if (!controller.signal.aborted) setSummaries(previous => ({ ...previous, [row.id]: summarize(data.messages ?? []) }));
        } catch (error) { requested.current.delete(row.id + "@" + (row.last_message_at ?? "")); if (error instanceof ApiError && error.status === 429) { index = queue.length; } }
      }
    };
    void Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker)).finally(() => { if (!controller.signal.aborted) setLoading(new Set()); });
    return () => { controller.abort(); queue.forEach(row => requested.current.delete(row.id + "@" + (row.last_message_at ?? ""))); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return { summaries, loading };
}

/** Case, listing and public photo lookups shared by the list and the details panel. */
function useDirectory(enabled: boolean) {
  const { account } = useSession();
  const cases = useApi<CaseRow[]>(enabled && account.capabilities.includes("cases.view") ? "/cases?limit=50" : null);
  const listings = useApi<ListingRow[]>(enabled ? "/listings?limit=50" : null);
  const published = useApi<PublicRow[]>(enabled ? "/public/listings?limit=48" : null);
  return useMemo(() => ({
    cases: new Map((cases.result?.data ?? []).map(row => [row.id, row])),
    listings: new Map((listings.result?.data ?? []).map(row => [row.id, row])),
    photos: new Map((published.result?.data ?? []).map(row => [row.id, row])),
  }), [cases.result, listings.result, published.result]);
}
type Directory = ReturnType<typeof useDirectory>;

function heroUrl(row?: PublicRow) {
  if (!row?.hero_image) return undefined;
  const small = row.hero_image.variants?.find(variant => variant.format === "webp" && variant.profile === "display")?.url;
  return mediaPath(small ?? row.hero_image.url);
}

function useRelative(locale: Locale) {
  return useCallback((value?: string | null) => {
    if (!value) return "";
    const date = new Date(value), now = new Date();
    const sameDay = date.toDateString() === now.toDateString();
    if (sameDay) return new Intl.DateTimeFormat(intlLocale[locale], { hour: "2-digit", minute: "2-digit" }).format(date);
    const days = Math.round((now.getTime() - date.getTime()) / 864e5);
    if (days < 7) return new Intl.DateTimeFormat(intlLocale[locale], { weekday: "short" }).format(date);
    return new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short" }).format(date);
  }, [locale]);
}

/* ====================================================================== */

export function AdminNotificationList({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const notifications = useApi<Conversation[]>("/conversations?unread=1&limit=5");
  const unread = notifications.result?.data.slice(0, 5);
  return <ApiState error={notifications.error} retry={notifications.reload}>
    {unread && (unread.length ? <ul className="admin-demo-list">
      {unread.map((item) => <li key={item.id}>
        <Link href={"/" + locale + "/dashboard/messages?conversation=" + encodeURIComponent(item.id)}><strong>{item.subject || t(copy.untitled)}</strong></Link><span>{term(locale, "channel", item.channel)}</span>
      </li>)}
    </ul> : <p>{t({ nl: "Geen ongelezen berichten.", en: "No unread messages.", de: "Keine ungelesenen Nachrichten.", fr: "Aucun message non lu." })}</p>)}
  </ApiState>;
}

export function AdminInbox({ locale = "en" }: { locale?: Locale }) {
  return <Suspense fallback={<div className="inbox-app"><Skeleton rows={6} /></div>}><InboxApp locale={locale} /></Suspense>;
}

function InboxApp({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { account } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedParam = searchParams.get("conversation");
  const selected = selectedParam && ULID.test(selectedParam) ? selectedParam : undefined;
  const caseParam = searchParams.get("case_id");
  const linkedCase = caseParam && ULID.test(caseParam) ? caseParam : undefined;
  // `folder` (inbox tabs) or `filter` (links from the Overview, e.g. ?filter=unread) selects the starting view.
  const filterParam = searchParams.get("filter");
  const filterAlias: Record<string, Folder> = { unread: "unread", mine: "mine", assigned: "mine", open: "open", closed: "closed", all: "all" };
  const requestedFolder = searchParams.get("folder") ?? (filterParam ? filterAlias[filterParam] : undefined);
  const folder = (folders.some(item => item.key === requestedFolder) ? requestedFolder : "all") as Folder;
  const filterExtra: Record<string, string> = { needs_review: "review_status=needs_review", unassigned: "view=unassigned", needs_action: "view=needs_action", email: "channel=email", chat: "channel=site_chat" };
  const [extra, setExtra] = useState(filterParam ? filterExtra[filterParam] ?? "" : "");
  const [scope, setScope] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // The API searches every conversation in scope (customer, yacht, subject, broker, latest message), not just this page.
  const [query, setQuery] = useState("");
  useEffect(() => { const timer = window.setTimeout(() => { const next = search.trim(); setQuery(current => { if (current !== next) setCursor(null); return next; }); }, 350); return () => window.clearTimeout(timer); }, [search]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [mobileDetails, setMobileDetails] = useState(false);
  useEffect(() => { try { setDetailsOpen(localStorage.getItem("ns.inbox.details") !== "closed"); } catch { /* storage disabled */ } }, []);
  const toggleDetails = () => { setDetailsOpen(open => { try { localStorage.setItem("ns.inbox.details", open ? "closed" : "open"); } catch { /* ignore */ } return !open; }); setMobileDetails(open => !open); };

  const navigate = useCallback((changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(changes).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    router.replace(pathname + (next.size ? "?" + next : ""), { scroll: false });
  }, [pathname, router, searchParams]);
  const select = (id?: string) => { setMobileDetails(false); if (id) sessionStorage.setItem("ns-inbox-last", id); navigate({ conversation: id ?? null }); };

  // Scope of the user's active context (location / case), same as before.
  const baseParams = useMemo(() => {
    const params = new URLSearchParams(scope);
    const { scope_type, scope_id } = account.active_context;
    if (scope_id && scope_type === "location") params.set("location_id", scope_id);
    if (scope_id && scope_type === "case") params.set("case_id", scope_id);
    else if (linkedCase) params.set("case_id", linkedCase);
    if (query.length >= 2) params.set("search", query.slice(0, 120));
    return params;
  }, [account.active_context, linkedCase, scope, query]);

  const listParams = new URLSearchParams(baseParams);
  new URLSearchParams(folders.find(item => item.key === folder)?.query ?? "").forEach((value, key) => listParams.set(key, value));
  new URLSearchParams(extra).forEach((value, key) => listParams.set(key, value));
  listParams.set("limit", "25");
  if (cursor) listParams.set("cursor", cursor);
  const list = useApi<Conversation[]>("/conversations?" + listParams);
  // Folder counts come from the unfiltered page of the same scope.
  const countParams = new URLSearchParams(baseParams); countParams.set("limit", "50");
  const sameAsList = listParams.toString() === new URLSearchParams([...baseParams, ["limit", "25"]]).toString() && folder === "all";
  const counted = useApi<Conversation[]>(sameAsList ? null : "/conversations?" + countParams);
  const all = sameAsList ? list : counted;
  const directory = useDirectory(true);
  const rows = list.result?.data;
  const { summaries, loading: summarizing } = useSummaries(rows);
  const relative = useRelative(locale);

  // Live updates: quietly re-read every 30 seconds so customer replies appear in the same thread.
  const refreshList = list.refresh, refreshAll = all.refresh;
  useEffect(() => { const timer = window.setInterval(() => { refreshList(); refreshAll(); }, 30000); return () => window.clearInterval(timer); }, [refreshList, refreshAll]);

  // A case link opens its first conversation.
  const openedCase = useRef(false);
  // Coming back to the inbox reopens the last conversation, but only when it has nothing unread, so opening it never marks new messages as read (client V5 §2).
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || selected || linkedCase || !rows?.length || matchMedia("(max-width: 900px)").matches) return;
    restored.current = true;
    const last = sessionStorage.getItem("ns-inbox-last"), row = rows.find(item => item.id === last);
    if (row && row.unread === 0) navigate({ conversation: row.id });
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (linkedCase && !selected && !openedCase.current && rows?.length) { openedCase.current = true; select(rows[0].id); } }); // eslint-disable-line react-hooks/exhaustive-deps

  const me = String(account.id);
  const counts = useMemo(() => {
    const data = all.result?.data ?? []; const more = all.result?.meta?.next_cursor ? "+" : "";
    const count = (filter: (row: Conversation) => boolean) => { const value = data.filter(filter).length; return value ? value + (more && value === data.length ? more : "") : ""; };
    return { all: data.length ? data.length + more : "", unread: count(row => row.unread > 0), mine: count(row => String(row.assignee_id ?? "") === me), open: count(row => row.status === "open"), closed: count(row => row.status === "closed" || row.status === "resolved") } as Record<Folder, string>;
  }, [all.result, me]);

  const yachtOf = (row: Conversation) => { const caseRow = row.case_id ? directory.cases.get(row.case_id) : undefined; const listing = caseRow?.listing_id ? directory.listings.get(caseRow.listing_id) : undefined; return { caseRow, listing, photo: listing ? heroUrl(directory.photos.get(listing.id)) : undefined }; };
  const visible = (rows ?? []).filter(row => folder === "open" ? row.status === "open" : folder === "closed" ? ["closed", "resolved"].includes(row.status) : true);
  const pinned = visible.filter(row => needsAction(row, yachtOf(row).caseRow));
  const rest = visible.filter(row => !pinned.includes(row));
  const meta = list.result?.meta;

  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => { const node = frame.current; if (!node) return; const top = node.getBoundingClientRect().top + window.scrollY; node.style.setProperty("--inbox-height", Math.max(560, window.innerHeight - Math.min(top, 260) - 24) + "px"); };
    fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit);
  }, []);

  const row = (item: Conversation) => {
    const { caseRow, listing, photo } = yachtOf(item);
    const summary = summaries[item.id];
    const name = item.customer_name || summary?.customer || (item.channel === "site_chat" ? t(copy.visitor) : null);
    const tag = actionTag(item, caseRow);
    const ChannelIcon = item.channel === "email" ? Mail : MessageCircle;
    return <li key={item.id}>
      <button type="button" className="inbox-row" aria-current={selected === item.id ? "true" : undefined} data-unread={item.unread > 0 || undefined} onClick={() => select(item.id)}>
        <span className="inbox-row-avatar"><Avatar name={name || "?"} size={40} /><span className={`inbox-channel inbox-channel-${item.channel}`} title={term(locale, "channel", item.channel)}><ChannelIcon size={10} strokeWidth={2.6} aria-hidden="true" /></span></span>
        <span className="inbox-row-main">
          <span className="inbox-row-top"><strong className="inbox-row-name">{name ?? (summarizing.has(item.id) ? <span className="inbox-shimmer" /> : item.channel === "email" ? t({ nl: "E-mailcontact", en: "Email contact", de: "E-Mail-Kontakt", fr: "Contact e-mail" }) : t(copy.customer))}</strong><time dateTime={item.last_message_at ?? undefined}>{relative(item.last_message_at)}</time></span>
          {/* Do not repeat the yacht name: the subject is shown only when it adds something (client V5 §2). */}
          {!(listing && item.subject && item.subject.toLowerCase().includes(listing.title.toLowerCase())) && <span className="inbox-row-subject">{item.subject || t(copy.untitled)}</span>}
          <span className="inbox-row-preview">{item.last_message_preview || summary?.preview || " "}</span>
          <span className="inbox-row-foot">
            {listing ? <span className="inbox-row-yacht"><YachtThumb src={photo} size={18} rounded={4} />{listing.title}</span> : <span className="inbox-row-yacht inbox-row-yacht-none">{term(locale, "channel", item.channel)}</span>}
            {tag && <span className={`inbox-tag inbox-tag-${tag.tone}`}>{t(tag.label)}</span>}
            {item.unread > 0 && <span className="inbox-unread" aria-label={`${item.unread} ${t({ nl: "ongelezen", en: "unread", de: "ungelesen", fr: "non lus" })}`}>{item.unread}</span>}
          </span>
        </span>
      </button>
    </li>;
  };
  const extraActive = extraFilters.find(item => item.query === extra);
  const scopeCount = new URLSearchParams(scope).size;

  return <div ref={frame} className="inbox-app" data-selected={selected ? "true" : undefined} data-details={detailsOpen ? "open" : "closed"} data-mobile-details={mobileDetails ? "open" : undefined}>
    {/* LEFT — conversations */}
    <section className="inbox-list-pane" aria-label={t(copy.inbox)}>
      <header className="inbox-list-head">
        <div className="inbox-list-title"><InboxIcon size={18} aria-hidden="true" /><h2>{t(copy.inbox)}</h2>
          <button type="button" className="inbox-icon-button" aria-label={t(copy.refresh)} title={t(copy.refresh)} onClick={() => { list.refresh(); all.refresh(); }}><RefreshCw size={15} /></button></div>
        <label className="inbox-search"><Search size={15} aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t(copy.search)} aria-label={t(copy.search)} />{search && <button type="button" className="inbox-search-clear" aria-label={t({ nl: "Zoekopdracht wissen", en: "Clear search", de: "Suche leeren", fr: "Effacer la recherche" })} onClick={() => setSearch("")}><X size={14} /></button>}</label>
        <nav className="inbox-folders" aria-label={t({ nl: "Mappen", en: "Folders", de: "Ordner", fr: "Dossiers" })}>
          {folders.map(item => <button type="button" key={item.key} aria-pressed={folder === item.key} onClick={() => { setCursor(null); navigate({ folder: item.key === "all" ? null : item.key, filter: null }); }}>
            {t(item.label)}{counts[item.key] && <span className="inbox-folder-count">{counts[item.key]}</span>}
          </button>)}
        </nav>
        <div className="inbox-more">
          <button type="button" className="inbox-more-toggle" aria-expanded={moreOpen} onClick={() => setMoreOpen(open => !open)}><Filter size={14} aria-hidden="true" />{t(copy.more)}{(extraActive || scopeCount > 0) && <span className="inbox-folder-count">{(extraActive ? 1 : 0) + scopeCount}</span>}<ChevronDown size={14} aria-hidden="true" /></button>
          {extraActive && <button type="button" className="inbox-chip" onClick={() => { setExtra(""); setCursor(null); }}>{t(extraActive.label)}<X size={12} aria-hidden="true" /></button>}
          {moreOpen && <div className="inbox-more-panel">
            <div className="inbox-more-filters" role="group" aria-label={t(copy.more)}>
              {extraFilters.map(item => <button type="button" key={item.query} aria-pressed={extra === item.query} onClick={() => { setExtra(extra === item.query ? "" : item.query); setCursor(null); }}>{t(item.label)}</button>)}
            </div>
            <InboxScopeFilters locale={locale} value={scope} onChange={value => { setScope(value); setCursor(null); setMoreOpen(false); }} />
            <MailboxHealth locale={locale} />
          </div>}
        </div>
      </header>
      <div className="inbox-list-scroll">
        <ApiState error={list.error} retry={list.reload}>
          {!list.result ? <div className="inbox-list-loading"><Skeleton rows={7} height={44} /></div> : visible.length ? <>
            {pinned.length > 0 && <><h3 className="inbox-group"><Pin size={12} aria-hidden="true" />{t(copy.needsAction)}<span>{pinned.length}</span></h3><ul className="inbox-rows">{pinned.map(row)}</ul></>}
            {rest.length > 0 && <>{pinned.length > 0 && <h3 className="inbox-group">{t(copy.everything)}<span>{rest.length}</span></h3>}<ul className="inbox-rows">{rest.map(row)}</ul></>}
          </> : <EmptyState icon={<InboxIcon size={22} />} title={t(copy.noResults)}>{t(copy.noResultsHint)}</EmptyState>}
          {(meta?.prev_cursor || meta?.next_cursor) && <div className="inbox-pager">
            <button type="button" className="inbox-btn" disabled={!meta?.prev_cursor} onClick={() => setCursor(meta?.prev_cursor ?? null)}>{t(copy.previous)}</button>
            <button type="button" className="inbox-btn" disabled={!meta?.next_cursor} onClick={() => setCursor(meta?.next_cursor ?? null)}>{t(copy.next)}</button>
          </div>}
        </ApiState>
      </div>
    </section>

    {/* CENTER + RIGHT */}
    {selected ? <ConversationView key={selected} id={selected} locale={locale} directory={directory} summary={summaries[selected]} detailsOpen={detailsOpen} toggleDetails={toggleDetails}
      onBack={() => select(undefined)} onChanged={() => { list.refresh(); all.refresh(); }} /> : <section className="inbox-thread-pane inbox-thread-empty"><EmptyState icon={<MessageSquare size={22} />} title={t(copy.pick)}>{t(copy.pickHint)}</EmptyState></section>}
  </div>;
}

/* ====================================================================== */

function ConversationView({ id, locale, directory, summary, detailsOpen, toggleDetails, onBack, onChanged }: { id: string; locale: Locale; directory: Directory; summary?: Summary; detailsOpen: boolean; toggleDetails: () => void; onBack: () => void; onChanged: () => void }) {
  const t = translator(locale);
  const { account } = useSession();
  const state = useApi<Thread>("/conversations/" + encodeURIComponent(id));
  const thread = state.result?.data;
  const notes = useApi<Note[]>(thread?.case_id ? "/cases/" + encodeURIComponent(thread.case_id) + "/notes" : null);
  const [earlier, setEarlier] = useState<Message[]>([]);
  const [noEarlier, setNoEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [reviewSource, setReviewSource] = useState<EvidenceMessage>();
  const [draftRevision, setDraftRevision] = useState(0);
  const markedRead = useRef(false);
  const [assigning, setAssigning] = useState(false);
  const assign = async (assignee: number | null) => {
    if (!thread) return;
    setAssigning(true);
    try { await mutation("/conversations/" + encodeURIComponent(id) + "/assignee", "PATCH", { assignee_id: assignee, expected_version: thread.version }); state.reload(); onChanged(); }
    catch { state.reload(); } finally { setAssigning(false); }
  };
  const end = useRef<HTMLDivElement>(null);
  const caseRow = thread?.case_id ? directory.cases.get(thread.case_id) : undefined;
  const reload = state.refresh;

  // Opening a conversation marks it as read (explicit read cursor, like an email client).
  useEffect(() => {
    const latest = thread?.messages.at(-1);
    if (!thread || !latest || !thread.unread || markedRead.current) return;
    markedRead.current = true;
    api("/conversations/" + encodeURIComponent(id) + "/read-state", { method: "PATCH", body: { read_cursor: latest.id }, idempotencyKey: crypto.randomUUID() }).then(onChanged).catch(() => { markedRead.current = false; });
  }, [thread, id, onChanged]);
  useEffect(() => { const timer = window.setInterval(() => reload(), 30000); return () => window.clearInterval(timer); }, [reload]);
  const messageCount = thread?.messages.length ?? 0;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messageCount, id]);

  async function loadEarlier() {
    const first = earlier[0] ?? thread?.messages[0]; if (!first || loadingEarlier) return;
    setLoadingEarlier(true);
    try { const { data } = await api<Message[]>("/conversations/" + encodeURIComponent(id) + "/messages?before=" + encodeURIComponent(first.id)); if (!data.length) setNoEarlier(true); setEarlier(previous => [...data, ...previous]); }
    catch { setNoEarlier(true); } finally { setLoadingEarlier(false); }
  }

  // A conversation opened by link may not be on the loaded list page: read the customer from its own messages.
  const own = useMemo(() => thread ? summarize(thread.messages) : undefined, [thread]);
  const name = thread?.customer_name || summary?.customer || own?.customer || (thread?.channel === "site_chat" ? t(copy.visitor) : t(copy.customer));
  const listing = caseRow?.listing_id ? directory.listings.get(caseRow.listing_id) : undefined;
  const me = String(account.id);
  const messages = [...earlier, ...(thread?.messages ?? [])].filter(message => thread?.review_status !== "needs_review" || message.id !== reviewSource?.id);
  type Item = { kind: "message"; at: string; message: Message } | { kind: "note"; at: string; note: Note };
  const items: Item[] = [
    ...messages.map(message => ({ kind: "message" as const, at: message.received_at || message.sent_at || message.created_at || "", message })),
    ...(notes.result?.data ?? []).map(note => ({ kind: "note" as const, at: note.created_at, note })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const dayLabel = (value: string) => {
    const date = new Date(value), today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return t(copy.today);
    if (date.toDateString() === yesterday.toDateString()) return t(copy.yesterday);
    return new Intl.DateTimeFormat(intlLocale[locale], { weekday: "long", day: "numeric", month: "long", year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" }).format(date);
  };
  const timeOf = (value: string) => value ? new Intl.DateTimeFormat(intlLocale[locale], { hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "";
  let lastDay = "";

  return <>
    <section className="inbox-thread-pane" aria-label={thread?.subject || t(copy.untitled)}>
      <header className="inbox-thread-head">
        <button type="button" className="inbox-icon-button inbox-back" aria-label={t(copy.back)} onClick={onBack}><ArrowLeft size={18} /></button>
        <Avatar name={name} size={40} />
        <div className="inbox-thread-titles">
          <h2>{thread ? thread.subject || t(copy.untitled) : <span className="inbox-shimmer inbox-shimmer-wide" />}</h2>
          <p><strong>{name}</strong>{(summary ?? own)?.email && <span> · {(summary ?? own)?.email}</span>}{listing && <> · <Link href={`/${locale}/dashboard/yachts/${caseRow?.yacht_id}`} className="inbox-inline-yacht"><Ship size={13} aria-hidden="true" />{listing.title}</Link></>}</p>
        </div>
        <div className="inbox-thread-badges">
          {thread && <StatusBadge tone={statusTone(thread.status)}>{term(locale, "conversationStatus", thread.status)}</StatusBadge>}
          {thread && <span className="inbox-assignee"><UserRound size={13} aria-hidden="true" />{thread.assignee_id == null ? t({ nl: "Niet toegewezen", en: "Unassigned", de: "Nicht zugewiesen", fr: "Non assigné" }) : String(thread.assignee_id) === me ? t({ nl: "Aan jou toegewezen", en: "Assigned to you", de: "Ihnen zugewiesen", fr: "Assigné à vous" }) : thread.assignee_name ? t({ nl: "Toegewezen aan", en: "Assigned to", de: "Zugewiesen an", fr: "Assigné à" }) + " " + thread.assignee_name : t({ nl: "Toegewezen", en: "Assigned", de: "Zugewiesen", fr: "Assigné" })}</span>}
          {thread && thread.version != null && <button type="button" className="inbox-btn inbox-assign" disabled={assigning} onClick={() => void assign(String(thread.assignee_id ?? "") === me ? null : Number(me))}>{String(thread.assignee_id ?? "") === me ? t({ nl: "Vrijgeven", en: "Unassign", de: "Freigeben", fr: "Libérer" }) : t({ nl: "Aan mij toewijzen", en: "Assign to me", de: "Mir zuweisen", fr: "M’assigner" })}</button>}
          <button type="button" className="inbox-icon-button inbox-details-toggle" aria-pressed={detailsOpen} aria-label={t(copy.details)} title={t(copy.details)} onClick={toggleDetails}>{detailsOpen ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}</button>
        </div>
      </header>

      <div className="inbox-thread-scroll">
        <ApiState error={state.error} retry={state.reload}>
          {!thread ? <div className="inbox-thread-loading"><Skeleton rows={4} height={56} /></div> : <>
            {thread.review_status === "needs_review" && <div className="inbox-banner inbox-banner-danger" role="status"><AlertTriangle size={16} aria-hidden="true" /><div><strong>{t({ nl: "Menselijke beoordeling vereist", en: "Human review required", de: "Menschliche Prüfung erforderlich", fr: "Vérification humaine requise" })}</strong><span>{t({ nl: "Koppel eerst de juiste koper en advertentie voordat je antwoordt.", en: "Match the buyer and listing before replying.", de: "Ordnen Sie zuerst Käufer und Inserat zu, bevor Sie antworten.", fr: "Associez l’acheteur et l’annonce avant de répondre." })}</span></div></div>}
            {thread.communication_mode === "broker_review_before_send" && <div className="inbox-banner" role="status"><Clock3 size={16} aria-hidden="true" /><span>{t({ nl: "Berichten van klanten worden eerst door de makelaar beoordeeld.", en: "Customer messages are reviewed by the broker before delivery.", de: "Kundennachrichten werden vor der Zustellung vom Makler geprüft.", fr: "Les messages des clients sont vérifiés par le courtier avant livraison." })}</span></div>}
            {thread.review_status === "needs_review" && reviewSource && <section className="inbox-review-source"><h3>{t({ nl: "Originele bron van deze suggestie", en: "Original source for this suggestion", de: "Originalquelle dieses Vorschlags", fr: "Source d’origine de cette suggestion" })}</h3><MessageEvidence message={reviewSource} locale={locale} /></section>}
            {!noEarlier && messages.length >= 10 && <button type="button" className="inbox-earlier" disabled={loadingEarlier} onClick={() => void loadEarlier()}>{loadingEarlier ? <Loader2 size={14} className="inbox-spin" aria-hidden="true" /> : null}{t(copy.older)}</button>}
            {items.length ? <ol className="inbox-timeline">
              {items.map(item => {
                const day = item.at ? new Date(item.at).toDateString() : "";
                const separator = day && day !== lastDay ? <li className="inbox-day" key={"day-" + day}><span>{dayLabel(item.at)}</span></li> : null;
                if (day) lastDay = day;
                if (item.kind === "note") return [separator, <li key={item.note.id} className="inbox-item inbox-item-note">
                  <div className="inbox-bubble"><span className="inbox-bubble-meta"><StickyNote size={13} aria-hidden="true" /><strong>{t(copy.note)}</strong>{String(item.note.author_id) === me ? " · " + t(copy.you) : ""}<time>{timeOf(item.at)}</time></span><p className="inbox-plain">{item.note.body}</p></div>
                </li>];
                const message = item.message;
                const outbound = message.direction === "outbound" || (message.author_id != null && String(message.author_id) === me);
                const automatic = outbound && message.author_id == null;
                const author = outbound ? automatic ? t(copy.system) : String(message.author_id) === me ? t(copy.you) : t({ nl: "Team", en: "Team", de: "Team", fr: "Équipe" }) : message.from?.name || message.from?.address || name;
                return [separator, <li key={message.id} className={`inbox-item ${outbound ? "inbox-item-out" : "inbox-item-in"}${automatic ? " inbox-item-auto" : ""}`}>
                  {!outbound && <Avatar name={author} size={30} />}
                  <MessageBubble message={message} author={author} automatic={automatic} time={timeOf(item.at)} locale={locale} />
                </li>];
              })}
            </ol> : <EmptyState icon={<MessageSquare size={22} />} title={t({ nl: "Nog geen berichten", en: "No messages yet", de: "Noch keine Nachrichten", fr: "Pas encore de messages" })} />}
            {(placeText(thread.visitor_location?.marina) || placeText(thread.visitor_location?.address)) && <dl className="inbox-visitor-location">
              {placeText(thread.visitor_location?.marina) && <><dt>{t({ nl: "Ligplaats van bezoeker", en: "Visitor's mooring", de: "Liegeplatz des Besuchers", fr: "Emplacement du visiteur" })}</dt><dd>{placeText(thread.visitor_location?.marina)}</dd></>}
              {placeText(thread.visitor_location?.address) && <><dt>{t({ nl: "Adres van bezoeker", en: "Visitor's address", de: "Adresse des Besuchers", fr: "Adresse du visiteur" })}</dt><dd>{placeText(thread.visitor_location?.address)}</dd></>}
            </dl>}
            {thread.review_status === "needs_review" && <MailReview id={id} locale={locale} onSource={setReviewSource} resolved={() => { state.reload(); onChanged(); }} />}
            <div ref={end} />
          </>}
        </ApiState>
      </div>

      {thread && <footer className="inbox-composer-wrap">
        {(thread.email_reply || (thread.channel === "email" && thread.case_id && thread.review_status === "matched")) && <ReplyDrafts id={id} locale={locale} revision={draftRevision} onSent={() => { reload(); onChanged(); }} />}
        <Composer thread={thread} locale={locale} canNote={!!thread.case_id && !!notes.result} onSent={() => { reload(); onChanged(); }} onDraft={() => setDraftRevision(value => value + 1)} onNote={() => notes.refresh()} />
      </footer>}
    </section>
    <DetailsPane thread={thread} caseRow={caseRow} directory={directory} summary={summary ?? own} name={name} locale={locale} onClose={toggleDetails} />
  </>;
}

function MessageBubble({ message, author, automatic, time, locale }: { message: Message; author: string; automatic: boolean; time: string; locale: Locale }) {
  const t = translator(locale);
  const [original, setOriginal] = useState(!message.text && !!message.html);
  const [expanded, setExpanded] = useState(false);
  const text = message.text ?? "";
  const long = text.length > 900;
  const status = message.status ? deliveryStatus[message.status] : undefined;
  return <div className="inbox-bubble">
    <span className="inbox-bubble-meta">
      {automatic && <Bot size={13} aria-hidden="true" />}<strong>{author}</strong>
      {message.channel && <span className="inbox-bubble-channel">{message.channel === "email" ? <Mail size={12} aria-hidden="true" /> : <MessageCircle size={12} aria-hidden="true" />}</span>}
      <time dateTime={message.created_at ?? undefined}>{time}</time>
    </span>
    {message.subject && message.channel === "email" && <span className="inbox-bubble-subject">{message.subject}</span>}
    {original && message.html ? (message.direction === "outbound" ? <BrandedEmail html={message.html} title={message.subject ?? ""} /> : <SafeEmail html={message.html} locale={locale} />) : <p className={`inbox-plain${long && !expanded ? " inbox-clamp" : ""}`}>{text || t({ nl: "Geen berichttekst. Bekijk de bijlagen.", en: "No message text. See the attachments.", de: "Kein Nachrichtentext. Siehe Anhänge.", fr: "Pas de texte. Voir les pièces jointes." })}</p>}
    <AttachmentList messageId={message.id} attachments={message.attachments} locale={locale} />
    <span className="inbox-bubble-foot">
      {long && !original && <button type="button" className="inbox-link-button" onClick={() => setExpanded(value => !value)}>{expanded ? t({ nl: "Minder tonen", en: "Show less", de: "Weniger anzeigen", fr: "Afficher moins" }) : t({ nl: "Volledig bericht", en: "Full message", de: "Ganze Nachricht", fr: "Message complet" })}</button>}
      {message.html && message.text && <button type="button" className="inbox-link-button" aria-pressed={original} onClick={() => setOriginal(value => !value)}>{original ? t({ nl: "Platte tekst", en: "Plain text", de: "Klartext", fr: "Texte brut" }) : t({ nl: "Originele e-mail", en: "Original email", de: "Original-E-Mail", fr: "E-mail d’origine" })}</button>}
      {status && <span className={`inbox-delivery inbox-delivery-${message.status}`}>{message.status === "failed" ? <AlertTriangle size={12} aria-hidden="true" /> : <CheckCheck size={12} aria-hidden="true" />}{t(status)}</span>}
    </span>
  </div>;
}

/* ----- composer ----- */
function Composer({ thread, locale, canNote, onSent, onDraft, onNote }: { thread: Thread; locale: Locale; canNote: boolean; onSent: () => void; onDraft: () => void; onNote: () => void }) {
  const t = translator(locale);
  const { account } = useSession();
  // A case conversation whose customer has an e-mail address is answered by (branded, threaded) e-mail.
  const email = !!thread.email_reply || (thread.channel === "email" && !!thread.case_id && thread.review_status === "matched");
  const chat = !email && thread.channel === "site_chat" && account.capabilities.includes("messages.send");
  const canReply = chat || email;
  const [mode, setMode] = useState<"reply" | "note">(canReply ? "reply" : "note");
  const [body, setBody] = useState("");
  // Answer in the customer's language by default (the language of their latest message), else the staff member's own.
  const customerLanguage = (thread.customer_language ?? [...thread.messages].reverse().find(message => message.direction === "inbound" && message.language)?.language)?.slice(0, 2).toLowerCase();
  const [language, setLanguage] = useState<string>(customerLanguage && ["nl", "en", "de", "fr"].includes(customerLanguage) ? customerLanguage : locale);
  const [busy, setBusy] = useState<"" | "send" | "suggest">("");
  const [fault, setFault] = useState<unknown>();
  const [done, setDone] = useState("");
  const pending = useRef<{ body: string; key: string } | null>(null);
  if (!canReply && !canNote) return thread.review_status === "needs_review" ? null : <p className="inbox-composer-locked">{t({ nl: "Je kunt dit gesprek lezen, maar niet beantwoorden.", en: "You can read this conversation but not reply.", de: "Sie können dieses Gespräch lesen, aber nicht beantworten.", fr: "Vous pouvez lire cette conversation mais pas y répondre." })}</p>;

  async function submit(suggest = false) {
    if (busy || (!suggest && !body.trim())) return;
    setBusy(suggest ? "suggest" : "send"); setFault(undefined); setDone("");
    try {
      if (mode === "note") {
        await api("/cases/" + encodeURIComponent(thread.case_id!) + "/notes", { method: "POST", body: { body }, idempotencyKey: crypto.randomUUID() });
        setBody(""); onNote(); setDone(t({ nl: "Notitie opgeslagen", en: "Note saved", de: "Notiz gespeichert", fr: "Note enregistrée" }));
      } else if (email) {
        await createReplyDraft(thread.id, { language, body: suggest ? undefined : body });
        if (!suggest) setBody("");
        onDraft(); setDone(t({ nl: "E-mail voorbereid: controleer hem hierboven en verzend", en: "Email prepared: review it above and send", de: "E-Mail vorbereitet: oben prüfen und senden", fr: "E-mail préparé : vérifiez-le ci-dessus et envoyez" }));
      } else {
        if (pending.current?.body !== body) pending.current = { body, key: crypto.randomUUID() };
        await api("/conversations/" + encodeURIComponent(thread.id) + "/messages", { method: "POST", body: { body }, idempotencyKey: pending.current.key });
        pending.current = null; setBody(""); onSent(); setDone(t({ nl: "Bericht verzonden", en: "Message sent", de: "Nachricht gesendet", fr: "Message envoyé" }));
      }
    } catch (error) { setFault(error); if (error instanceof ApiError && error.status < 500) pending.current = null; }
    finally { setBusy(""); }
  }
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void submit(); } };
  const placeholder = mode === "note" ? t({ nl: "Schrijf een interne notitie (alleen zichtbaar voor je team)…", en: "Write an internal note (visible to your team only)…", de: "Interne Notiz schreiben (nur für Ihr Team sichtbar)…", fr: "Rédigez une note interne (visible uniquement par votre équipe)…" })
    : email ? t({ nl: "Schrijf je antwoord… je keurt het goed voordat het via de mailbox wordt verzonden", en: "Write your reply… you approve it before it is sent through the mailbox", de: "Antwort schreiben… Sie geben sie frei, bevor sie über das Postfach gesendet wird", fr: "Rédigez votre réponse… vous l’approuvez avant l’envoi via la boîte mail" })
    : t({ nl: "Schrijf een bericht…", en: "Write a message…", de: "Nachricht schreiben…", fr: "Écrivez un message…" });
  return <form className="inbox-composer" data-mode={mode} onSubmit={event => { event.preventDefault(); void submit(); }}>
    <div className="inbox-composer-tabs" role="tablist">
      {canReply && <button type="button" role="tab" aria-selected={mode === "reply"} onClick={() => setMode("reply")}>{email ? <Mail size={14} aria-hidden="true" /> : <MessageCircle size={14} aria-hidden="true" />}{t(copy.reply)}</button>}
      {canNote && <button type="button" role="tab" aria-selected={mode === "note"} onClick={() => setMode("note")}><StickyNote size={14} aria-hidden="true" />{t(copy.note)}</button>}
      {mode === "reply" && email && <label className="inbox-composer-language"><span className="sr-only">{t({ nl: "Taal van het antwoord", en: "Reply language", de: "Sprache der Antwort", fr: "Langue de la réponse" })}</span>
        <Select value={language} onChange={event => setLanguage(event.target.value as typeof language)}><option value="nl">NL</option><option value="en">EN</option><option value="de">DE</option><option value="fr">FR</option></Select></label>}
    </div>
    <textarea value={body} onChange={event => { setBody(event.target.value); setDone(""); }} onKeyDown={onKey} rows={3} maxLength={mode === "reply" && email ? 20000 : 5000} placeholder={placeholder} aria-label={placeholder} />
    <div className="inbox-composer-bar">
      <span className="inbox-composer-status" role="status">{done && <><CheckCheck size={14} aria-hidden="true" />{done}</>}{!done && <kbd>⌘ ↵</kbd>}</span>
      {mode === "reply" && email && <button type="button" className="inbox-btn" disabled={!!busy} onClick={() => void submit(true)} title={t({ nl: "Standaardantwoord op basis van het dossier", en: "Standard reply based on the case", de: "Standardantwort auf Basis des Vorgangs", fr: "Réponse standard basée sur le dossier" })}>{busy === "suggest" ? <Loader2 size={14} className="inbox-spin" aria-hidden="true" /> : <FileSignature size={14} aria-hidden="true" />}{t({ nl: "Standaardantwoord", en: "Standard reply", de: "Standardantwort", fr: "Réponse standard" })}</button>}
      <button className="inbox-btn inbox-btn-primary" disabled={!!busy || !body.trim()}>{busy === "send" ? <Loader2 size={14} className="inbox-spin" aria-hidden="true" /> : mode === "note" ? <StickyNote size={14} aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
        {mode === "note" ? t({ nl: "Notitie opslaan", en: "Save note", de: "Notiz speichern", fr: "Enregistrer la note" }) : email ? t({ nl: "Antwoord voorbereiden", en: "Prepare reply", de: "Antwort vorbereiten", fr: "Préparer la réponse" }) : t({ nl: "Verzenden", en: "Send", de: "Senden", fr: "Envoyer" })}</button>
    </div>
    {!!fault && (fault instanceof ApiError && fault.code === "REVIEW_REQUIRED"
      ? <p className="inbox-composer-error" role="alert"><AlertTriangle size={14} aria-hidden="true" />{t({ nl: "Aan dit gesprek is nog geen geverifieerde klant met e-mailadres gekoppeld, dus een e-mailantwoord kan nog niet worden verstuurd. Gebruik de websitechat of laat de klant eerst koppelen.", en: "No verified customer email is linked to this conversation yet, so an email reply cannot be sent. Use website chat or link the customer first.", de: "Diesem Gespräch ist noch kein verifizierter Kunde mit E-Mail-Adresse zugeordnet, daher kann keine E-Mail-Antwort gesendet werden. Nutzen Sie den Website-Chat oder ordnen Sie den Kunden zuerst zu.", fr: "Aucun client vérifié avec adresse e-mail n’est encore lié à cette conversation ; une réponse par e-mail ne peut donc pas être envoyée. Utilisez le chat du site ou liez d’abord le client." })}</p>
      : <ApiState error={fault} />)}
  </form>;
}

/* ----- details (CRM context) ----- */
function DetailsPane({ thread, caseRow: indexed, directory, summary, name, locale, onClose }: { thread?: Thread; caseRow?: CaseRow; directory: Directory; summary?: Summary; name: string; locale: Locale; onClose: () => void }) {
  const t = translator(locale);
  const { account } = useSession();
  const caseId = thread?.case_id ?? undefined;
  const fetched = useApi<CaseRow>(caseId && !indexed && account.capabilities.includes("cases.view") ? "/cases/" + encodeURIComponent(caseId) : null);
  const caseRow = indexed ?? fetched.result?.data;
  const indexedListing = caseRow?.listing_id ? directory.listings.get(caseRow.listing_id) : undefined;
  const listingState = useApi<ListingRow>(caseRow?.listing_id && !indexedListing ? "/listings/" + encodeURIComponent(caseRow.listing_id) : null);
  const listing = indexedListing ?? listingState.result?.data;
  const publicRow = listing ? directory.photos.get(listing.id) : undefined;
  const cards = useYachtCards(caseRow ? [caseRow] : []);
  const progress = useDealProgress(caseRow?.id ?? "", caseRow?.stage ?? "");
  // The public hero photo when the listing is published; otherwise the yacht dossier's cover (same source as the sales dossier).
  const photo = heroUrl(publicRow) ?? (caseRow ? cards(caseRow)?.photo : undefined);
  const offers = useApi<Offer[]>(caseId ? "/cases/" + encodeURIComponent(caseId) + "/offers" : null);
  const latestOffer = offers.result?.data.at(-1);
  const me = String(account.id);
  const money = (minor?: number | null, currency = "EUR") => minor == null ? "—" : formatMoney(minor / 100, currency, intlLocale[locale]);
  const date = (value?: string | null) => value ? new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—";
  const broker = caseRow?.broker_id == null ? t({ nl: "Niet toegewezen", en: "Unassigned", de: "Nicht zugewiesen", fr: "Non assigné" }) : String(caseRow.broker_id) === me ? `${account.display_name} (${t(copy.you).toLowerCase()})` : caseRow.broker_name ?? t({ nl: "Makelaar", en: "Broker", de: "Makler", fr: "Courtier" }) + " #" + caseRow.broker_id;
  return <aside className="inbox-details-pane" aria-label={t(copy.details)}>
    <header className="inbox-details-head"><h2>{t(copy.details)}</h2><button type="button" className="inbox-icon-button" aria-label={t({ nl: "Details sluiten", en: "Close details", de: "Details schließen", fr: "Fermer les détails" })} onClick={onClose}><X size={16} /></button></header>
    <div className="inbox-details-scroll">
      {/* Yacht overview */}
      {caseId ? <section className="inbox-card inbox-yacht-card">
        <div className="inbox-yacht-photo">{photo ? <img src={photo} alt={listing?.title ?? ""} /> : <span className="inbox-yacht-photo-empty"><Ship size={28} aria-hidden="true" /></span>}
          {listing && <span className="inbox-yacht-status"><StatusBadge tone={statusTone(listing.status)}>{statusLabel(locale, listing.status)}</StatusBadge></span>}</div>
        <div className="inbox-card-body">
          <p className="inbox-eyebrow">{[publicRow?.make, publicRow?.model, publicRow?.build_year].filter(Boolean).join(" · ") || t({ nl: "Jacht", en: "Yacht", de: "Yacht", fr: "Yacht" })}</p>
          <h3>{listing?.title ?? (listingState.error ? t({ nl: "Jacht niet beschikbaar", en: "Yacht unavailable", de: "Yacht nicht verfügbar", fr: "Yacht indisponible" }) : <span className="inbox-shimmer inbox-shimmer-wide" />)}</h3>
          {listing && <p className="inbox-price">{money(listing.asking_price_minor, listing.currency)}{listing.location_public && <span> · {listing.location_public}</span>}</p>}
          <div className="inbox-card-actions">
            {caseRow?.yacht_id && <Link className="inbox-btn" href={`/${locale}/dashboard/yachts/${caseRow.yacht_id}`}><Ship size={14} aria-hidden="true" />{t({ nl: "Open jacht", en: "Open yacht", de: "Yacht öffnen", fr: "Ouvrir le yacht" })}</Link>}
            {publicRow?.slug && <Link className="inbox-btn" href={`/${locale}/jachten/${publicRow.slug}`} target="_blank"><ExternalLink size={14} aria-hidden="true" />{t({ nl: "Website", en: "Website", de: "Website", fr: "Site web" })}</Link>}
          </div>
        </div>
      </section> : <section className="inbox-card"><div className="inbox-card-body"><p className="inbox-muted">{t({ nl: "Dit gesprek is nog niet aan een dossier of jacht gekoppeld.", en: "This conversation is not linked to a case or yacht yet.", de: "Dieses Gespräch ist noch keinem Vorgang oder keiner Yacht zugeordnet.", fr: "Cette conversation n’est pas encore liée à un dossier ou à un yacht." })}</p></div></section>}

      {/* Customer */}
      <section className="inbox-card">
        <div className="inbox-card-body">
          <p className="inbox-eyebrow">{t({ nl: "Klant", en: "Customer", de: "Kunde", fr: "Client" })}</p>
          <div className="inbox-person"><Avatar name={name} size={40} /><div><strong>{name}</strong>{summary?.email && <span>{summary.email}</span>}<span>{t({ nl: "Koper · via", en: "Buyer · via", de: "Käufer · über", fr: "Acheteur · via" })} {thread ? term(locale, "channel", thread.channel).toLowerCase() : "—"}</span></div></div>
        </div>
      </section>

      {/* Case */}
      {caseId && <section className="inbox-card">
        <div className="inbox-card-body">
          <p className="inbox-eyebrow">{t({ nl: "Verkoopdossier", en: "Sales case", de: "Verkaufsvorgang", fr: "Dossier de vente" })}</p>
          <dl className="inbox-facts">
            <div><dt>{t({ nl: "Fase", en: "Stage", de: "Phase", fr: "Étape" })}</dt><dd>{caseRow ? <StatusBadge tone={statusTone(caseRow.stage)}>{progress.signed ? stageLabel(caseRow.stage, true, locale) : statusLabel(locale, caseRow.stage)}</StatusBadge> : "—"}</dd></div>
            <div><dt>{t({ nl: "Makelaar", en: "Broker", de: "Makler", fr: "Courtier" })}</dt><dd>{caseRow ? <span className="inbox-person-inline"><Avatar name={String(caseRow.broker_id) === me ? account.display_name : broker} size={22} />{broker}</span> : "—"}</dd></div>
            <div><dt>{t({ nl: "Laatste activiteit", en: "Last activity", de: "Letzte Aktivität", fr: "Dernière activité" })}</dt><dd>{date(caseRow?.last_activity_at)}</dd></div>
            <div><dt>{t({ nl: "Referentie", en: "Reference", de: "Referenz", fr: "Référence" })}</dt><dd className="inbox-ref">{(caseRow as { reference?: string | null } | undefined)?.reference ?? "#" + caseId.slice(-8).toLowerCase()}</dd></div>
          </dl>
          <div className="inbox-card-actions"><Link className="inbox-btn inbox-btn-primary" href={`/${locale}/dashboard/sales/dossiers/${caseId}`}>{t({ nl: "Open dossier", en: "Open case", de: "Vorgang öffnen", fr: "Ouvrir le dossier" })}</Link>
            {account.capabilities.includes("contracts.view") && <Link className="inbox-btn" href={`/${locale}/dashboard/admin/contracts?case_id=${encodeURIComponent(caseId)}`}><FileSignature size={14} aria-hidden="true" />{t({ nl: "Contracten", en: "Contracts", de: "Verträge", fr: "Contrats" })}</Link>}</div>
        </div>
      </section>}

      {/* Collapsible sections */}
      {caseId && <>
        <Collapsible title={t({ nl: "Bod", en: "Offer", de: "Angebot", fr: "Offre" })} badge={latestOffer ? <StatusBadge tone={statusTone(latestOffer.status)}>{statusLabel(locale, latestOffer.status)}</StatusBadge> : undefined} defaultOpen={!!latestOffer}>
          <ApiState error={offers.error} retry={offers.reload}>{offers.result && (latestOffer ? <div className="inbox-offer">
            <strong>{money(latestOffer.amount_minor, latestOffer.currency)}</strong>
            {listing?.asking_price_minor ? <span className="inbox-muted">{t({ nl: "Vraagprijs", en: "Asking", de: "Preis", fr: "Prix demandé" })} {money(listing.asking_price_minor, listing.currency)} · {Math.round(latestOffer.amount_minor / listing.asking_price_minor * 100)}%</span> : null}
            {latestOffer.terms?.conditions && <p>“{latestOffer.terms.conditions}”</p>}
            <span className="inbox-muted">{date(latestOffer.created_at)}{offers.result.data.length > 1 ? " · " + offers.result.data.length + " " + t({ nl: "biedingen", en: "offers", de: "Angebote", fr: "offres" }) : ""}</span>
          </div> : <p className="inbox-muted">{t({ nl: "Nog geen bod in dit dossier.", en: "No offer in this case yet.", de: "Noch kein Angebot in diesem Vorgang.", fr: "Aucune offre dans ce dossier pour l’instant." })}</p>)}</ApiState>
        </Collapsible>
        {account.capabilities.includes("appointments.view") && <Collapsible title={t({ nl: "Bezichtigingen", en: "Viewings", de: "Besichtigungen", fr: "Visites" })} icon={<CalendarClock size={14} aria-hidden="true" />} defaultOpen>
          <div className="inbox-viewings"><UpcomingSchedule caseId={caseId} locale={locale} viewingsOnly /></div>
        </Collapsible>}
        <Collapsible title={t({ nl: "Taken", en: "Tasks", de: "Aufgaben", fr: "Tâches" })} icon={<CheckCheck size={14} aria-hidden="true" />}>
          <p className="inbox-muted">{t({ nl: "Taken voor dit dossier staan in Planning.", en: "Tasks for this case are in Planning.", de: "Aufgaben zu diesem Vorgang finden Sie in der Planung.", fr: "Les tâches de ce dossier se trouvent dans Planning." })}</p>
          <Link className="inbox-link" href={`/${locale}/dashboard/planning/tasks`}>{t({ nl: "Open taken", en: "Open tasks", de: "Aufgaben öffnen", fr: "Ouvrir les tâches" })} →</Link>
        </Collapsible>
      </>}
    </div>
  </aside>;
}

function Collapsible({ title, icon, badge, defaultOpen = false, children }: { title: string; icon?: ReactNode; badge?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  return <details className="inbox-collapsible" open={defaultOpen || undefined}>
    <summary>{icon}<span>{title}</span>{badge}<ChevronDown size={15} className="inbox-collapsible-chevron" aria-hidden="true" /></summary>
    <div className="inbox-collapsible-body">{children}</div>
  </details>;
}
