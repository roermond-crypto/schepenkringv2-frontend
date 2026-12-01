"use client";

import { Banknote, CheckCircle2, Handshake, History, Repeat } from "lucide-react";
import { ApiState, useApi } from "./api-state";
import { ValueChart } from "./workspace-insights";
import { KpiTile, Skeleton } from "./ui";
import type { Offer } from "./deal-workspace";
import { money } from "./sales-context";
import { term } from "../i18n-terms";
import { translate, type Locale } from "../i18n";

const useT = (locale: Locale) => (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
const isOpen = (offer: Offer) => ["proposed", "submitted", "countered"].includes(offer.status) && (!offer.expires_at || Date.parse(offer.expires_at) > Date.now());

export function SalesSummary({ offers, locale }: { offers: Offer[]; locale: Locale }) {
  const t = useT(locale);
  return <div className="sales-kpis">
    <KpiTile icon={<Banknote size={17} />} tone="sky" label={t("Biedingen in dossier", "Offers in this dossier", "Angebote im Dossier", "Offres du dossier")} value={offers.length} hint={t("Alle gekoppelde biedingen", "All linked offers", "Alle verknüpften Angebote", "Toutes les offres liées")} />
    <KpiTile icon={<Handshake size={17} />} tone="rose" label={t("Open biedingen", "Open offers", "Offene Angebote", "Offres ouvertes")} value={offers.filter(isOpen).length} hint={t("Voorstel, ingediend of tegenbod", "Proposed, submitted or countered", "Vorgeschlagen, eingereicht oder Gegenangebot", "Proposées, soumises ou contre-offres")} />
    <KpiTile icon={<CheckCircle2 size={17} />} tone="emerald" label={t("Geaccepteerd", "Accepted", "Angenommen", "Acceptées")} value={offers.filter(offer => offer.status === "accepted").length} hint={t("Overeenstemming bereikt", "Agreement reached", "Einigung erzielt", "Accord trouvé")} />
    <KpiTile icon={<Repeat size={17} />} tone="violet" label={t("Tegenbiedingen", "Counteroffers", "Gegenangebote", "Contre-offres")} value={offers.filter(offer => offer.status === "countered").length} hint={t("Onderhandeling loopt", "Negotiation in progress", "Verhandlung läuft", "Négociation en cours")} />
  </div>;
}

type Revision = { revision: number; action: string; amount_minor: number; currency: string; occurred_at: string };

export function OfferFacts({ offer, locale }: { offer: Offer; locale: Locale }) {
  const t = useT(locale);
  return <section className="ui-card"><div className="ui-card-body"><dl className="sales-hero-facts">
    <div><dt>{t("Geboden bedrag", "Offer amount", "Angebotsbetrag", "Montant de l’offre")}</dt><dd>{money(offer.amount_minor, offer.currency, locale)}</dd></div>
    <div><dt>{t("Geldig tot", "Valid until", "Gültig bis", "Valable jusqu’au")}</dt><dd>{offer.expires_at ? new Date(offer.expires_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : "—"}</dd></div>
    <div><dt>{t("Versie", "Version", "Version", "Version")}</dt><dd>{offer.version}</dd></div>
  </dl></div></section>;
}

export function OfferHistory({ offer, locale }: { offer: Offer; locale: Locale }) {
  const t = useT(locale);
  const state = useApi<Revision[]>("/offers/" + encodeURIComponent(offer.id) + "/versions");
  const rows = state.result?.data.slice().sort((a, b) => a.revision - b.revision);
  const currencies = new Set(rows?.map(row => row.currency));
  return <aside className="sales-detail-side">
    <section className="ui-card"><header className="ui-card-head"><span className="ui-card-icon" aria-hidden="true"><History size={17} /></span><div className="ui-card-titles"><h2>{t("Onderhandelingshistorie", "Negotiation history", "Verhandlungsverlauf", "Historique de négociation")}</h2><p>{t("Vastgelegde stappen", "Recorded steps", "Erfasste Schritte", "Étapes enregistrées")}</p></div></header>
      <div className="ui-card-body"><ApiState error={state.error} retry={state.reload}>{!rows ? <Skeleton rows={3} /> : rows.length ? <ol className="sales-timeline">{rows.slice().reverse().map(row => <li key={row.revision}><span className="sales-timeline-dot" aria-hidden="true" /><div><strong>{term(locale, "offerAction", row.action)}</strong> · {money(row.amount_minor, row.currency, locale)}<small>{new Date(row.occurred_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</small></div></li>)}</ol> : <p className="sales-muted">{t("Nog geen revisies beschikbaar.", "No revisions yet.", "Noch keine Revisionen.", "Pas encore de révision.")}</p>}</ApiState></div></section>
    {rows && rows.length > 1 && currencies.size === 1 && <section className="ui-card"><header className="ui-card-head"><div className="ui-card-titles"><h2>{t("Bodontwikkeling", "Offer development", "Angebotsentwicklung", "Évolution de l’offre")}</h2><p>{rows[0].currency}</p></div></header><div className="ui-card-body"><ValueChart label={t("Bedrag per revisie", "Amount per revision", "Betrag pro Revision", "Montant par révision")} items={rows.map(row => ({ label: "v" + row.revision, value: row.amount_minor / 100 }))} format={value => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value)} /></div></section>}
  </aside>;
}
