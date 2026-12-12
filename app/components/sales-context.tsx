"use client";

/**
 * Track E: resolves the people and yacht behind sales cases and appointments so screens can show
 * "Sealord 34 — Dingo" with a photo instead of internal ids. Data comes from the existing
 * /yachts, /listings, /yachts/{id}/media and /users endpoints; results are cached per page load.
 */
import { useEffect, useState } from "react";
import { api } from "../api-client";
import { mediaPath } from "../cms";
import { useSession } from "./session-workspace";
import { loadYachtSummary } from "./yacht-cover";
import { translate, type Locale } from "../i18n";

export type YachtInfo = { id: string; make?: string | null; model?: string | null; name?: string | null; reference?: string | null; vessel_type?: string | null; build_year?: number | null; loa_cm?: number | null };
export type ListingInfo = { id: string; title?: string | null; asking_price_minor?: number | null; currency?: string | null; slug?: string | null; status?: string | null; location_public?: string | null };
type UserInfo = { id: string | number; display_name?: string | null; email?: string | null };

const cache = new Map<string, Promise<unknown>>();
let queue: Promise<unknown> = Promise.resolve();
/** Cached, serialised GET (one request in flight) so long lists stay under the API rate limit. */
function load<T>(path: string): Promise<T | null> {
  if (!cache.has(path)) {
    const run = queue.then(() => api<T>(path)).then(result => result.data as T).catch(() => { cache.delete(path); return null; });
    queue = run.catch(() => undefined);
    cache.set(path, run);
  }
  return cache.get(path) as Promise<T | null>;
}

/** Drops cached records (call after a save so the next render reloads them). */
export function forgetSalesRecord(path: string) { cache.delete(path); }

export type YachtCard = { yacht?: YachtInfo | null; listing?: ListingInfo | null; photo?: string };

/** Loads yacht, listing and cover photo for every distinct yacht/listing id. */
export function useYachtCards(refs: { yacht_id?: string | null; listing_id?: string | null }[]) {
  const { account } = useSession();
  const canYachts = account.capabilities.includes("yachts.view");
  const key = Array.from(new Set(refs.map(ref => `${ref.yacht_id ?? ""}|${ref.listing_id ?? ""}`))).sort().join(",");
  const [cards, setCards] = useState<Record<string, YachtCard>>({});
  useEffect(() => {
    let live = true;
    const pairs = key ? key.split(",").map(pair => pair.split("|")) : [];
    Promise.all(pairs.map(async ([yachtId, listingId]) => {
      // Yacht name + cover come from Track C's shared, rate-limit-safe cache (yacht-cover.tsx).
      const [summary, listing] = await Promise.all([
        yachtId && canYachts ? loadYachtSummary(yachtId) : null,
        listingId ? load<ListingInfo>("/listings/" + encodeURIComponent(listingId)) : null,
      ]);
      const yacht: YachtInfo | null = summary ? { id: summary.id, make: summary.make, model: summary.model, name: summary.name && summary.name !== [summary.make, summary.model].filter(Boolean).join(" ") ? summary.name : null, reference: summary.reference, build_year: summary.build_year, loa_cm: summary.loa_cm } : null;
      return [`${yachtId}|${listingId}`, { yacht, listing, photo: summary?.cover ? mediaPath(summary.cover) ?? summary.cover : undefined }] as const;
    })).then(entries => { if (live) setCards(Object.fromEntries(entries)); });
    return () => { live = false; };
  }, [key, canYachts]);
  return (ref: { yacht_id?: string | null; listing_id?: string | null }) => cards[`${ref.yacht_id ?? ""}|${ref.listing_id ?? ""}`];
}

/** Display names for user ids. The signed-in user is always known; others need users.view. */
export function usePeople(ids: (string | number | null | undefined)[]) {
  const { account } = useSession();
  // Without users.view the staff directory is off limits (for a buyer the API even answers MFA_REQUIRED, which would
  // bounce the whole page to the authenticator screen), so only the signed-in user's own name is known.
  const canUsers = account.capabilities.includes("users.view");
  const key = canUsers ? Array.from(new Set(ids.filter(id => id !== null && id !== undefined && String(id) !== String(account.id)).map(String))).sort().join(",") : "";
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    const list = key ? key.split(",") : [];
    Promise.all(list.map(async id => [id, (await load<UserInfo>("/users/" + encodeURIComponent(id)))?.display_name ?? ""] as const))
      .then(entries => { if (live) setNames(Object.fromEntries(entries.filter(([, name]) => name))); });
    return () => { live = false; };
  }, [key]);
  return (id: string | number | null | undefined) => id === null || id === undefined ? undefined : String(id) === String(account.id) ? account.display_name : names[String(id)];
}

/** "Sealord 34 — Dingo", falling back to the listing title. */
export function yachtTitle(card: YachtCard | undefined, fallback = "") {
  const yacht = card?.yacht;
  const model = [yacht?.make, yacht?.model].filter(Boolean).join(" ");
  if (model && yacht?.name) return `${model} — ${yacht.name}`;
  return model || yacht?.name || card?.listing?.title || fallback;
}

export function money(minor: number | null | undefined, currency = "EUR", locale: Locale) {
  if (minor === null || minor === undefined) return "—";
  return new Intl.NumberFormat(locale === "en" ? "en-GB" : locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "nl-NL", { style: "currency", currency, maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
}

export function relativeTime(value: string | null | undefined, locale: Locale) {
  if (!value) return "—";
  const diff = (Date.parse(value) - Date.now()) / 1000;
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, seconds] of units) if (Math.abs(diff) >= seconds) return format.format(Math.round(diff / seconds), unit);
  return translate(locale, { nl: "zojuist", en: "just now", de: "gerade eben", fr: "à l’instant" });
}

/** Ordered sales stages, matching the Laravel transition rules. */
export const caseStages = ["new", "qualified", "viewing_requested", "viewed", "offer_pending", "negotiating", "agreed", "contract_pending", "completed", "closed_lost"] as const;

/** What the broker should do next for a stage (shown on cards and the dossier header). */
export function nextAction(stage: string, locale: Locale) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, { nl, en, de, fr });
  switch (stage) {
    case "new": return t("Aanvraag beoordelen", "Review the enquiry", "Anfrage prüfen", "Examiner la demande");
    case "qualified": return t("Bezichtiging voorstellen", "Propose a viewing", "Besichtigung vorschlagen", "Proposer une visite");
    case "viewing_requested": return t("Bezichtiging bevestigen", "Confirm the viewing", "Besichtigung bestätigen", "Confirmer la visite");
    case "viewed": return t("Koper opvolgen na bezichtiging", "Follow up with the buyer", "Käufer nach Besichtigung nachfassen", "Relancer l’acheteur après la visite");
    case "offer_pending": return t("Bod beoordelen", "Review the offer", "Angebot prüfen", "Examiner l’offre");
    case "negotiating": return t("Reactie op tegenbod opvolgen", "Await or follow up the response", "Antwort auf Gegenangebot nachverfolgen", "Suivre la réponse à la contre-offre");
    case "agreed": return t("Contractstappen voorbereiden", "Prepare the contract steps", "Vertragsschritte vorbereiten", "Préparer les étapes du contrat");
    case "contract_pending": return t("Ontbrekende handtekeningen opvolgen", "Follow up missing signatures", "Fehlende Unterschriften nachverfolgen", "Relancer les signatures manquantes");
    case "completed": return t("Overdracht afgerond", "Handover completed", "Übergabe abgeschlossen", "Remise terminée");
    case "closed_lost": return t("Geen actie", "No action", "Keine Aktion", "Aucune action");
    default: return "—";
  }
}

/** Visual tint per stage, used by Kanban columns and the stage stepper. */
export const stageTint: Record<string, string> = {
  new: "sky", qualified: "violet", viewing_requested: "amber", viewed: "amber", offer_pending: "rose",
  negotiating: "rose", agreed: "emerald", contract_pending: "emerald", completed: "emerald", closed_lost: "neutral",
};
