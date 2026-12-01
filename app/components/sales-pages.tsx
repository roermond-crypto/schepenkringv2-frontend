"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSectionRouter as useRouter } from "./parent-section";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Banknote, ChevronRight, Inbox, Plus, Scale, Search } from "lucide-react";
import { api, ApiError } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { cents, OfferCard, OffersList, offerActions, offerStages, useLatestOffers, type Deal, type Offer } from "./deal-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { FieldErrors } from "./task-pages";
import { refreshDashboard } from "./dashboard-refresh";
import { SalesSummary, OfferHistory } from "./sales-insights";
import { PageActions } from "./workspace-page-heading";
import { EmptyState, Skeleton, StatusBadge, YachtThumb, statusTone } from "./ui";
import { caseStages, money, nextAction, relativeTime, useYachtCards, yachtTitle } from "./sales-context";
import { translate, type Locale } from "../i18n";
import { term } from "../i18n-terms";
import "../sales.css";

const useT = (locale: Locale) => (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });

/** Offers ("Biedingen"): every dossier with its latest offer, then the offers of one dossier. */
export function SalesBids({ parts, locale }: { parts: string[]; locale: Locale }) {
  const t = useT(locale);
  const { account, scopeQuery } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const [cursor, setCursor] = useState<string | null>(null), [stage, setStage] = useState(""), [search, setSearch] = useState("");
  const query = new URLSearchParams(scopeQuery); query.set("limit", "50"); if (cursor) query.set("cursor", cursor); if (stage) query.set("stage", stage);
  if (["location", "organization"].includes(account.active_context.scope_type) && account.active_context.scope_id) query.set(account.active_context.scope_type + "_id", account.active_context.scope_id);
  const canView = account.capabilities.includes("offers.view");
  const caseId = params.get("case");
  const cases = useApi<Deal[]>(canView && !caseId ? "/cases?" + query : null);
  const record = useApi<Deal>(caseId ? "/cases/" + encodeURIComponent(caseId) : null);
  const offers = useApi<Offer[]>(caseId && canView ? "/cases/" + encodeURIComponent(caseId) + "/offers" : null);
  const list = cases.result?.data ?? [];
  const latest = useLatestOffers(list.filter(deal => offerStages.includes(deal.stage)).map(deal => deal.id), canView && !caseId);
  const card = useYachtCards(caseId && record.result ? [record.result.data] : list);
  const base = `/${locale}/dashboard/sales/bids`;
  const scope = caseId ? "?case=" + encodeURIComponent(caseId) : "";
  if (!canView) return <EmptyState icon={<Banknote size={22} />} title={t("Geen toegang tot biedingen", "No access to offers", "Kein Zugriff auf Angebote", "Pas d’accès aux offres")}>{t("Vraag je beheerder om toegang in deze context.", "Ask your administrator for access in this context.", "Bitten Sie Ihren Administrator um Zugriff.", "Demandez l’accès à votre administrateur.")}</EmptyState>;

  if (!caseId) {
    const needle = search.trim().toLowerCase();
    // Deep links from the overview: ?status=pending (any open offer) or ?status=proposed, and ?yacht_id=.
    const statusFilter = params.get("status"), yachtFilter = params.get("yacht_id");
    const statusMatch = (deal: Deal) => !statusFilter || (statusFilter === "pending" ? ["proposed", "submitted", "countered"].includes(latest[deal.id]?.status ?? "") : latest[deal.id]?.status === statusFilter);
    const rows = list.filter(deal => (!yachtFilter || deal.yacht_id === yachtFilter) && statusMatch(deal)).filter(deal => !needle || [yachtTitle(card(deal)), deal.id].join(" ").toLowerCase().includes(needle))
      .sort((a, b) => Number(Boolean(latest[b.id])) - Number(Boolean(latest[a.id])) || (b.last_activity_at ?? "").localeCompare(a.last_activity_at ?? ""));
    return <div className="sales-bids">
      <section className="sales-surface">
        <div className="sales-toolbar">
          <label className="sales-search"><Search size={16} aria-hidden="true" /><span className="sr-only">{t("Zoeken", "Search", "Suchen", "Rechercher")}</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Zoek op jacht of dossier…", "Search yacht or dossier…", "Yacht oder Dossier suchen…", "Rechercher un yacht ou un dossier…")} /></label>
          <Select aria-label={t("Fase", "Stage", "Phase", "Étape")} value={stage} onChange={event => { setStage(event.target.value); setCursor(null); }}><option value="">{t("Alle fasen", "All stages", "Alle Phasen", "Toutes les étapes")}</option>{caseStages.map(value => <option key={value} value={value}>{term(locale, "caseStage", value)}</option>)}</Select>
          {(statusFilter || yachtFilter) && <Link className="sales-filter-chip" href={base}>{statusFilter ? t("Alleen open biedingen", "Open offers only", "Nur offene Angebote", "Offres ouvertes uniquement") : t("Eén jacht", "One yacht", "Eine Yacht", "Un yacht")} ×</Link>}
        </div>
        <ApiState error={cases.error} retry={cases.reload}>{!cases.result ? <Skeleton rows={4} height={18} /> : !rows.length ? <EmptyState icon={<Inbox size={22} />} title={t("Geen dossiers gevonden", "No dossiers found", "Keine Dossiers gefunden", "Aucun dossier trouvé")}>{t("Biedingen verschijnen hier zodra een koper een bod doet.", "Offers appear here as soon as a buyer makes one.", "Angebote erscheinen hier, sobald ein Käufer eines abgibt.", "Les offres apparaissent ici dès qu’un acheteur en fait une.")}</EmptyState> :
          <div className="sales-table" role="table" aria-label={t("Biedingen per dossier", "Offers per dossier", "Angebote pro Dossier", "Offres par dossier")}>
            <div className="sales-row sales-row-head sales-bid-row" role="row">{[t("Jacht", "Yacht", "Yacht", "Yacht"), t("Laatste bod", "Latest offer", "Letztes Angebot", "Dernière offre"), t("Vraagprijs", "Asking price", "Preisvorstellung", "Prix demandé"), t("Verschil", "Difference", "Differenz", "Écart"), t("Volgende stap", "Next action", "Nächster Schritt", "Prochaine étape"), ""].map((label, index) => <span role="columnheader" key={index}>{label}</span>)}</div>
            {rows.map(deal => { const info = card(deal), offer = latest[deal.id], asking = info?.listing?.asking_price_minor; const gap = offer && asking ? Math.round(((offer.amount_minor - asking) / asking) * 1000) / 10 : null;
              return <button type="button" role="row" key={deal.id} className="sales-row sales-bid-row" onClick={() => router.push(base + "?case=" + encodeURIComponent(deal.id))}>
                <span role="cell" className="sales-yacht"><YachtThumb src={info?.photo} size={40} /><span><strong>{yachtTitle(info, t("Jacht", "Yacht", "Yacht", "Yacht"))}</strong><small className="sales-id">#{deal.id.slice(-8)} · {term(locale, "caseStage", deal.stage)}</small></span></span>
                <span role="cell" className="sales-money">{offer ? <><strong>{money(offer.amount_minor, offer.currency, locale)}</strong><StatusBadge tone={statusTone(offer.status)}>{term(locale, "status", offer.status)}</StatusBadge></> : <small>{t("Nog geen bod", "No offer yet", "Noch kein Angebot", "Pas encore d’offre")}</small>}</span>
                <span role="cell" className="sales-money">{money(asking, info?.listing?.currency ?? "EUR", locale)}</span>
                <span role="cell" className="sales-gap" data-negative={gap !== null && gap < 0 || undefined}>{gap === null ? "—" : (gap > 0 ? "+" : "") + gap.toLocaleString(locale) + "%"}</span>
                <span role="cell" className="sales-next">{nextAction(deal.stage, locale)}</span>
                <span role="cell" className="sales-when">{relativeTime(offer?.created_at ?? deal.last_activity_at, locale)}<ChevronRight size={15} aria-hidden="true" /></span>
              </button>; })}
          </div>}
          {cases.result && (cases.result.meta?.prev_cursor || cases.result.meta?.next_cursor) && <div className="sales-pager"><button type="button" disabled={!cases.result.meta?.prev_cursor} onClick={() => setCursor(cases.result?.meta?.prev_cursor ?? null)}>{t("Vorige", "Previous", "Zurück", "Précédent")}</button><button type="button" disabled={!cases.result.meta?.next_cursor} onClick={() => setCursor(cases.result?.meta?.next_cursor ?? null)}>{t("Volgende", "Next", "Weiter", "Suivant")}</button></div>}
        </ApiState>
      </section>
    </div>;
  }

  const deal = record.result?.data;
  const info = deal ? card(deal) : undefined;
  const selected = offers.result?.data.find(offer => offer.id === parts[0]);
  return <div className="sales-bids">
    {params.get("saved") === "1" && <p className="sales-success" role="status">{t("Bod opgeslagen.", "Offer saved.", "Angebot gespeichert.", "Offre enregistrée.")}</p>}
    <PageActions><Link className="ns-button" href={base}><ArrowLeft size={17} />{t("Alle biedingen", "All offers", "Alle Angebote", "Toutes les offres")}</Link>{deal && <Link className="ns-button" href={`/${locale}/dashboard/sales/dossiers/${deal.id}`}>{t("Open dossier", "Open dossier", "Dossier öffnen", "Ouvrir le dossier")}</Link>}{account.capabilities.includes("offers.submit") && !parts.length && <Link className="ns-button ns-primary" href={base + "/new" + scope}><Plus size={17} />{t("Nieuw bod", "New offer", "Neues Angebot", "Nouvelle offre")}</Link>}</PageActions>
    <ApiState error={record.error ?? offers.error} retry={() => { record.reload(); offers.reload(); }}>{!deal || !offers.result ? <Skeleton rows={5} height={18} /> : <>
      <header className="ui-card sales-bid-head"><YachtThumb src={info?.photo} size={64} rounded={12} /><div><p className="sales-eyebrow">{t("Biedingen", "Offers", "Angebote", "Offres")} <span className="sales-id">#{deal.id.slice(-8)}</span></p><h2>{yachtTitle(info, t("Jacht", "Yacht", "Yacht", "Yacht"))}</h2><p className="sales-muted">{t("Vraagprijs", "Asking price", "Preisvorstellung", "Prix demandé")} {money(info?.listing?.asking_price_minor, info?.listing?.currency ?? "EUR", locale)} · {nextAction(deal.stage, locale)}</p></div><StatusBadge tone={statusTone(deal.stage)}>{term(locale, "caseStage", deal.stage)}</StatusBadge></header>
      <SalesSummary offers={offers.result.data} locale={locale} />
      {parts[0] === "new" ? account.capabilities.includes("offers.submit") ? <OfferForm locale={locale} deal={deal} saved={offer => router.push(base + "/" + offer.id + scope + "&saved=1")} /> : <p className="sales-alert" role="alert">{t("Geen toestemming om een bod te doen.", "No permission to submit offers.", "Keine Berechtigung, Angebote abzugeben.", "Pas d’autorisation pour soumettre une offre.")}</p>
        : parts[0] ? selected ? <div className="sales-detail-grid"><div className="sales-detail-main">{parts[1] === "edit" ? <OfferForm key={selected.id + ":" + selected.version} locale={locale} deal={deal} offer={selected} saved={offer => router.push(base + "/" + offer.id + scope + "&saved=1")} /> : <SelectedOffer deal={deal} offer={selected} locale={locale} reload={offers.reload} />}</div><OfferHistory key={selected.version} offer={selected} locale={locale} /></div>
          : <p className="sales-alert" role="alert">{t("Bod niet gevonden in dit dossier.", "Offer not found in this dossier.", "Angebot in diesem Dossier nicht gefunden.", "Offre introuvable dans ce dossier.")}</p>
        : <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><Scale size={17} /></span><div className="ui-card-titles"><h2>{t("Onderhandeling", "Negotiation", "Verhandlung", "Négociation")}</h2><p>{t("Beoordeel, accepteer of doe een tegenbod. Elke stap blijft bewaard.", "Review, accept or counter. Every step is kept.", "Prüfen, annehmen oder Gegenangebot machen. Jeder Schritt bleibt erhalten.", "Examinez, acceptez ou faites une contre-offre. Chaque étape est conservée.")}</p></div></header><div className="ui-card-body"><OffersList deal={deal} locale={locale} reload={() => { record.reload(); offers.reload(); }} /></div></section>}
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
    <div className="sales-offer-actions"><Link className="ns-button" href={`/${locale}/dashboard/sales/bids${offer ? "/" + offer.id : ""}?case=${encodeURIComponent(deal.id)}`}>{t("Annuleren", "Cancel", "Abbrechen", "Annuler")}</Link><button type="submit" className="ns-primary" disabled={busy}>{busy ? t("Opslaan…", "Saving…", "Speichern…", "Enregistrement…") : t("Bevestigen", "Confirm", "Bestätigen", "Confirmer")}</button></div>
  </form>;
}
