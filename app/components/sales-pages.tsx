"use client";

import { DealProgress, brokerNext, stageLabel } from "./deal-progress";
import { Select } from "./ui-select";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Banknote, ChevronRight, Inbox, Pencil, Plus, Scale, Search } from "lucide-react";
import { api, ApiError } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { cents, OfferCard, OffersList, offerActions, type Deal, type Offer } from "./deal-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { FieldErrors } from "./task-pages";
import { refreshDashboard } from "./dashboard-refresh";
import { SalesSummary, OfferHistory } from "./sales-insights";
import { PageActions } from "./workspace-page-heading";
import { EmptyState, Skeleton, StatusBadge, YachtThumb, statusTone } from "./ui";
import { money, relativeTime, useYachtCards, yachtTitle } from "./sales-context";
import { translate, type Locale } from "../i18n";
import { term } from "../i18n-terms";
import "../sales.css";

const useT = (locale: Locale) => (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
/** An offer as the offer-level API returns it (GET /offers, GET /offers/{id}). */
type OfferRow = Offer & { case_id: string; listing_id?: string | null };
const ulid = /^[0-9a-hjkmnp-tv-z]{26}$/i;
/** Server-side status filter of GET /offers: "pending" groups proposed/submitted/countered offers that have not expired. */
const offerStatuses = ["pending", "proposed", "submitted", "countered", "accepted", "rejected", "withdrawn", "expired"] as const;

/**
 * Offers ("Biedingen"). Three record routes, all bookmarkable:
 * - /sales/bids: the permission-scoped, paginated offer index (GET /offers) with server-side status, yacht and text filters;
 * - /sales/bids/{offer}[/edit]: one offer by its own ID (GET /offers/{offer}), no dossier parameter needed;
 * - /sales/bids?case={case}[&/new]: the negotiation of one dossier, where every offer links to its own page.
 */
export function SalesBids({ parts, locale }: { parts: string[]; locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const caseId = useSearchParams().get("case");
  if (!account.capabilities.includes("offers.view")) return <EmptyState icon={<Banknote size={22} />} title={t("Geen toegang tot biedingen", "No access to offers", "Kein Zugriff auf Angebote", "Pas d’accès aux offres")}>{t("Vraag je beheerder om toegang in deze context.", "Ask your administrator for access in this context.", "Bitten Sie Ihren Administrator um Zugriff.", "Demandez l’accès à votre administrateur.")}</EmptyState>;
  if (parts[0] && parts[0] !== "new") return <OfferPage key={parts[0]} offerId={parts[0]} edit={parts[1] === "edit"} locale={locale} />;
  if (caseId) return <CaseOffers key={caseId} caseId={caseId} creating={parts[0] === "new"} locale={locale} />;
  if (parts[0] === "new") return <EmptyState icon={<Banknote size={22} />} title={t("Kies eerst een dossier", "Choose a dossier first", "Wählen Sie zuerst ein Dossier", "Choisissez d’abord un dossier")} action={<Link className="ns-button" href={`/${locale}/dashboard/sales/dossiers`}>{t("Naar dossiers", "Go to dossiers", "Zu den Dossiers", "Aller aux dossiers")}</Link>}>{t("Een bod hoort altijd bij één verkoopdossier.", "An offer always belongs to one sales dossier.", "Ein Angebot gehört immer zu einem Verkaufsdossier.", "Une offre appartient toujours à un dossier de vente.")}</EmptyState>;
  return <OfferIndex locale={locale} />;
}

/** Offer-level list: every filter and the page cursor are applied by the API, so they cover all offers in scope. */
function OfferIndex({ locale }: { locale: Locale }) {
  const t = useT(locale);
  const { account, scopeQuery } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const yachtFilter = params.get("yacht_id");
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState(() => offerStatuses.includes(params.get("status") as typeof offerStatuses[number]) ? params.get("status")! : "");
  const [draft, setDraft] = useState(""), [search, setSearch] = useState("");
  const query = new URLSearchParams(scopeQuery); query.set("limit", "25");
  if (["location", "organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) query.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  if (cursor) query.set("cursor", cursor);
  if (status) query.set("status", status);
  if (yachtFilter && ulid.test(yachtFilter)) query.set("yacht_id", yachtFilter);
  if (search) query.set("q", search);
  const offers = useApi<OfferRow[]>("/offers?" + query);
  const rows = offers.result?.data ?? [];
  const card = useYachtCards(rows.map(offer => ({ listing_id: offer.listing_id })));
  const base = `/${locale}/dashboard/sales/bids`;
  const meta = offers.result?.meta;
  const statusLabel = (value: string) => value === "pending" ? t("Open (wacht op reactie)", "Open (awaiting response)", "Offen (wartet auf Antwort)", "Ouvertes (en attente)") : term(locale, "status", value);
  return <div className="sales-bids">
    <section className="sales-surface">
      <div className="sales-toolbar">
        <form className="sales-search" role="search" onSubmit={event => { event.preventDefault(); setSearch(draft.trim()); setCursor(null); }}>
          <Search size={16} aria-hidden="true" /><span className="sr-only">{t("Zoeken", "Search", "Suchen", "Rechercher")}</span>
          <input type="search" value={draft} maxLength={100} onChange={event => { setDraft(event.target.value); if (!event.target.value) { setSearch(""); setCursor(null); } }} placeholder={t("Zoek op jacht, referentie of dossier-ID…", "Search yacht, reference or dossier ID…", "Yacht, Referenz oder Dossier-ID suchen…", "Rechercher un yacht, une référence ou un ID de dossier…")} />
        </form>
        <Select aria-label={t("Status", "Status", "Status", "Statut")} value={status} onChange={event => { setStatus(event.target.value); setCursor(null); }}><option value="">{t("Alle statussen", "All statuses", "Alle Status", "Tous les statuts")}</option>{offerStatuses.map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}</Select>
        {yachtFilter && <Link className="sales-filter-chip" href={base}>{t("Eén jacht", "One yacht", "Eine Yacht", "Un yacht")} ×</Link>}
      </div>
      <ApiState error={offers.error} retry={offers.reload}>{!offers.result ? <Skeleton rows={4} height={18} /> : !rows.length ? <EmptyState icon={<Inbox size={22} />} title={t("Geen biedingen gevonden", "No offers found", "Keine Angebote gefunden", "Aucune offre trouvée")}>{search || status || yachtFilter ? t("Geen bod voldoet aan deze filters.", "No offer matches these filters.", "Kein Angebot entspricht diesen Filtern.", "Aucune offre ne correspond à ces filtres.") : t("Biedingen verschijnen hier zodra een koper een bod doet.", "Offers appear here as soon as a buyer makes one.", "Angebote erscheinen hier, sobald ein Käufer eines abgibt.", "Les offres apparaissent ici dès qu’un acheteur en fait une.")}</EmptyState> :
        <div className="sales-table" role="table" aria-label={t("Biedingen", "Offers", "Angebote", "Offres")}>
          <div className="sales-row sales-row-head sales-bid-row" role="row">{[t("Jacht", "Yacht", "Yacht", "Yacht"), t("Bod", "Offer", "Angebot", "Offre"), t("Vraagprijs", "Asking price", "Preisvorstellung", "Prix demandé"), t("Verschil", "Difference", "Differenz", "Écart"), t("Dossier", "Dossier", "Dossier", "Dossier"), ""].map((label, index) => <span role="columnheader" key={index}>{label}</span>)}</div>
          {rows.map(offer => { const info = card({ listing_id: offer.listing_id }), asking = info?.listing?.asking_price_minor; const gap = asking ? Math.round(((offer.amount_minor - asking) / asking) * 1000) / 10 : null;
            return <div role="row" tabIndex={0} key={offer.id} className="sales-row sales-bid-row" onClick={() => router.push(base + "/" + encodeURIComponent(offer.id))} onKeyDown={event => { if (event.key === "Enter") router.push(base + "/" + encodeURIComponent(offer.id)); }}>
              <span role="cell" className="sales-yacht"><YachtThumb src={info?.photo} size={40} /><span><strong><Link href={base + "/" + encodeURIComponent(offer.id)} onClick={event => event.stopPropagation()}>{yachtTitle(info, t("Jacht", "Yacht", "Yacht", "Yacht"))}</Link></strong><small className="sales-id">#{offer.id.slice(-8)}</small></span></span>
              <span role="cell" className="sales-money"><strong>{money(offer.amount_minor, offer.currency, locale)}</strong><StatusBadge tone={statusTone(offer.status)}>{term(locale, "status", offer.status)}</StatusBadge></span>
              <span role="cell" className="sales-money">{money(asking, info?.listing?.currency ?? "EUR", locale)}</span>
              <span role="cell" className="sales-gap" data-negative={gap !== null && gap < 0 || undefined}>{gap === null ? "—" : (gap > 0 ? "+" : "") + gap.toLocaleString(locale) + "%"}</span>
              <span role="cell" className="sales-next"><Link href={base + "?case=" + encodeURIComponent(offer.case_id)} onClick={event => event.stopPropagation()}>{t("Onderhandeling", "Negotiation", "Verhandlung", "Négociation")} #{offer.case_id.slice(-6)}</Link></span>
              <span role="cell" className="sales-when">{relativeTime(offer.created_at, locale)}<ChevronRight size={15} aria-hidden="true" /></span>
            </div>; })}
        </div>}
        {(meta?.prev_cursor || meta?.next_cursor) && <div className="sales-pager"><button type="button" disabled={!meta?.prev_cursor} onClick={() => setCursor(meta?.prev_cursor ?? null)}>{t("Vorige", "Previous", "Zurück", "Précédent")}</button><button type="button" disabled={!meta?.next_cursor} onClick={() => setCursor(meta?.next_cursor ?? null)}>{t("Volgende", "Next", "Weiter", "Suivant")}</button></div>}
      </ApiState>
    </section>
  </div>;
}

/** Shared header of a dossier's offers: yacht, asking price and the dossier's next step. */
function DealHeader({ deal, locale }: { deal: Deal; locale: Locale }) {
  const t = useT(locale);
  const info = useYachtCards([deal])(deal);
  return <header className="ui-card sales-bid-head"><YachtThumb src={info?.photo} size={64} rounded={12} /><div><p className="sales-eyebrow">{t("Biedingen", "Offers", "Angebote", "Offres")} <span className="sales-id">#{deal.id.slice(-8)}</span></p><h2>{yachtTitle(info, t("Jacht", "Yacht", "Yacht", "Yacht"))}</h2><p className="sales-muted">{t("Vraagprijs", "Asking price", "Preisvorstellung", "Prix demandé")} {money(info?.listing?.asking_price_minor, info?.listing?.currency ?? "EUR", locale)} · <DealProgress caseId={deal.id} stage={deal.stage}>{progress => brokerNext(deal.stage, progress, locale)}</DealProgress></p></div><StatusBadge tone={statusTone(deal.stage)}><DealProgress caseId={deal.id} stage={deal.stage}>{progress => stageLabel(deal.stage, progress.signed, locale)}</DealProgress></StatusBadge></header>;
}

const unavailable = (error: unknown) => error instanceof ApiError && [403, 404].includes(error.status);

/** The negotiation of one dossier; each offer card links to the offer's own page. */
function CaseOffers({ caseId, creating, locale }: { caseId: string; creating: boolean; locale: Locale }) {
  const t = useT(locale);
  const { account } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const record = useApi<Deal>("/cases/" + encodeURIComponent(caseId));
  const offers = useApi<Offer[]>("/cases/" + encodeURIComponent(caseId) + "/offers");
  const base = `/${locale}/dashboard/sales/bids`;
  const deal = record.result?.data;
  if (unavailable(record.error)) return <EmptyState icon={<Banknote size={22} />} title={t("Dossier niet beschikbaar", "Dossier not available", "Dossier nicht verfügbar", "Dossier indisponible")} action={<Link className="ns-button" href={base}>{t("Alle biedingen", "All offers", "Alle Angebote", "Toutes les offres")}</Link>}>{t("Dit dossier bestaat niet of je hebt er geen toegang toe.", "This dossier does not exist or you do not have access to it.", "Dieses Dossier existiert nicht oder Sie haben keinen Zugriff darauf.", "Ce dossier n’existe pas ou vous n’y avez pas accès.")}</EmptyState>;
  return <div className="sales-bids">
    {params.get("saved") === "1" && <p className="sales-success" role="status">{t("Bod opgeslagen.", "Offer saved.", "Angebot gespeichert.", "Offre enregistrée.")}</p>}
    <PageActions><Link className="ns-button" href={base}><ArrowLeft size={17} />{t("Alle biedingen", "All offers", "Alle Angebote", "Toutes les offres")}</Link>{deal && <Link className="ns-button" href={`/${locale}/dashboard/sales/dossiers/${deal.id}`}>{t("Open dossier", "Open dossier", "Dossier öffnen", "Ouvrir le dossier")}</Link>}{account.capabilities.includes("offers.submit") && !creating && <Link className="ns-button ns-primary" href={base + "/new?case=" + encodeURIComponent(caseId)}><Plus size={17} />{t("Nieuw bod", "New offer", "Neues Angebot", "Nouvelle offre")}</Link>}</PageActions>
    <ApiState error={record.error ?? offers.error} retry={() => { record.reload(); offers.reload(); }}>{!deal || !offers.result ? <Skeleton rows={5} height={18} /> : <>
      <DealHeader deal={deal} locale={locale} />
      <SalesSummary offers={offers.result.data} locale={locale} />
      {creating ? account.capabilities.includes("offers.submit") ? <OfferForm locale={locale} deal={deal} saved={offer => router.push(base + "/" + offer.id + "?saved=1")} /> : <p className="sales-alert" role="alert">{t("Geen toestemming om een bod te doen.", "No permission to submit offers.", "Keine Berechtigung, Angebote abzugeben.", "Pas d’autorisation pour soumettre une offre.")}</p>
        : <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Scale size={17} /></span><div className="ui-card-titles"><h2>{t("Onderhandeling", "Negotiation", "Verhandlung", "Négociation")}</h2><p>{t("Beoordeel, accepteer of doe een tegenbod. Elke stap blijft bewaard. Open een bod voor de eigen bodpagina.", "Review, accept or counter. Every step is kept. Open an offer for its own page.", "Prüfen, annehmen oder Gegenangebot machen. Jeder Schritt bleibt erhalten. Öffnen Sie ein Angebot für seine eigene Seite.", "Examinez, acceptez ou faites une contre-offre. Chaque étape est conservée. Ouvrez une offre pour sa propre page.")}</p></div></header><div className="ui-card-body"><OffersList deal={deal} locale={locale} reload={() => { record.reload(); offers.reload(); }} detailHref={offer => base + "/" + encodeURIComponent(offer.id)} /></div></section>}
    </>}</ApiState>
  </div>;
}

/** One offer by its own ID: the page works from a bookmark without any dossier parameter. */
function OfferPage({ offerId, edit, locale }: { offerId: string; edit: boolean; locale: Locale }) {
  const t = useT(locale);
  const params = useSearchParams();
  const router = useRouter();
  const offer = useApi<OfferRow>("/offers/" + encodeURIComponent(offerId));
  const caseId = offer.result?.data.case_id;
  const record = useApi<Deal>(caseId ? "/cases/" + encodeURIComponent(caseId) : null);
  const siblings = useApi<Offer[]>(caseId ? "/cases/" + encodeURIComponent(caseId) + "/offers" : null);
  const base = `/${locale}/dashboard/sales/bids`;
  const reload = () => { offer.reload(); record.reload(); siblings.reload(); };
  if (unavailable(offer.error)) return <EmptyState icon={<Banknote size={22} />} title={t("Bod niet beschikbaar", "Offer not available", "Angebot nicht verfügbar", "Offre indisponible")} action={<Link className="ns-button" href={base}>{t("Alle biedingen", "All offers", "Alle Angebote", "Toutes les offres")}</Link>}>{t("Dit bod bestaat niet of je hebt er geen toegang toe.", "This offer does not exist or you do not have access to it.", "Dieses Angebot existiert nicht oder Sie haben keinen Zugriff darauf.", "Cette offre n’existe pas ou vous n’y avez pas accès.")}</EmptyState>;
  const selected = offer.result?.data, deal = record.result?.data;
  return <div className="sales-bids">
    {params.get("saved") === "1" && <p className="sales-success" role="status">{t("Bod opgeslagen.", "Offer saved.", "Angebot gespeichert.", "Offre enregistrée.")}</p>}
    <PageActions><Link className="ns-button" href={base}><ArrowLeft size={17} />{t("Alle biedingen", "All offers", "Alle Angebote", "Toutes les offres")}</Link>{caseId && <Link className="ns-button" href={base + "?case=" + encodeURIComponent(caseId)}><Scale size={17} />{t("Onderhandeling", "Negotiation", "Verhandlung", "Négociation")}</Link>}{caseId && <Link className="ns-button" href={`/${locale}/dashboard/sales/dossiers/${caseId}`}>{t("Open dossier", "Open dossier", "Dossier öffnen", "Ouvrir le dossier")}</Link>}{!edit && selected && <Link className="ns-button ns-primary" href={base + "/" + encodeURIComponent(selected.id) + "/edit"}><Pencil size={17} />{t("Bewerken", "Edit", "Bearbeiten", "Modifier")}</Link>}</PageActions>
    <ApiState error={offer.error ?? record.error ?? siblings.error} retry={reload}>{!selected || !deal || !siblings.result ? <Skeleton rows={5} height={18} /> : <>
      <DealHeader deal={deal} locale={locale} />
      <SalesSummary offers={siblings.result.data} locale={locale} />
      <div className="sales-detail-grid"><div className="sales-detail-main">{edit ? <OfferForm key={selected.id + ":" + selected.version} locale={locale} deal={deal} offer={selected} saved={saved => router.push(base + "/" + saved.id + "?saved=1")} /> : <SelectedOffer deal={deal} offer={selected} locale={locale} reload={reload} />}</div><OfferHistory key={selected.version} offer={selected} locale={locale} /></div>
    </>}</ApiState>
  </div>;
}

function SelectedOffer({ deal, offer, locale, reload }: { deal: Deal; offer: Offer; locale: Locale; reload: () => void }) {
  const { account, platformAdmin } = useSession();
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState<unknown>();
  async function respond(action: string, amount?: number) {
    setBusy(true); setFailure(undefined);
    try { await api("/offers/" + offer.id + "/respond", { method: "POST", body: { action, expected_version: offer.version, ...(amount !== undefined ? { amount_minor: amount } : {}) }, idempotencyKey: crypto.randomUUID() }); refreshDashboard(); reload(); }
    catch (error) { setFailure(error); } finally { setBusy(false); }
  }
  return <section className="ui-card"><div className="ui-card-body"><OfferCard offer={offer} locale={locale} busy={busy} invalid={setFailure} respond={(action, amount) => void respond(action, amount)} actions={offerActions(deal, offer, account.id, platformAdmin, account.capabilities)} /><FieldErrors failure={failure} /></div></section>;
}

function OfferForm({ locale, deal, offer, saved }: { locale: Locale; deal: Deal; offer?: Offer; saved: (offer: Offer) => void }) {
  const t = useT(locale);
  const { account, platformAdmin } = useSession();
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [failure, setFailure] = useState<unknown>();
  const attempt = useRef<{ signature: string; key: string } | null>(null); useUnsavedChanges(dirty, locale === "nl");
  const actions = offer ? offerActions(deal, offer, account.id, platformAdmin, account.capabilities) : [];
  const [action, setAction] = useState(actions[0] ?? "");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setFailure(undefined);
    try {
      const form = new FormData(event.currentTarget);
      const body = offer ? { action, expected_version: offer.version, ...(action === "counter" ? { amount_minor: cents(form.get("amount")) } : {}) } : { amount_minor: cents(form.get("amount")), currency: "EUR", expected_case_version: deal.version, conditions: { subject_to_survey: form.get("survey") === "on" }, ...(form.get("expires_at") ? { expires_at: new Date(String(form.get("expires_at"))).toISOString() } : {}) };
      const signature = JSON.stringify([body, offer?.id, deal.id]); if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() }; setBusy(true);
      const { data } = await api<Offer>(offer ? "/offers/" + offer.id + "/respond" : "/cases/" + deal.id + "/offers", { method: "POST", body, version: offer ? undefined : deal.version, idempotencyKey: attempt.current.key }); setDirty(false); refreshDashboard(); saved(data);
    } catch (error) { setFailure(error); if (error instanceof ApiError && error.status < 500) attempt.current = null; setBusy(false); }
  }
  if (offer && !actions.length) return <section className="ui-card"><div className="ui-card-body"><EmptyState icon={<Banknote size={20} />} title={t("Geen acties beschikbaar", "No actions available", "Keine Aktionen verfügbar", "Aucune action disponible")}>{t("Voor dit bod zijn in jouw rol en de huidige status geen wijzigingen mogelijk.", "No changes are available for this offer in your role and its current status.", "Für dieses Angebot sind in Ihrer Rolle und im aktuellen Status keine Änderungen möglich.", "Aucune modification n’est possible pour cette offre dans votre rôle et son statut actuel.")}</EmptyState></div></section>;
  return <form className="ui-card sales-form sales-form-card" onSubmit={submit} onChange={() => setDirty(true)}>
    <h3>{offer ? t("Opvolging en besluit", "Follow-up and decision", "Nachverfolgung und Entscheidung", "Suivi et décision") : t("Bodgegevens", "Offer details", "Angebotsdaten", "Détails de l’offre")}</h3>
    {offer && <p className="sales-muted">{t("Een tegenbod bewaart de onderhandelingshistorie. Een ingediend bod wordt niet overschreven.", "A counteroffer preserves the negotiation history. Submitted offers are never overwritten.", "Ein Gegenangebot bewahrt den Verhandlungsverlauf. Eingereichte Angebote werden nicht überschrieben.", "Une contre-offre conserve l’historique. Une offre soumise n’est jamais écrasée.")}</p>}
    <fieldset disabled={busy} className="sales-form-grid">
      {offer && <label>{t("Actie", "Action", "Aktion", "Action")}<Select value={action} onChange={event => setAction(event.target.value)}>{actions.map(value => <option key={value} value={value}>{term(locale, "offerAction", value)}</option>)}</Select></label>}
      {(!offer || action === "counter") && <label>{t("Bedrag (EUR)", "Amount (EUR)", "Betrag (EUR)", "Montant (EUR)")}<input name="amount" inputMode="decimal" defaultValue={offer ? offer.amount_minor / 100 : ""} required /></label>}
      {!offer && <label>{t("Geldig tot", "Valid until", "Gültig bis", "Valable jusqu’au")}<input name="expires_at" type="datetime-local" /></label>}
    </fieldset>
    {!offer && <label className="sales-check"><input name="survey" type="checkbox" />{t("Onder voorbehoud van keuring", "Subject to survey", "Vorbehaltlich Gutachten", "Sous réserve d’expertise")}</label>}
    <FieldErrors failure={failure} />
    <div className="sales-offer-actions"><Link className="ns-button" href={`/${locale}/dashboard/sales/bids${offer ? "/" + offer.id : "?case=" + encodeURIComponent(deal.id)}`}>{t("Annuleren", "Cancel", "Abbrechen", "Annuler")}</Link><button type="submit" className="ns-primary" disabled={busy}>{busy ? t("Opslaan…", "Saving…", "Speichern…", "Enregistrement…") : t("Bevestigen", "Confirm", "Bestätigen", "Confirmer")}</button></div>
  </form>;
}
