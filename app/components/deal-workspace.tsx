"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Banknote, Briefcase, CalendarClock, CheckCircle2, ChevronRight, ClipboardList, Inbox, KanbanSquare, LayoutList, Mail, MessageSquare, Plus, Search, Sparkles, Target, TrendingUp, Users } from "lucide-react";
import { useSectionRouter as useRouter } from "./parent-section";
import { api, ApiError, errorMessage } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { DealProgress, brokerNext, stageLabel, useDealProgress } from "./deal-progress";
import { useSession } from "./session-workspace";
import { Avatar, EmptyState, KpiTile, Skeleton, StatusBadge, YachtThumb, statusTone } from "./ui";
import { caseStages, money, nextAction, relativeTime, stageTint, useYachtCards, usePeople, yachtTitle, type YachtCard } from "./sales-context";
import { mediaPath } from "../cms";
import { CaseAgenda } from "./viewing-flow";
import { CaseFinanceCard } from "./case-finance";
import { CaseContracts } from "./case-contracts";
import { term } from "../i18n-terms";
import { translate, type Locale } from "../i18n";
import "../deals.css";
import "../sales.css";

export type Deal = { completion?: import("./deal-progress").CaseCompletion; id: string; reference?: string | null; listing_id: string; listing_slug?: string | null; buyer_name?: string | null; seller_name?: string | null; broker_name?: string | null; yacht_id?: string | null; location_id?: string | null; stage: string; status: string; priority: string; source?: string | null; version: number; buyer_id: string | number | null; seller_id: string | number | null; broker_id: string | number | null; participants?: { user_id: string | number; role: string }[]; last_activity_at: string | null; created_at?: string | null };
export type Offer = { id: string; status: string; amount_minor: number; currency: string; version: number; terms: Record<string, unknown>; expires_at: string | null; created_at?: string | null; proposer_role?: string | null; case_id?: string };
type Revision = { revision: number; action: string; amount_minor: number; currency: string; occurred_at: string; terms: Record<string, unknown> };
type Note = { id: string; body: string; author_id?: string | number | null; created_at?: string | null; due_at?: string | null };
type Activity = { id?: string; action?: string; type?: string; event?: string; summary?: string | null; actor_id?: string | number | null; occurred_at?: string | null; created_at?: string | null; status?: string | null; starts_at_utc?: string | null; amount_minor?: number | null; currency?: string | null; channel?: string | null; locale?: string | null; revision_no?: number | null };
type Task = { id: string; type: string; assignee_id: number | null; due_at_utc: string | null; priority: string; status: string; note: string | null };

/** Stages in which a dossier can carry an offer; other stages skip the extra request. */
export const offerStages = ["offer_pending", "negotiating", "agreed", "contract_pending", "completed"];
const openOffer = (offer: Offer) => ["proposed", "submitted", "countered"].includes(offer.status) && (!offer.expires_at || Date.parse(offer.expires_at) > Date.now());
const useT = (locale: Locale) => (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
const shortId = (id: string, reference?: string | null) => reference || "#" + id.slice(-8);

/** Interface language from the URL, for validation messages raised outside a component. */
function pageText(copy: { nl: string; en: string; de: string; fr: string }) {
  const segment = typeof window === "undefined" ? "nl" : window.location.pathname.split("/")[1];
  return segment === "en" || segment === "de" || segment === "fr" ? copy[segment] : copy.nl;
}

export function cents(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error(pageText({ nl: "Voer een bedrag in met maximaal twee decimalen.", en: "Enter an amount with at most two decimal places.", de: "Geben Sie einen Betrag mit höchstens zwei Dezimalstellen ein.", fr: "Saisissez un montant avec au plus deux décimales." }));
  const [whole, fraction = ""] = text.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result < 100 || result > 99999999999) throw new Error(pageText({ nl: "Voer een bedrag in tussen € 1 en € 999.999.999,99.", en: "Enter an amount between €1 and €999,999,999.99.", de: "Geben Sie einen Betrag zwischen 1 € und 999.999.999,99 € ein.", fr: "Saisissez un montant entre 1 € et 999 999 999,99 €." }));
  return result;
}

/** Latest offer per case (one request per case, only with offers.view). */
export function useLatestOffers(caseIds: string[], enabled: boolean) {
  const key = enabled ? Array.from(new Set(caseIds)).sort().join(",") : "";
  const [offers, setOffers] = useState<Record<string, Offer | null>>({});
  useEffect(() => {
    if (!key) return;
    let live = true;
    void (async () => {
      // One request at a time keeps long pipelines under the API rate limit.
      const entries: [string, Offer | null][] = [];
      for (const id of key.split(",")) {
        if (!live) return;
        try { const { data } = await api<Offer[]>("/cases/" + encodeURIComponent(id) + "/offers"); entries.push([id, data.slice().sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))[0] ?? null]); }
        catch { entries.push([id, null]); }
        if (live) setOffers(Object.fromEntries(entries));
      }
    })();
    return () => { live = false; };
  }, [key]);
  return offers;
}

/** Sales dossiers: recognisable list and pipeline (Kanban) with drag-to-advance. */
export function DealWorkspace({ locale = "en" }: { locale?: Locale }) {
  const router = useRouter();
  const t = useT(locale);
  const { account } = useSession();
  const search_ = useSearchParams();
  const yachtFilter = search_.get("yacht_id") ?? "";
  // One column holds contracts awaiting signatures and signed contracts awaiting payment; each card shows its own next step.
  const columnLabel = (value: string) => value === "contract_pending" ? t("Contract (tekenen of getekend)", "Contract (to sign or signed)", "Vertrag (zu unterzeichnen oder unterzeichnet)", "Contrat (à signer ou signé)") : term(locale, "caseStage", value);
  const can = (key: string) => account.capabilities.includes(key);
  const [stage, setStage] = useState(caseStages.includes(search_.get("stage") as typeof caseStages[number]) ? search_.get("stage")! : "");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"board" | "list">("board");
  const [cursor, setCursor] = useState<string | null>(null);
  const [dragged, setDragged] = useState<Deal>();
  const [moving, setMoving] = useState("");
  const [moveError, setMoveError] = useState<unknown>();
  const params = new URLSearchParams({ limit: "50" });
  const { scope_type, scope_id } = account.active_context;
  if (scope_type === "location" && scope_id) params.set("location_id", scope_id);
  if (scope_type === "organization" && scope_id) params.set("organization_id", scope_id);
  if (stage) params.set("stage", stage);
  if (cursor) params.set("cursor", cursor);
  const state = useApi<Deal[]>(can("cases.view") ? "/cases?" + params : null);
  const summary = useApi<{ open_cases: number; open_offers: number; proposed_offers_needing_review: number; stages?: Record<string, number> }>(can("cases.view") ? "/dashboard/cases" + (scope_id && ["location", "organization"].includes(scope_type) ? `?${scope_type}_id=${scope_id}` : "") : null);
  const deals = state.result?.data ?? [];
  const card = useYachtCards(deals);
  const person = usePeople(deals.flatMap(deal => [deal.broker_id, deal.buyer_id, deal.seller_id]));
  const offers = useLatestOffers(deals.filter(deal => offerStages.includes(deal.stage)).map(deal => deal.id), can("offers.view"));
  if (!can("cases.view")) return <EmptyState icon={<Briefcase size={22} />} title={t("Geen toegang tot verkoopdossiers", "No access to sales dossiers", "Kein Zugriff auf Verkaufsdossiers", "Pas d’accès aux dossiers de vente")}>{t("Vraag je beheerder om toegang in deze context.", "Ask your administrator for access in this context.", "Bitten Sie Ihren Administrator um Zugriff in diesem Kontext.", "Demandez l’accès à votre administrateur dans ce contexte.")}</EmptyState>;

  const query = search.trim().toLowerCase();
  const rows = deals.filter(deal => (!yachtFilter || deal.yacht_id === yachtFilter) && (!priority || deal.priority === priority) && (!query || [yachtTitle(card(deal)), card(deal)?.listing?.title, deal.id, deal.reference, deal.buyer_name, card(deal)?.yacht?.reference].join(" ").toLowerCase().includes(query)));
  const open = (deal: Deal) => router.push(`/${locale}/dashboard/sales/dossiers/${deal.id}`);
  const dealValue = (deal: Deal) => offers[deal.id]?.amount_minor ?? card(deal)?.listing?.asking_price_minor ?? 0;
  const pipeline = rows.filter(deal => !["completed", "closed_lost"].includes(deal.stage)).reduce((sum, deal) => sum + (card(deal)?.listing?.asking_price_minor ?? 0), 0);

  async function moveTo(target: string) {
    const deal = dragged; setDragged(undefined);
    if (!deal || deal.stage === target || !can("cases.advance")) return;
    setMoving(deal.id); setMoveError(undefined);
    try { await api("/cases/" + encodeURIComponent(deal.id) + "/transition", { method: "POST", body: { stage: target }, version: deal.version, idempotencyKey: crypto.randomUUID() }); state.reload(); summary.reload(); }
    catch (error) { setMoveError(error); }
    finally { setMoving(""); }
  }

  return <div className="sales-board">
    <div className="sales-kpis">
      <KpiTile icon={<Briefcase size={17} />} tone="sky" label={t("Open dossiers", "Open dossiers", "Offene Dossiers", "Dossiers ouverts")} value={summary.result?.data.open_cases ?? "—"} hint={t("Lopende verkooptrajecten", "Active sales journeys", "Laufende Verkäufe", "Ventes en cours")} />
      <KpiTile icon={<Banknote size={17} />} tone="rose" label={t("Biedingen te beoordelen", "Offers to review", "Zu prüfende Angebote", "Offres à examiner")} value={summary.result?.data.proposed_offers_needing_review ?? "—"} hint={t("Wachten op jouw besluit", "Waiting for your decision", "Warten auf Ihre Entscheidung", "En attente de votre décision")} href={`/${locale}/dashboard/sales/bids`} />
      <KpiTile icon={<TrendingUp size={17} />} tone="emerald" label={t("Open biedingen", "Open offers", "Offene Angebote", "Offres ouvertes")} value={summary.result?.data.open_offers ?? "—"} hint={t("Voorstel, ingediend of tegenbod", "Proposed, submitted or countered", "Vorgeschlagen, eingereicht oder Gegenangebot", "Proposées, soumises ou contre-offres")} />
      <KpiTile icon={<Target size={17} />} tone="violet" label={t("Waarde in pijplijn", "Pipeline value", "Pipeline-Wert", "Valeur du pipeline")} value={state.result ? money(pipeline, "EUR", locale) : "—"} hint={t("Vraagprijzen van open dossiers", "Asking prices of open dossiers", "Preisvorstellungen offener Dossiers", "Prix demandés des dossiers ouverts")} />
    </div>

    <section className="sales-surface">
      <div className="sales-toolbar">
        <label className="sales-search"><Search size={16} aria-hidden="true" /><span className="sr-only">{t("Zoeken", "Search", "Suchen", "Rechercher")}</span>
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Zoek op jacht, referentie of dossier…", "Search yacht, reference or dossier…", "Yacht, Referenz oder Dossier suchen…", "Rechercher un yacht, une référence ou un dossier…")} /></label>
        <Select aria-label={t("Fase", "Stage", "Phase", "Étape")} value={stage} onChange={event => { setStage(event.target.value); setCursor(null); }}>
          <option value="">{t("Alle fasen", "All stages", "Alle Phasen", "Toutes les étapes")}</option>{caseStages.map(value => <option key={value} value={value}>{columnLabel(value)}</option>)}
        </Select>
        <Select aria-label={t("Prioriteit", "Priority", "Priorität", "Priorité")} value={priority} onChange={event => setPriority(event.target.value)}>
          <option value="">{t("Alle prioriteiten", "All priorities", "Alle Prioritäten", "Toutes les priorités")}</option>{["low", "normal", "high"].map(value => <option key={value} value={value}>{term(locale, "priority", value)}</option>)}
        </Select>
        <div className="sales-segment" role="group" aria-label={t("Weergave", "View", "Ansicht", "Affichage")}>
          <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")}><KanbanSquare size={15} aria-hidden="true" />{t("Pijplijn", "Pipeline", "Pipeline", "Pipeline")}</button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><LayoutList size={15} aria-hidden="true" />{t("Lijst", "List", "Liste", "Liste")}</button>
        </div>
      </div>
      {moveError != null && <p className="sales-alert" role="alert">{errorMessage(moveError)} <button type="button" onClick={() => { setMoveError(undefined); state.reload(); }}>{t("Vernieuwen", "Reload", "Neu laden", "Recharger")}</button></p>}
      <ApiState error={state.error} retry={state.reload}>
        {!state.result ? <Skeleton rows={5} height={18} /> : !rows.length ? <EmptyState icon={<Inbox size={22} />} title={t("Geen dossiers gevonden", "No dossiers found", "Keine Dossiers gefunden", "Aucun dossier trouvé")} action={<Link className="ns-button" href={`/${locale}/dashboard/messages`}>{t("Naar de inbox", "Open the inbox", "Zum Posteingang", "Ouvrir la boîte de réception")}</Link>}>{t("Nieuwe aanvragen via de website verschijnen hier automatisch als dossier.", "New website enquiries appear here automatically as dossiers.", "Neue Website-Anfragen erscheinen hier automatisch als Dossier.", "Les nouvelles demandes du site apparaissent ici automatiquement.")}</EmptyState>
          : view === "board" ? <div className="sales-pipeline">
            {caseStages.filter(column => !stage || column === stage).map(column => {
              const value = column;
              const items = rows.filter(deal => deal.stage === column);
              const total = items.reduce((sum, deal) => sum + dealValue(deal), 0);
              const empty = !items.length && value !== "new" && !stage;
              return <section key={value} className={`sales-column sales-tint-${stageTint[value] ?? "neutral"}`} data-empty={empty || undefined}
                onDragOver={event => { if (dragged && can("cases.advance")) event.preventDefault(); }} onDrop={event => { event.preventDefault(); void moveTo(value); }}>
                <header title={columnLabel(value)}><span className="sales-column-dot" aria-hidden="true" /><h3>{columnLabel(value)}</h3><span className="sales-count">{items.length}</span></header>
                {!empty && <p className="sales-column-total">{money(total, "EUR", locale)}</p>}
                <div className="sales-column-cards">
                  {items.map(deal => <DealCard key={deal.id} deal={deal} card={card(deal)} offer={offers[deal.id]} broker={person(deal.broker_id)} locale={locale} busy={moving === deal.id}
                    draggable={can("cases.advance")} onDragStart={() => setDragged(deal)} onDragEnd={() => setDragged(undefined)} onOpen={() => open(deal)} />)}
                </div>
                {value === "new" ? <Link className="sales-ghost" href={`/${locale}/dashboard/messages`}><Plus size={15} aria-hidden="true" />{t("Aanvraag uit inbox", "Enquiry from inbox", "Anfrage aus Posteingang", "Demande depuis la boîte")}</Link>
                  : can("cases.advance") && !empty && <div className="sales-ghost" aria-hidden="true"><Plus size={15} />{t("Sleep een dossier hierheen", "Drag a dossier here", "Dossier hierher ziehen", "Glissez un dossier ici")}</div>}
              </section>;
            })}
          </div>
          : <div className="sales-table" role="table" aria-label={t("Verkoopdossiers", "Sales dossiers", "Verkaufsdossiers", "Dossiers de vente")}>
            <div className="sales-row sales-row-head" role="row">
              {[t("Jacht", "Yacht", "Yacht", "Yacht"), t("Fase", "Stage", "Phase", "Étape"), t("Vraagprijs · bod", "Asking · offer", "Preis · Angebot", "Prix · offre"), t("Makelaar", "Broker", "Makler", "Courtier"), t("Volgende stap", "Next action", "Nächster Schritt", "Prochaine étape"), t("Activiteit", "Activity", "Aktivität", "Activité")].map(label => <span role="columnheader" key={label}>{label}</span>)}
            </div>
            {rows.map(deal => { const info = card(deal), offer = offers[deal.id]; return <button type="button" role="row" className="sales-row" key={deal.id} onClick={() => open(deal)}>
              <span role="cell" className="sales-yacht"><YachtThumb src={info?.photo} size={40} /><span><strong>{yachtTitle(info, t("Jacht", "Yacht", "Yacht", "Yacht"))}</strong><small className="sales-id">{shortId(deal.id, deal.reference)}{info?.yacht?.reference ? " · " + info.yacht.reference : ""}</small><small className="sales-row-buyer">{t("Koper", "Buyer", "Käufer", "Acheteur")}: {deal.buyer_name ?? person(deal.buyer_id) ?? (deal.source === "site" ? t("Websitebezoeker", "Website visitor", "Website-Besucher", "Visiteur du site") : "—")}</small></span></span>
              <span role="cell"><DealProgress caseId={deal.id} stage={deal.stage}>{progress => <StatusBadge tone={statusTone(deal.stage)}>{stageLabel(deal.stage, progress.signed, locale)}</StatusBadge>}</DealProgress></span>
              <span role="cell" className="sales-money"><strong>{money(info?.listing?.asking_price_minor, info?.listing?.currency ?? "EUR", locale)}</strong>{offer && <small>{t("Bod", "Offer", "Angebot", "Offre")} {money(offer.amount_minor, offer.currency, locale)} · {term(locale, "status", offer.status).toLowerCase()}</small>}</span>
              <span role="cell" className="sales-person"><Avatar name={person(deal.broker_id) ?? t("Makelaar", "Broker", "Makler", "Courtier")} size={26} /><span>{person(deal.broker_id) ?? deal.broker_name ?? (deal.broker_id ? t("Makelaar", "Broker", "Makler", "Courtier") + " " + deal.broker_id : t("Niet toegewezen", "Unassigned", "Nicht zugewiesen", "Non attribué"))}</span></span>
              <span role="cell" className="sales-next"><DealProgress caseId={deal.id} stage={deal.stage}>{progress => brokerNext(deal.stage, progress, locale)}</DealProgress></span>
              <span role="cell" className="sales-when">{relativeTime(deal.last_activity_at, locale)}</span>
            </button>; })}
          </div>}
        {state.result && (state.result.meta?.prev_cursor || state.result.meta?.next_cursor) && <div className="sales-pager"><button type="button" disabled={!state.result.meta?.prev_cursor} onClick={() => setCursor(state.result?.meta?.prev_cursor ?? null)}>{t("Vorige", "Previous", "Zurück", "Précédent")}</button><button type="button" disabled={!state.result.meta?.next_cursor} onClick={() => setCursor(state.result?.meta?.next_cursor ?? null)}>{t("Volgende", "Next", "Weiter", "Suivant")}</button></div>}
      </ApiState>
    </section>
  </div>;
}

function DealCard({ deal, card, offer, broker, locale, busy, draggable, onDragStart, onDragEnd, onOpen }: { deal: Deal; card?: YachtCard; offer?: Offer | null; broker?: string; locale: Locale; busy: boolean; draggable: boolean; onDragStart: () => void; onDragEnd: () => void; onOpen: () => void }) {
  const t = useT(locale);
  const steps = caseStages.length - 2, index = Math.max(0, caseStages.indexOf(deal.stage as typeof caseStages[number]));
  const progress = deal.stage === "closed_lost" ? 0 : Math.min(100, Math.round((index / steps) * 100));
  return <button type="button" className="sales-card" draggable={draggable} aria-busy={busy || undefined} onDragStart={event => { event.dataTransfer.setData("text/plain", deal.id); event.dataTransfer.effectAllowed = "move"; onDragStart(); }} onDragEnd={onDragEnd} onClick={onOpen}>
    <span className="sales-card-top"><YachtThumb src={card?.photo} size={44} /><span className="sales-card-title"><strong>{yachtTitle(card, t("Jacht", "Yacht", "Yacht", "Yacht"))}</strong><small className="sales-id">{shortId(deal.id)}</small>{deal.buyer_name && <small className="sales-row-buyer">{t("Koper", "Buyer", "Käufer", "Acheteur")}: {deal.buyer_name}</small>}</span></span>
    <span className="sales-card-money"><span>{offer ? t("Bod", "Offer", "Angebot", "Offre") : t("Vraagprijs", "Asking", "Preis", "Prix")}</span><strong>{offer ? money(offer.amount_minor, offer.currency, locale) : money(card?.listing?.asking_price_minor, card?.listing?.currency ?? "EUR", locale)}</strong></span>
    <span className="sales-card-tags">{offer && <StatusBadge tone={statusTone(offer.status)}>{term(locale, "status", offer.status)}</StatusBadge>}{deal.priority !== "normal" && <StatusBadge tone={deal.priority === "high" ? "danger" : "neutral"} dot={false}>{term(locale, "priority", deal.priority)}</StatusBadge>}</span>
    <span className="sales-card-next"><Sparkles size={13} aria-hidden="true" /><DealProgress caseId={deal.id} stage={deal.stage}>{progress => brokerNext(deal.stage, progress, locale)}</DealProgress></span>
    <span className="sales-progress" aria-hidden="true"><span style={{ width: progress + "%" }} /></span>
    <span className="sales-card-foot"><Avatar name={broker ?? "?"} size={22} /><span>{broker ?? (deal.broker_id ? t("Makelaar", "Broker", "Makler", "Courtier") : t("Niet toegewezen", "Unassigned", "Nicht zugewiesen", "Non attribué"))}</span><time dateTime={deal.last_activity_at ?? undefined}>{relativeTime(deal.last_activity_at, locale)}</time></span>
  </button>;
}

export function DealSummary({ locale }: { locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const params = new URLSearchParams();
  if (["location", "organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) params.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const state = useApi<{ open_cases: number; open_offers: number; proposed_offers_needing_review: number }>("/dashboard/cases?" + params);
  return <section className="workspace-panel"><h2>{t("Mijn verkoopdossiers", "My sales dossiers", "Meine Verkaufsdossiers", "Mes dossiers de vente")}</h2><ApiState error={state.error} retry={state.reload}>{state.result && <div className="sales-kpis">
    <KpiTile icon={<Briefcase size={17} />} tone="sky" label={t("Open dossiers", "Open dossiers", "Offene Dossiers", "Dossiers ouverts")} value={state.result.data.open_cases} />
    <KpiTile icon={<Banknote size={17} />} tone="emerald" label={t("Open biedingen", "Open offers", "Offene Angebote", "Offres ouvertes")} value={state.result.data.open_offers} />
    <KpiTile icon={<ClipboardList size={17} />} tone="rose" label={t("Biedingen te beoordelen", "Offers to review", "Zu prüfende Angebote", "Offres à examiner")} value={state.result.data.proposed_offers_needing_review} />
  </div>}</ApiState></section>;
}

/** Roles that may answer an offer, mirroring the backend rules. */
export function offerActions(deal: Deal, offer: Offer, accountId: string | number, platformAdmin: boolean, capabilities: string[]) {
  const buyer = String(deal.buyer_id) === String(accountId);
  const seller = !buyer && (platformAdmin || [deal.seller_id, deal.broker_id].some(id => id !== null && String(id) === String(accountId)) || capabilities.includes("offers.accept") || capabilities.includes("cases.advance"));
  if (!openOffer(offer)) return [];
  if (offer.status === "proposed") return seller ? ["confirm", "reject"] : [];
  if (buyer) return offer.status === "countered" ? ["accept", "reject", "counter", "withdraw"] : ["withdraw"];
  return seller && offer.status !== "countered" ? ["accept", "reject", "counter"] : [];
}

/** Compact case + offers panel (used inside the inbox and as fallback). */
export function CaseOffers({ caseId, locale, pageMode = false }: { caseId: string; locale: Locale; pageMode?: boolean }) {
  if (pageMode) return <CaseDetail caseId={caseId} locale={locale} />;
  return <CaseOffersPanel caseId={caseId} locale={locale} />;
}

function CaseOffersPanel({ caseId, locale }: { caseId: string; locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const record = useApi<Deal>("/cases/" + encodeURIComponent(caseId));
  const deal = record.result?.data;
  const card = useYachtCards(deal ? [deal] : []);
  return <section className="sales-mini" aria-label={t("Dossier en biedingen", "Case and offers", "Vorgang und Angebote", "Dossier et offres")}>
    <ApiState error={record.error} retry={record.reload}>{deal ? <>
      <div className="sales-mini-head"><YachtThumb src={card(deal)?.photo} size={44} /><div><strong>{yachtTitle(card(deal), t("Jacht", "Yacht", "Yacht", "Yacht"))}</strong><small className="sales-id">{shortId(deal.id)}</small></div><StatusBadge tone={statusTone(deal.stage)}>{term(locale, "caseStage", deal.stage)}</StatusBadge></div>
      <p className="sales-mini-next"><Sparkles size={13} aria-hidden="true" /><DealProgress caseId={deal.id} stage={deal.stage}>{progress => brokerNext(deal.stage, progress, locale)}</DealProgress></p>
      {account.capabilities.includes("offers.view") && <OffersList deal={deal} locale={locale} reload={record.reload} compact />}
      <Link className="sales-link" href={`/${locale}/dashboard/sales/dossiers/${deal.id}`}>{t("Volledig dossier openen", "Open full dossier", "Vollständiges Dossier öffnen", "Ouvrir le dossier complet")}<ArrowUpRight size={14} aria-hidden="true" /></Link>
    </> : <Skeleton rows={3} />}</ApiState>
  </section>;
}

const mainStages = caseStages.filter(stage => stage !== "closed_lost");

type PublicListing = { slug: string; title?: string | null; asking_price_minor?: number | null; currency?: string | null; location?: string | null; images?: { url?: string | null }[];
  yacht?: { make?: string | null; model?: string | null; name?: string | null; build_year?: number | null } | null; sales_contact?: { broker?: { name?: string | null } | null; office?: { name?: string | null } | null } | null };

/** The customer's next step per stage (the broker-facing wording comes from nextAction). */
function customerNext(stage: string, locale: Locale) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  switch (stage) {
    case "new": case "qualified": case "viewing_requested": return t("Uw makelaar neemt contact met u op", "Your broker will contact you", "Ihr Makler meldet sich bei Ihnen", "Votre courtier vous contactera");
    case "viewed": return t("Doe een bod als de boot u bevalt", "Make an offer if you like the boat", "Machen Sie ein Angebot, wenn Ihnen das Boot gefällt", "Faites une offre si le bateau vous plaît");
    case "offer_pending": return t("Uw bod wordt beoordeeld", "Your offer is being reviewed", "Ihr Angebot wird geprüft", "Votre offre est en cours d’examen");
    case "negotiating": return t("Reageer op het tegenbod", "Respond to the counteroffer", "Auf das Gegenangebot reagieren", "Répondez à la contre-offre");
    case "agreed": return t("Uw makelaar stelt het koopcontract op", "Your broker is preparing the purchase contract", "Ihr Makler erstellt den Kaufvertrag", "Votre courtier prépare le contrat d’achat");
    case "contract_pending": return t("Onderteken het koopcontract", "Sign the purchase contract", "Kaufvertrag unterschreiben", "Signez le contrat d’achat");
    case "completed": return t("Overdracht afgerond", "Handover completed", "Übergabe abgeschlossen", "Remise terminée");
    default: return "—";
  }
}

/** Full-page sales dossier. */
export function CaseDetail({ caseId, locale }: { caseId: string; locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const can = (key: string) => account.capabilities.includes(key);
  const record = useApi<Deal>("/cases/" + encodeURIComponent(caseId));
  const deal = record.result?.data;
  const card = useYachtCards(deal ? [deal] : []);
  const loaded = deal ? card(deal) : undefined;
  const participants = deal?.participants ?? [];
  const person = usePeople(deal ? [deal.broker_id, deal.buyer_id, deal.seller_id, ...participants.map(p => p.user_id)] : []);
  // A buyer or seller (not staff) sees their own dossier: the yacht comes from its public page, staff tools stay hidden.
  const customer = Boolean(deal) && !can("cases.advance") && [deal?.buyer_id, deal?.seller_id].some(id => id !== null && id !== undefined && String(id) === String(account.id));
  const publicListing = useApi<PublicListing>(customer && deal?.listing_slug ? "/public/listings/" + encodeURIComponent(deal.listing_slug) : null);
  const pub = publicListing.result?.data;
  const offers = useApi<Offer[]>(can("offers.view") ? "/cases/" + encodeURIComponent(caseId) + "/offers" : null);
  const latest = offers.result?.data.slice().sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))[0];
  // The server keeps a case at contract_pending until the sale is completed; once the purchase contract is
  // provider-verified as signed, the dossier says so and points to payment instead of asking to sign again.
  const progress = useDealProgress(caseId, record.result?.data.stage ?? "", record.result?.data.completion);
  // Staff who draft contracts get the parties' names from the contract context, also when the people directory cannot resolve a customer.
  const context = useApi<{ parties: { party_role: string; display_name: string }[] }>(can("contracts.draft") ? "/cases/" + encodeURIComponent(caseId) + "/contracts/context" : null);
  const base = `/${locale}/dashboard`;
  // Another customer's dossier (or one that does not exist): the server answers 404/403 without revealing which.
  if (record.error instanceof ApiError && [403, 404].includes(record.error.status)) return <EmptyState icon={<Briefcase size={22} />} title={t("Dossier niet beschikbaar", "Dossier not available", "Dossier nicht verfügbar", "Dossier indisponible")} action={<Link className="ns-button" href={`/${locale}/dashboard/sales`}>{t("Naar mijn dossiers", "Go to my dossiers", "Zu meinen Dossiers", "Mes dossiers")}</Link>}>{t("Dit dossier bestaat niet of u heeft er geen toegang toe.", "This dossier does not exist or you do not have access to it.", "Dieses Dossier existiert nicht oder Sie haben keinen Zugriff darauf.", "Ce dossier n’existe pas ou vous n’y avez pas accès.")}</EmptyState>;
  if (record.error) return <ApiState error={record.error} retry={record.reload} />;
  if (!deal) return <div className="sales-detail"><Skeleton rows={6} height={20} /></div>;
  const info: YachtCard | undefined = loaded?.yacht || loaded?.listing || !pub ? loaded : {
    yacht: pub.yacht ? { id: deal.yacht_id ?? "", make: pub.yacht.make, model: pub.yacht.model, name: pub.yacht.name && pub.yacht.name !== [pub.yacht.make, pub.yacht.model].filter(Boolean).join(" ") ? pub.yacht.name : null, build_year: pub.yacht.build_year } : null,
    listing: { id: deal.listing_id, title: pub.title, asking_price_minor: pub.asking_price_minor, currency: pub.currency, slug: pub.slug, location_public: pub.location },
    photo: mediaPath(pub.images?.[0]?.url) ?? undefined };
  const brokerName = customer ? pub?.sales_contact?.broker?.name ?? undefined : undefined;
  const index = mainStages.indexOf(deal.stage as typeof mainStages[number]);
  const { signed, paid } = progress;
  const caseStageLabel = (stage: string) => stageLabel(stage, signed, locale);
  const next = signed
    ? customer
      ? !paid ? t("Betaal de factuur", "Pay the invoice", "Rechnung bezahlen", "Payez la facture")
        : progress.workflowOpen > 0 ? t("Er staan nog stappen open in uw dossier; uw makelaar laat u weten wat nodig is", "Some steps in your dossier are still open; your broker will tell you what is needed", "In Ihrem Dossier sind noch Schritte offen; Ihr Makler teilt Ihnen mit, was nötig ist", "Certaines étapes de votre dossier sont encore ouvertes ; votre courtier vous indiquera ce qu’il faut")
        : t("Uw makelaar rondt de verkoop af", "Your broker is completing the sale", "Ihr Makler schließt den Verkauf ab", "Votre courtier finalise la vente")
      : brokerNext(deal.stage, progress, locale)
    : customer ? customerNext(deal.stage, locale) : nextAction(deal.stage, locale);
  const people: { role: string; id: string | number | null | undefined; label: string }[] = [
    { role: "buyer", id: deal.buyer_id, label: t("Koper", "Buyer", "Käufer", "Acheteur") },
    { role: "seller", id: deal.seller_id, label: t("Verkoper", "Seller", "Verkäufer", "Vendeur") },
    { role: "broker", id: deal.broker_id, label: t("Makelaar", "Broker", "Makler", "Courtier") },
  ];
  const partyName = (role: string) => context.result?.data.parties?.find(party => party.party_role === role)?.display_name || undefined;
  const fallbackName = (role: string, id: string | number | null | undefined) => role === "buyer" && deal.buyer_name ? deal.buyer_name : role === "seller" && deal.seller_name ? deal.seller_name : role === "broker" && deal.broker_name ? deal.broker_name : id && partyName(role) ? partyName(role) : id ? `${term(locale, "role", role)} ${id}` : role === "buyer" && deal.source === "site" ? t("Websitebezoeker", "Website visitor", "Website-Besucher", "Visiteur du site") : t("Nog niet gekoppeld", "Not linked yet", "Noch nicht verknüpft", "Pas encore lié");
  return <div className="sales-detail">
    <header className="sales-hero ui-card">
      <div className="sales-hero-photo">{info?.photo ? <img src={info.photo} alt="" /> : <YachtThumb size={120} />}</div>
      <div className="sales-hero-body">
        <p className="sales-eyebrow">{customer ? String(deal.buyer_id) === String(account.id) ? t("Uw aankoop", "Your purchase", "Ihr Kauf", "Votre achat") : t("Uw verkoop", "Your sale", "Ihr Verkauf", "Votre vente") : t("Verkoopdossier", "Sales dossier", "Verkaufsdossier", "Dossier de vente")} <span className="sales-id">{shortId(deal.id, deal.reference)}</span>{info?.yacht?.reference && <span className="sales-id"> · {info.yacht.reference}</span>}</p>
        <h2>{yachtTitle(info, t("Jacht", "Yacht", "Yacht", "Yacht"))}</h2>
        <div className="sales-hero-badges"><StatusBadge tone={statusTone(deal.stage)}>{caseStageLabel(deal.stage)}</StatusBadge>{!customer && <StatusBadge tone={deal.priority === "high" ? "danger" : "neutral"} dot={false}>{t("Prioriteit", "Priority", "Priorität", "Priorité")}: {term(locale, "priority", deal.priority)}</StatusBadge>}{!customer && deal.source && <StatusBadge tone="accent" dot={false}>{deal.source === "site" ? t("Via website", "Via website", "Über Website", "Via le site") : deal.source}</StatusBadge>}</div>
        <dl className="sales-hero-facts">
          <div><dt>{t("Vraagprijs", "Asking price", "Preisvorstellung", "Prix demandé")}</dt><dd>{money(info?.listing?.asking_price_minor, info?.listing?.currency ?? "EUR", locale)}</dd></div>
          <div><dt>{latest?.status === "accepted" ? t("Overeengekomen prijs", "Agreed price", "Vereinbarter Preis", "Prix convenu") : t("Huidig bod", "Current offer", "Aktuelles Angebot", "Offre actuelle")}</dt><dd>{latest ? money(latest.amount_minor, latest.currency, locale) : "—"}</dd></div>
          <div><dt>{t("Laatste activiteit", "Last activity", "Letzte Aktivität", "Dernière activité")}</dt><dd>{relativeTime(deal.last_activity_at, locale)}</dd></div>
          {info?.listing?.location_public && <div><dt>{t("Ligplaats", "Location", "Liegeplatz", "Emplacement")}</dt><dd>{info.listing.location_public}</dd></div>}
        </dl>
        <div className="sales-hero-actions">
          {!customer && can("conversations.read") && deal.buyer_name && <ContactCustomer caseId={deal.id} locale={locale} />}
          <Link className={"ns-button" + (!customer && deal.buyer_name && can("conversations.read") ? "" : " ns-primary")} href={`${base}/messages?case_id=${encodeURIComponent(deal.id)}`}><MessageSquare size={16} aria-hidden="true" />{t("Berichten", "Messages", "Nachrichten", "Messages")}</Link>
          {can("offers.view") && <Link className="ns-button" href={`${base}/sales/bids?case=${encodeURIComponent(deal.id)}`}><Banknote size={16} aria-hidden="true" />{t("Biedingen", "Offers", "Angebote", "Offres")}</Link>}
          {can("appointments.view") && <Link className="ns-button" href={`${base}/planning?case=${encodeURIComponent(deal.id)}`}><CalendarClock size={16} aria-hidden="true" />{t("Planning", "Planning", "Planung", "Planning")}</Link>}
          {customer && pub?.slug && <Link className="ns-button" href={`/${locale}/jachten/${pub.slug}`}>{t("Bekijk het jacht", "View the yacht", "Yacht ansehen", "Voir le yacht")}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
          {!customer && deal.yacht_id && can("yachts.view") && <Link className="ns-button" href={`${base}/yachts/${deal.yacht_id}`}>{t("Jachtdossier", "Yacht dossier", "Yachtdossier", "Dossier du yacht")}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
        </div>
      </div>
    </header>

    <ol className="sales-stepper" aria-label={t("Verkoopfasen", "Sales stages", "Verkaufsphasen", "Étapes de vente")}>
      {mainStages.map((value, position) => <li key={value} data-state={deal.stage === "closed_lost" ? "lost" : position < index ? "done" : position === index ? "current" : "todo"} aria-current={position === index ? "step" : undefined}>
        <span className="sales-step-dot" aria-hidden="true">{position < index ? <CheckCircle2 size={14} /> : position + 1}</span><span>{caseStageLabel(value)}</span>
      </li>)}
    </ol>
    {deal.stage === "closed_lost" && <p className="sales-alert" role="status">{t("Dit dossier is gesloten zonder verkoop.", "This dossier was closed without a sale.", "Dieses Dossier wurde ohne Verkauf geschlossen.", "Ce dossier a été clôturé sans vente.")}</p>}

    <div className="sales-detail-grid">
      <div className="sales-detail-main">
        <section className="ui-card sales-next-card"><span className="ui-kpi-icon ui-chip-violet" aria-hidden="true"><Sparkles size={17} /></span><div><p>{t("Volgende stap", "Next action", "Nächster Schritt", "Prochaine étape")}</p><strong>{next}</strong></div></section>
        {!customer && can("invoices.view") && <CaseFinanceCard caseId={deal.id} locale={locale} />}
        {can("offers.view") && <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Banknote size={17} /></span><div className="ui-card-titles"><h2>{t("Biedingen en onderhandeling", "Offers and negotiation", "Angebote und Verhandlung", "Offres et négociation")}</h2><p>{t("Elk bod en tegenbod blijft bewaard.", "Every offer and counteroffer is kept.", "Jedes Angebot und Gegenangebot bleibt erhalten.", "Chaque offre et contre-offre est conservée.")}</p></div></header>
          <div className="ui-card-body"><OffersList deal={deal} locale={locale} reload={() => { record.reload(); offers.reload(); }} /></div></section>}
        {!customer && <NotesCard deal={deal} locale={locale} />}
      </div>
      <aside className="sales-detail-side">
        <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Users size={17} /></span><div className="ui-card-titles"><h2>{t("Betrokkenen", "People", "Beteiligte", "Intervenants")}</h2></div></header>
          <ul className="sales-people ui-card-body">{people.filter(item => !customer || item.id || item.role !== "seller").map(item => <li key={item.role} data-linked={Boolean(item.id || person(item.id)) || undefined}>{item.id || item.role === "buyer" ? <Avatar name={(item.role === "seller" ? deal.seller_name : undefined) ?? person(item.id) ?? (item.role === "broker" ? brokerName : undefined) ?? fallbackName(item.role, item.id)} size={34} /> : <span className="sales-avatar-empty" aria-hidden="true"><Users size={15} /></span>}<span><small>{item.label}</small><strong>{(item.role === "seller" ? deal.seller_name : undefined) ?? person(item.id) ?? (item.role === "broker" ? brokerName : undefined) ?? fallbackName(item.role, item.id)}</strong></span></li>)}</ul></section>
        {!customer && can("contracts.view") && <CaseContracts caseId={deal.id} locale={locale} />}
        <CaseSettings deal={deal} locale={locale} signed={signed} saved={record.reload} />
        {can("appointments.view") && <section className="ui-card sales-agenda"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><CalendarClock size={17} /></span><div className="ui-card-titles"><h2>{t("Bezichtigingen", "Viewings", "Besichtigungen", "Visites")}</h2></div></header><div className="ui-card-body"><CaseAgenda caseId={deal.id} locale={locale} /></div></section>}
        {!customer && <CaseTasks deal={deal} locale={locale} />}
      </aside>
    </div>
  </div>;
}

export function OffersList({ deal, locale, reload, compact = false, detailHref }: { deal: Deal; locale: Locale; reload: () => void; compact?: boolean; detailHref?: (offer: Offer) => string }) {
  const t = useT(locale);
  const { account, platformAdmin } = useSession();
  const offers = useApi<Offer[]>("/cases/" + encodeURIComponent(deal.id) + "/offers");
  const [fault, setFault] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pending = useRef<{ payload: string; key: string } | null>(null);
  async function act(path: string, body: unknown, version?: number) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setFault(undefined);
    const payload = JSON.stringify({ path, body, version });
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    try { await api(path, { method: "POST", body, version, idempotencyKey: pending.current.key }); pending.current = null; offers.reload(); reload(); }
    catch (error) { setFault(error); if (error instanceof ApiError && error.status < 500) pending.current = null; }
    finally { lock.current = false; setBusy(false); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const data = new FormData(event.currentTarget); const expiry = String(data.get("expires_at") ?? "");
      void act("/cases/" + deal.id + "/offers", { amount_minor: cents(data.get("amount")), currency: "EUR", expected_case_version: deal.version, conditions: { subject_to_survey: data.get("survey") === "on" }, ...(expiry ? { expires_at: new Date(expiry).toISOString() } : {}) }, deal.version);
    } catch (error) { setFault(error); }
  }
  const list = offers.result?.data.slice().sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const canSubmit = account.capabilities.includes("offers.submit") && (platformAdmin || String(deal.buyer_id) === String(account.id)) && !list?.some(offer => openOffer(offer) || offer.status === "accepted");
  return <ApiState error={offers.error} retry={offers.reload}>{!list ? <Skeleton rows={2} /> : <>
    {!list.length && <EmptyState icon={<Banknote size={20} />} title={t("Nog geen biedingen", "No offers yet", "Noch keine Angebote", "Pas encore d’offre")}>{t("Biedingen van kopers verschijnen hier met hun voorwaarden.", "Offers from buyers appear here with their conditions.", "Angebote von Käufern erscheinen hier mit ihren Bedingungen.", "Les offres des acheteurs apparaissent ici avec leurs conditions.")}</EmptyState>}
    <ol className={compact ? "sales-offers sales-offers-compact" : "sales-offers"}>{list.map(offer => <li key={offer.id + ":" + offer.version}><OfferCard offer={offer} locale={locale} busy={busy} invalid={setFault} href={detailHref?.(offer)} actions={offerActions(deal, offer, account.id, platformAdmin, account.capabilities)} respond={(action, amount) => void act("/offers/" + offer.id + "/respond", { action, expected_version: offer.version, ...(amount !== undefined ? { amount_minor: amount } : {}) })} /></li>)}</ol>
    {canSubmit && !compact && <form className="sales-form" onSubmit={submit}>
      <h3>{t("Bod indienen", "Submit an offer", "Angebot abgeben", "Soumettre une offre")}</h3>
      <div className="sales-form-grid"><label>{t("Bedrag (EUR)", "Amount (EUR)", "Betrag (EUR)", "Montant (EUR)")}<input name="amount" inputMode="decimal" required /></label>
        <label>{t("Geldig tot", "Valid until", "Gültig bis", "Valable jusqu’au")}<input name="expires_at" type="datetime-local" /></label></div>
      <label className="sales-check"><input name="survey" type="checkbox" /> {t("Onder voorbehoud van keuring", "Subject to survey", "Vorbehaltlich Gutachten", "Sous réserve d’expertise")}</label>
      <button className="ns-primary" disabled={busy}>{t("Bod indienen", "Submit offer", "Angebot abgeben", "Soumettre l’offre")}</button>
    </form>}
    {fault != null && <p className="sales-alert" role="alert">{fault instanceof Error && !(fault instanceof ApiError) ? fault.message : errorMessage(fault)} <button type="button" onClick={() => { offers.reload(); reload(); setFault(undefined); }}>{t("Laatste versie laden", "Reload latest version", "Neueste Version laden", "Recharger la dernière version")}</button></p>}
  </>}</ApiState>;
}

/** Offer history entries are things that happened: past tense instead of the button labels. */
const historyAction: Record<string, string> = { propose: "created", create: "created", accept: "accepted", reject: "rejected", counter: "countered", withdraw: "withdrawn", confirm: "confirmed", expire: "expired" };

/** Readable offer conditions instead of raw JSON. */
function Conditions({ terms, locale, status }: { terms: Record<string, unknown>; locale: Locale; status?: string }) {
  const t = useT(locale);
  const items: string[] = [];
  if (typeof terms.conditions === "string" && terms.conditions.trim()) items.push(terms.conditions.trim());
  if (terms.subject_to_survey === true) items.push(t("Onder voorbehoud van keuring", "Subject to survey", "Vorbehaltlich Gutachten", "Sous réserve d’expertise"));
  if (terms.subject_to_financing === true) items.push(t("Onder voorbehoud van financiering", "Subject to financing", "Vorbehaltlich Finanzierung", "Sous réserve de financement"));
  if (terms.review_required === true && (status === undefined || status === "proposed")) items.push(t("Beoordeling door makelaar vereist", "Broker review required", "Prüfung durch Makler erforderlich", "Examen par le courtier requis"));
  for (const [key, value] of Object.entries(terms)) if (!["conditions", "subject_to_survey", "subject_to_financing", "review_required"].includes(key) && value !== false && value !== null && value !== "") items.push(`${key.replaceAll("_", " ")}${value === true ? "" : ": " + String(value)}`);
  if (!items.length) return null;
  return <ul className="sales-conditions">{items.map(item => <li key={item}>{item}</li>)}</ul>;
}

export function OfferCard({ offer, actions, locale, busy, respond, invalid, href }: { offer: Offer; actions: string[]; locale: Locale; busy: boolean; respond: (action: string, amount?: number) => void; invalid: (error: unknown) => void; href?: string }) {
  const t = useT(locale);
  const [review, setReview] = useState("");
  const [history, setHistory] = useState(false);
  const versions = useApi<Revision[]>(history ? "/offers/" + offer.id + "/versions" : null);
  return <article className="sales-offer" data-status={offer.status}>
    <div className="sales-offer-head">
      <span className={`ui-kpi-icon ui-chip-${offer.status === "accepted" ? "emerald" : openOffer(offer) ? "rose" : "neutral"}`} aria-hidden="true"><Banknote size={16} /></span>
      <div><strong className="sales-offer-amount">{money(offer.amount_minor, offer.currency, locale)}</strong>
        <small>{offer.status === "countered" ? t("Tegenbod verkoper", "Seller's counteroffer", "Gegenangebot Verkäufer", "Contre-offre du vendeur") + " · " : offer.status === "accepted" ? t("Overeengekomen prijs", "Agreed price", "Vereinbarter Preis", "Prix convenu") + " · " : offer.proposer_role ? term(locale, "role", offer.proposer_role) + " · " : ""}{offer.created_at ? new Date(offer.created_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : ""}{offer.expires_at ? ` · ${t("geldig tot", "valid until", "gültig bis", "valable jusqu’au")} ${new Date(offer.expires_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}` : ""}</small></div>
      <StatusBadge tone={statusTone(offer.status)}>{term(locale, "status", offer.status)}</StatusBadge>
    </div>
    <Conditions terms={offer.terms ?? {}} locale={locale} status={offer.status} />
    {href && <Link className="sales-link" href={href}>{t("Bodpagina openen", "Open offer page", "Angebotsseite öffnen", "Ouvrir la page de l’offre")}<ArrowUpRight size={14} aria-hidden="true" /></Link>}
    {actions.length > 0 && <div className="sales-offer-actions">{actions.map(action => <button type="button" key={action} className={action === "accept" || action === "confirm" ? "ns-primary" : undefined} disabled={busy} aria-pressed={review === action} onClick={() => setReview(review === action ? "" : action)}>{term(locale, "offerAction", action)}</button>)}</div>}
    {review && <form className="sales-confirm" onSubmit={event => { event.preventDefault(); try { respond(review, review === "counter" ? cents(new FormData(event.currentTarget).get("amount")) : undefined); setReview(""); } catch (error) { invalid(error); } }}>
      <p><strong>{term(locale, "offerAction", review)}</strong> · {money(offer.amount_minor, offer.currency, locale)}</p>
      {review === "counter" && <label>{t("Tegenbod (EUR)", "Counteroffer (EUR)", "Gegenangebot (EUR)", "Contre-offre (EUR)")}<input name="amount" inputMode="decimal" required autoFocus /></label>}
      <p className="sales-muted">{review === "accept" ? t("Een akkoord vereist daarna nog contract en betaling.", "An agreement is followed by contract and payment.", "Nach einer Einigung folgen Vertrag und Zahlung.", "Un accord est suivi du contrat et du paiement.") : t("Deze stap wordt vastgelegd in de onderhandelingshistorie.", "This step is recorded in the negotiation history.", "Dieser Schritt wird im Verhandlungsverlauf gespeichert.", "Cette étape est enregistrée dans l’historique.")}</p>
      <div className="sales-offer-actions"><button className="ns-primary" disabled={busy}>{t("Bevestigen", "Confirm", "Bestätigen", "Confirmer")}</button><button type="button" onClick={() => setReview("")}>{t("Annuleren", "Cancel", "Abbrechen", "Annuler")}</button></div>
    </form>}
    <button type="button" className="sales-link-button" aria-expanded={history} onClick={() => setHistory(!history)}>{history ? t("Historie verbergen", "Hide history", "Verlauf ausblenden", "Masquer l’historique") : t("Onderhandelingshistorie", "Negotiation history", "Verhandlungsverlauf", "Historique de négociation")}<ChevronRight size={14} aria-hidden="true" /></button>
    {history && <ApiState error={versions.error} retry={versions.reload}>{versions.result && <ol className="sales-timeline">{versions.result.data.slice().sort((a, b) => b.revision - a.revision).map(version => <li key={version.revision}><span className="sales-timeline-dot" aria-hidden="true" /><div><strong>{term(locale, "offerAction", historyAction[version.action] ?? version.action)}</strong> · {money(version.amount_minor, version.currency, locale)}<small>{new Date(version.occurred_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</small><Conditions terms={version.terms ?? {}} locale={locale} status={version.action === "propose" ? "proposed" : "history"} /></div></li>)}</ol>}</ApiState>}
  </article>;
}

/** Authorised dossier fields: priority (PATCH /cases/{id}) and stage (POST /cases/{id}/transition). */
const taskTypes: Record<string, [string, string, string, string]> = {
  sea_trial_prep: ["Proefvaart voorbereiden", "Prepare the sea trial", "Probefahrt vorbereiten", "Préparer l’essai en mer"],
  viewing_prep: ["Bezichtiging voorbereiden", "Prepare the viewing", "Besichtigung vorbereiten", "Préparer la visite"],
  handover_prep: ["Overdracht voorbereiden", "Prepare the handover", "Übergabe vorbereiten", "Préparer la remise"],
  follow_up: ["Klant opvolgen", "Follow up the customer", "Kunden nachfassen", "Relancer le client"],
  call_back: ["Klant terugbellen", "Call the customer back", "Kunden zurückrufen", "Rappeler le client"],
};
function taskType(type: string, locale: Locale) {
  const row = taskTypes[type];
  return row ? translate(locale, { nl: row[0], en: row[1], de: row[2], fr: row[3] }) : type.replaceAll("_", " ");
}

function CaseSettings({ deal, locale, signed, saved }: { deal: Deal; locale: Locale; signed: boolean; saved: () => void }) {
  const t = useT(locale);
  const { account } = useSession();
  const canAdvance = account.capabilities.includes("cases.advance");
  const [priority, setPriority] = useState(deal.priority);
  const [stage, setStage] = useState(deal.stage);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const [done, setDone] = useState("");
  const dirty = priority !== deal.priority || stage !== deal.stage;
  if (!canAdvance) return null;
  async function save(event: FormEvent) {
    event.preventDefault(); if (!dirty || busy) return;
    setBusy(true); setFault(undefined); setDone("");
    try {
      let version = deal.version;
      if (priority !== deal.priority) { const { data } = await api<Deal>("/cases/" + encodeURIComponent(deal.id), { method: "PATCH", body: { priority }, version, idempotencyKey: crypto.randomUUID() }); version = data?.version ?? version + 1; }
      if (stage !== deal.stage) await api<Deal>("/cases/" + encodeURIComponent(deal.id) + "/transition", { method: "POST", body: { stage }, version, idempotencyKey: crypto.randomUUID() });
      setDone(t("Opgeslagen. Het dossier is bijgewerkt.", "Saved. The dossier has been updated.", "Gespeichert. Das Dossier wurde aktualisiert.", "Enregistré. Le dossier a été mis à jour."));
      saved();
    } catch (error) { setFault(error); }
    finally { setBusy(false); }
  }
  return <form className="ui-card sales-settings" onSubmit={save}>
    <header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Briefcase size={17} /></span><div className="ui-card-titles"><h2>{t("Dossier bijwerken", "Update dossier", "Dossier aktualisieren", "Mettre à jour le dossier")}</h2><p>{t("Wijzigingen worden vastgelegd in de historie.", "Changes are recorded in the history.", "Änderungen werden im Verlauf gespeichert.", "Les modifications sont historisées.")}</p></div></header>
    <div className="ui-card-body">
      <label>{t("Fase", "Stage", "Phase", "Étape")}<Select value={stage} onChange={event => { setStage(event.target.value); setDone(""); }}>{caseStages.map(value => <option key={value} value={value}>{stageLabel(value, signed, locale)}</option>)}</Select></label>
      <label>{t("Prioriteit", "Priority", "Priorität", "Priorité")}<Select value={priority} onChange={event => { setPriority(event.target.value); setDone(""); }}>{["low", "normal", "high"].map(value => <option key={value} value={value}>{term(locale, "priority", value)}</option>)}</Select></label>
      {fault != null && <p className="sales-alert" role="alert">{errorMessage(fault)}</p>}
      {done && <p className="sales-success" role="status"><CheckCircle2 size={15} aria-hidden="true" />{done}</p>}
      <button className="ns-primary" disabled={!dirty || busy}>{busy ? t("Opslaan…", "Saving…", "Speichern…", "Enregistrement…") : t("Wijzigingen opslaan", "Save changes", "Änderungen speichern", "Enregistrer")}</button>
    </div>
  </form>;
}

/** Human sentence for a case activity entry (appointments, offers, stage changes…). */
function activityText(item: Activity, locale: Locale) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  if (item.summary) return item.summary;
  const kind = (item.type ?? item.action ?? item.event ?? "").toLowerCase();
  const when = item.starts_at_utc ? new Date(item.starts_at_utc).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  if (kind === "brochure") return `${t("Brochure", "Brochure", "Broschüre", "Brochure")} ${item.channel === "email" ? t("per e-mail aangevraagd", "requested by email", "per E-Mail angefordert", "demandée par e-mail") : t("gedownload", "downloaded", "heruntergeladen", "téléchargée")} (${String(item.locale ?? "").toUpperCase()}${item.revision_no ? ", v" + item.revision_no : ""})`;
  if (kind === "email_sent") return t("E-mail aan klant verzonden", "Email sent to customer", "E-Mail an Kunden gesendet", "E-mail envoyé au client") + (item.status && item.status !== "sent" ? " · " + term(locale, "status", item.status).toLowerCase() : "");
  if (kind === "email_received") return t("E-mail van klant ontvangen", "Email received from customer", "E-Mail vom Kunden erhalten", "E-mail reçu du client");
  const extra = item as unknown as { to?: string | null; contract_type?: string | null };
  if (kind === "viewing_request") return t("Bezichtigingsaanvraag", "Viewing request", "Besichtigungsanfrage", "Demande de visite") + (item.status ? " · " + term(locale, "status", item.status).toLowerCase() : "");
  if (kind === "contract") {
    const name = extra.contract_type === "brokerage_agreement" ? t("Verkoopopdracht", "Brokerage agreement", "Maklervertrag", "Mandat de vente") : t("Koopcontract", "Purchase contract", "Kaufvertrag", "Contrat d’achat");
    return name + " · " + (item.status === "completed" ? t("door alle partijen getekend", "signed by all parties", "von allen Parteien unterzeichnet", "signé par toutes les parties") : term(locale, "status", item.status ?? "").toLowerCase());
  }
  if (kind === "stage_changed" && extra.to) return t("Fase gewijzigd", "Stage changed", "Phase geändert", "Étape modifiée") + ": " + term(locale, "caseStage", extra.to);
  if (kind.includes("appointment")) return `${t("Afspraak", "Appointment", "Termin", "Rendez-vous")} ${when}${item.status ? " · " + term(locale, "status", item.status).toLowerCase() : ""}`;
  if (kind.includes("offer")) return `${t("Bod", "Offer", "Angebot", "Offre")}${item.amount_minor ? " " + money(item.amount_minor, item.currency ?? "EUR", locale) : ""}${item.status ? " · " + term(locale, "status", item.status).toLowerCase() : ""}`;
  if (kind.includes("stage") || kind.includes("transition")) return t("Fase gewijzigd", "Stage changed", "Phase geändert", "Étape modifiée") + (item.status ? ": " + term(locale, "caseStage", item.status) : "");
  if (kind.includes("message") || kind.includes("conversation")) return t("Bericht", "Message", "Nachricht", "Message");
  if (kind.includes("assign")) return t("Toegewezen", "Assigned", "Zugewiesen", "Attribué");
  return kind.replaceAll("_", " ").replaceAll(".", " · ");
}

function NotesCard({ deal, locale }: { deal: Deal; locale: Locale }) {
  const t = useT(locale);
  const notes = useApi<Note[]>("/cases/" + encodeURIComponent(deal.id) + "/notes");
  const activity = useApi<Activity[]>("/cases/" + encodeURIComponent(deal.id) + "/activity");
  const person = usePeople([...(notes.result?.data ?? []).map(note => note.author_id), ...(activity.result?.data ?? []).map(item => item.actor_id)]);
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<unknown>();
  const form = useRef<HTMLFormElement>(null);
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const body = String(new FormData(event.currentTarget).get("body") ?? "").trim(); if (!body || busy) return;
    setBusy(true); setFault(undefined);
    try { await api("/cases/" + encodeURIComponent(deal.id) + "/notes", { method: "POST", body: { body }, idempotencyKey: crypto.randomUUID() }); form.current?.reset(); notes.reload(); activity.reload(); }
    catch (error) { setFault(error); } finally { setBusy(false); }
  }
  const entries = useMemo(() => [
    ...(notes.result?.data ?? []).map(note => ({ key: "n" + note.id, when: note.created_at ?? "", who: note.author_id, text: note.body, kind: "note" as const })),
    ...(activity.result?.data ?? []).map((item, index) => ({ key: "a" + (item.id ?? index), when: item.occurred_at ?? item.created_at ?? "", who: item.actor_id, text: activityText(item, locale), kind: "activity" as const })),
  ].sort((a, b) => b.when.localeCompare(a.when)), [notes.result, activity.result]);
  return <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><ClipboardList size={17} /></span><div className="ui-card-titles"><h2>{t("Notities en activiteit", "Notes and activity", "Notizen und Aktivität", "Notes et activité")}</h2><p>{t("Interne notities zijn alleen zichtbaar voor medewerkers.", "Internal notes are visible to staff only.", "Interne Notizen sind nur für Mitarbeiter sichtbar.", "Les notes internes ne sont visibles que par l’équipe.")}</p></div></header>
    <div className="ui-card-body">
      <form ref={form} className="sales-note-form" onSubmit={add}><label className="sr-only" htmlFor={"note-" + deal.id}>{t("Nieuwe notitie", "New note", "Neue Notiz", "Nouvelle note")}</label><textarea id={"note-" + deal.id} name="body" rows={2} maxLength={5000} placeholder={t("Schrijf een interne notitie…", "Write an internal note…", "Interne Notiz schreiben…", "Écrire une note interne…")} /><button className="ns-primary" disabled={busy}>{t("Toevoegen", "Add", "Hinzufügen", "Ajouter")}</button></form>
      {fault != null && <p className="sales-alert" role="alert">{errorMessage(fault)}</p>}
      {Boolean(notes.error || activity.error) && <ApiState error={notes.error ?? activity.error} retry={() => { notes.reload(); activity.reload(); }} />}
      {!notes.result && !notes.error ? <Skeleton rows={2} /> : !entries.length ? <p className="sales-muted">{t("Nog geen notities of activiteit.", "No notes or activity yet.", "Noch keine Notizen oder Aktivitäten.", "Pas encore de notes ni d’activité.")}</p>
        : <ol className="sales-timeline">{entries.map(entry => <li key={entry.key} data-kind={entry.kind}><span className="sales-timeline-dot" aria-hidden="true" /><div>{entry.kind === "note" ? <><strong>{person(entry.who) ?? t("Notitie", "Note", "Notiz", "Note")}</strong> {entry.text}</> : <strong>{entry.text}</strong>}<small>{entry.when ? new Date(entry.when).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : ""}</small></div></li>)}</ol>}
    </div>
  </section>;
}

function CaseTasks({ deal, locale }: { deal: Deal; locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const allowed = account.capabilities.includes("operational_tasks.view");
  const tasks = useApi<Task[]>(allowed ? "/operational-tasks?case_id=" + encodeURIComponent(deal.id) : null);
  const person = usePeople((tasks.result?.data ?? []).map(task => task.assignee_id));
  let body: ReactNode;
  if (!allowed) body = <p className="sales-muted">{t("Je rol heeft geen toegang tot taken.", "Your role has no access to tasks.", "Ihre Rolle hat keinen Zugriff auf Aufgaben.", "Votre rôle n’a pas accès aux tâches.")}</p>;
  else if (!tasks.result) body = <ApiState error={tasks.error} retry={tasks.reload}><Skeleton rows={2} /></ApiState>;
  else if (!tasks.result.data.length) body = <p className="sales-muted">{t("Geen open taken voor dit dossier.", "No open tasks for this dossier.", "Keine offenen Aufgaben für dieses Dossier.", "Aucune tâche ouverte pour ce dossier.")}</p>;
  else body = <ul className="sales-tasks">{tasks.result.data.map(task => { const overdue = task.status !== "done" && task.due_at_utc && Date.parse(task.due_at_utc) < Date.now(); return <li key={task.id}><Avatar name={person(task.assignee_id) ?? "?"} size={26} /><span><strong>{taskType(task.type, locale)}</strong><small data-overdue={overdue || undefined}>{task.due_at_utc ? new Date(task.due_at_utc).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : t("Geen deadline", "No deadline", "Keine Frist", "Sans échéance")}</small></span><StatusBadge tone={statusTone(task.status)}>{term(locale, "taskStatus", task.status)}</StatusBadge></li>; })}</ul>;
  return <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><ClipboardList size={17} /></span><div className="ui-card-titles"><h2>{t("Taken", "Tasks", "Aufgaben", "Tâches")}</h2></div>{allowed && <div className="ui-card-action"><Link href={`/${locale}/dashboard/planning/tasks`}>{t("Alle taken", "All tasks", "Alle Aufgaben", "Toutes les tâches")}<ArrowUpRight size={14} aria-hidden="true" /></Link></div>}</header><div className="ui-card-body">{body}</div></section>;
}

/** "Contact customer": opens the customer's conversation for this case with a prepared, personal e-mail draft. */
function ContactCustomer({ caseId, locale }: { caseId: string; locale: Locale }) {
  const t = useT(locale);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState("");
  async function open() {
    setBusy(true); setFault("");
    try {
      const { data } = await api<{ conversation_id: string }>("/cases/" + encodeURIComponent(caseId) + "/contact-customer", { method: "POST", body: { language: locale }, idempotencyKey: crypto.randomUUID() });
      router.push(`/${locale}/dashboard/messages?conversation=${encodeURIComponent(data.conversation_id)}`);
    } catch (error) { setFault(errorMessage(error)); setBusy(false); }
  }
  return <>
    <button type="button" className="ns-button ns-primary" disabled={busy} onClick={() => void open()}><Mail size={16} aria-hidden="true" />{busy ? t("E-mail voorbereiden…", "Preparing email…", "E-Mail wird vorbereitet…", "Préparation de l’e-mail…") : t("Contact klant", "Contact customer", "Kunden kontaktieren", "Contacter le client")}</button>
    {fault && <span className="sales-inline-error" role="alert">{fault}</span>}
  </>;
}

