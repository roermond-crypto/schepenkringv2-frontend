"use client";

import { useState, type FormEvent } from "react";
import { mutation, api } from "../api-client";
import { translate, type Locale } from "../i18n";
import { term } from "../i18n-terms";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { Select } from "./ui-select";
import { useUnsavedChanges } from "./unsaved-changes";
import { useYachtAction, YachtActionState } from "./yacht-actions";

type Option = {key: string; label_i18n: Partial<Record<Locale, string>>};
type EditorOptions = {makes: string[]; models: string[]; brokers: {id: number; name: string; location_id: string | null}[]; offices: {id: string; name: string}[];
  fields: Partial<Record<"sale_class" | "advert_type" | "boat_category", {options: Option[]}>>; sailing_categories: string[]};
type Attribute = {field_key: string; repeat_instance_key: string | null; value: unknown};
type Attributes = {schema_version_id: string | null; yacht_version: number; schema: {fields: {key: string}[]} | null; values: Attribute[]};
type Assignment = {id: string; user_id: number; capacity: string; status: string};
export type StepOneYacht = {id: string; version: number; make: string; model: string; name: string | null; vessel_type: string; location_id: string | null; organization_id: string | null};
type Values = {internal_name: string; make: string; model: string; name: string; sale_class: string; boat_category: string; advert_type: string; broker: string; location_id: string};

const ATTRIBUTE_KEYS = ["internal_name", "sale_class", "advert_type", "boat_category"] as const;
/** Source 1.7 "Status" values and the canonical listing statuses they map to; the listing workflow owns the change. */
const STATUS_17: [string, Record<Locale, string>][] = [
  ["draft", {nl: "Concept", en: "Draft", de: "Entwurf", fr: "Brouillon"}], ["published", {nl: "Te koop", en: "For sale", de: "Zu verkaufen", fr: "À vendre"}],
  ["reserved", {nl: "Onder bod / optie", en: "Under offer", de: "Reserviert", fr: "Sous offre"}], ["sold", {nl: "Verkocht", en: "Sold", de: "Verkauft", fr: "Vendu"}],
  ["archived", {nl: "Ingetrokken", en: "Withdrawn", de: "Zurückgezogen", fr: "Retiré"}],
];

/** Canonical vessel_type for a NautiX BoatType option key (sail_* → sailing, power_* → motor), so the sail groups follow Step 1. */
export function vesselTypeForCategory(category: string, sailing: string[]): string | null {
  if (!category) return null;
  if (category.endsWith("catamaran")) return "catamaran";
  if (category === "inflatable_rib") return "rib";
  if (category === "small_dinghy") return "tender";
  if (category === "power_houseboat" || category === "power_narrow") return "barge";
  if (sailing.includes(category)) return "sailing_yacht";
  return category.startsWith("power_") ? "motor_yacht" : "other";
}

/**
 * Broker editor Step 1: exactly ten fields in the YachtShift order. Make/model/name/office live on the yacht record,
 * the internal name, new/used, type and category on the dossier attributes, the broker as a yacht assignment and the
 * status on the listing. The internal name is a private dossier field and never appears on public pages or feeds.
 */
export function YachtStepOne({locale, item, listingStatus, onSaved}: {locale: Locale; item?: StepOneYacht; listingStatus?: string | null; onSaved: (id: string) => void}) {
  const t = (nl: string, en: string, de: string, fr: string) => translate(locale, {nl, en, de, fr});
  const {account} = useSession();
  const action = useYachtAction();
  const organization = item?.organization_id ?? account.active_organization?.id ?? null;
  const attributes = useApi<Attributes>(item ? "/yachts/" + encodeURIComponent(item.id) + "/attributes" : null);
  const assignments = useApi<Assignment[]>(item ? "/yachts/" + encodeURIComponent(item.id) + "/assignments" : null);
  const stored = (key: string) => {
    const value = attributes.result?.data.values.find(row => row.field_key === key && !row.repeat_instance_key)?.value;
    return typeof value === "string" ? value : "";
  };
  const currentBroker = assignments.result?.data.find(row => row.capacity === "broker" && row.status === "active");
  const initial: Values = {internal_name: stored("internal_name"), make: item?.make ?? "", model: item?.model ?? "", name: item?.name ?? "", sale_class: stored("sale_class"),
    advert_type: stored("advert_type") || (item ? "" : "boat"), boat_category: stored("boat_category"), broker: currentBroker ? String(currentBroker.user_id) : "",
    location_id: item?.location_id ?? (account.active_context.scope_type === "location" ? account.active_location?.id ?? "" : "")};
  const [edits, setEdits] = useState<Partial<Values>>({});
  const values = {...initial, ...edits};
  const dirty = Object.keys(edits).length > 0;
  useUnsavedChanges(dirty, locale);
  const query = new URLSearchParams();
  if (organization) query.set("organization_id", organization);
  if (values.make.trim()) query.set("make", values.make.trim());
  const options = useApi<EditorOptions>("/yachts/editor-options" + (query.size ? "?" + query : ""));
  const data = options.result?.data;
  const set = (key: keyof Values, value: string) => setEdits(previous => ({...previous, [key]: value}));
  const label = (option: Option) => option.label_i18n[locale] ?? option.label_i18n.nl ?? option.key;
  const select = (key: "sale_class" | "advert_type" | "boat_category", title: string, required = false) =>
    <label><span className="ns-label">{title}{required && <span className="ns-req" aria-hidden="true">*</span>}</span>
      <Select name={key} value={values[key]} required={required} onChange={event => set(key, event.target.value)}>
        <option value="">—</option>
        {(data?.fields[key]?.options ?? []).map(option => <option key={option.key} value={option.key}>{label(option)}</option>)}
      </Select></label>;

  const canAssign = account.capabilities.includes("yachts.approve");
  const brokers = (data?.brokers ?? []).filter(broker => !values.location_id || !broker.location_id || broker.location_id === values.location_id);
  const brokerName = (id: string) => (data?.brokers ?? []).find(broker => String(broker.id) === id)?.name;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    await action.run(async () => {
      const vesselType = vesselTypeForCategory(values.boat_category, data?.sailing_categories ?? []);
      const core = {make: values.make.trim(), model: values.model.trim(), name: values.name.trim() || null, location_id: values.location_id || null,
        ...(vesselType ? {vessel_type: vesselType} : item ? {} : {vessel_type: "other"})};
      const brokerChanged = canAssign && !!values.broker && values.broker !== initial.broker;
      if (brokerChanged && !brokers.some(broker => String(broker.id) === values.broker)) throw new Error(t("Kies een makelaar van dit kantoor.", "Choose a broker from this office.", "Wählen Sie einen Makler dieses Büros.", "Choisissez un courtier de ce bureau."));
      const reason = t("Makelaar gekozen in stap 1", "Broker chosen in step 1", "Makler in Schritt 1 gewählt", "Courtier choisi à l’étape 1");
      let version = item?.version;
      // Existing yacht: change the broker first, so a refused assignment cannot leave the other Step 1 fields half-saved.
      if (item && brokerChanged) {
        const path = "/yachts/" + encodeURIComponent(item.id);
        await mutation(path + "/assignments", "POST", {user_id: Number(values.broker), capacity: "broker", reason});
        if (currentBroker) await mutation(path + "/assignments/" + encodeURIComponent(currentBroker.id) + "/revoke", "POST", {reason});
        version = (await api<StepOneYacht>(path)).data.version;
      }
      const {data: yacht} = await mutation<StepOneYacht>(item ? "/yachts/" + encodeURIComponent(item.id) : "/yachts", item ? "PATCH" : "POST", core, version);
      const path = "/yachts/" + encodeURIComponent(yacht.id);
      const {data: dossier} = await api<Attributes>(path + "/attributes");
      const known = new Set(dossier.schema?.fields.map(field => field.key));
      const changed = ATTRIBUTE_KEYS.filter(key => known.has(key) && (!item || values[key] !== initial[key]));
      if (dossier.schema_version_id && changed.length) {
        await mutation(path + "/attributes", "PATCH", {schema_version_id: dossier.schema_version_id, expected_version: yacht.version,
          values: changed.map(key => ({field_key: key, repeat_instance_key: null, value: values[key] || null, source_type: "broker_reported"}))});
      }
      // New yacht: the broker can only be assigned once the record exists; it was validated against the company's brokers above.
      if (!item && brokerChanged) await mutation(path + "/assignments", "POST", {user_id: Number(values.broker), capacity: "broker", reason});
      setEdits({});
      attributes.reload(); assignments.reload();
      onSaved(yacht.id);
    });
  }

  return <form className="ns-yacht-form" onSubmit={save} noValidate={false}>
    <ApiState error={options.error ?? attributes.error} retry={() => {options.reload(); attributes.reload();}}>
      <fieldset className="ns-field-section" disabled={action.busy}>
        <legend>{t("Stap 1 · Advertentie", "Step 1 · Listing", "Schritt 1 · Inserat", "Étape 1 · Annonce")}</legend>
        <p className="ns-section-description">{t("De tien basisvelden van de advertentie. De interne naam is alleen voor kantoorgebruik en wordt nooit gepubliceerd.", "The ten basic listing fields. The internal name is for office use only and is never published.", "Die zehn Grundfelder des Inserats. Der interne Name ist nur für das Büro und wird nie veröffentlicht.", "Les dix champs de base de l’annonce. Le nom interne est réservé au bureau et n’est jamais publié.")}</p>
        <div className="ns-form-grid">
          <label><span className="ns-label">{t("Naam advertentie (intern gebruik)", "Listing name (internal use)", "Inseratsname (intern)", "Nom de l’annonce (usage interne)")}</span>
            <input name="internal_name" maxLength={200} value={values.internal_name} onChange={event => set("internal_name", event.target.value)} /></label>
          <label><span className="ns-label">{t("Merk", "Make", "Marke", "Marque")}<span className="ns-req" aria-hidden="true">*</span></span>
            <input name="make" list="ns-step1-makes" required maxLength={120} autoComplete="off" value={values.make} onChange={event => {set("make", event.target.value);}} />
            <datalist id="ns-step1-makes">{data?.makes.map(make => <option key={make} value={make} />)}</datalist></label>
          <label><span className="ns-label">{t("Model", "Model", "Modell", "Modèle")}<span className="ns-req" aria-hidden="true">*</span></span>
            <input name="model" list="ns-step1-models" required maxLength={120} autoComplete="off" value={values.model} onChange={event => set("model", event.target.value)} />
            <datalist id="ns-step1-models">{data?.models.map(model => <option key={model} value={model} />)}</datalist></label>
          <label><span className="ns-label">{t("Scheepsnaam", "Boat name", "Bootsname", "Nom du bateau")}</span>
            <input name="name" maxLength={160} value={values.name} onChange={event => set("name", event.target.value)} /></label>
          {select("sale_class", t("Nieuw of gebruikt", "New or used", "Neu oder gebraucht", "Neuf ou occasion"))}
          <label><span className="ns-label">{t("Status", "Status", "Status", "Statut")}</span>
            <Select name="listing_status" value={listingStatus ?? "draft"} disabled onChange={() => {}}>
              {STATUS_17.map(([key, names]) => <option key={key} value={key}>{names[locale]}</option>)}
              {listingStatus && !STATUS_17.some(([key]) => key === listingStatus) && <option value={listingStatus}>{term(locale, "listingStatus", listingStatus)}</option>}
            </Select>
            <small>{t("Wijzigt via Publicatie & feeds.", "Changes through Publication & feeds.", "Änderung über Veröffentlichung & Feeds.", "Se modifie via Publication & flux.")}</small></label>
          {select("advert_type", t("Type", "Type", "Typ", "Type"))}
          {select("boat_category", t("Categorie", "Category", "Kategorie", "Catégorie"))}
          <label><span className="ns-label">{t("Makelaar", "Broker", "Makler", "Courtier")}</span>
            {canAssign ? <Select name="broker" value={values.broker} onChange={event => set("broker", event.target.value)}>
              <option value="">—</option>
              {brokers.map(broker => <option key={broker.id} value={String(broker.id)}>{broker.name}</option>)}
              {values.broker && !brokers.some(broker => String(broker.id) === values.broker) && <option value={values.broker}>{brokerName(values.broker) ?? t("Huidige makelaar", "Current broker", "Aktueller Makler", "Courtier actuel")}</option>}
            </Select> : <>
              <input name="broker" readOnly value={initial.broker ? brokerName(initial.broker) ?? t("Huidige makelaar", "Current broker", "Aktueller Makler", "Courtier actuel") : "—"} />
              <small>{t("Alleen een beheerder met goedkeuringsrecht kan de makelaar wijzigen.", "Only a manager with approval rights can change the broker.", "Nur ein Verwalter mit Freigaberecht kann den Makler ändern.", "Seul un responsable habilité à approuver peut changer le courtier.")}</small></>}</label>
          <label><span className="ns-label">{t("Kantoor", "Office", "Büro", "Bureau")}</span>
            <Select name="location_id" value={values.location_id} onChange={event => set("location_id", event.target.value)}>
              <option value="">—</option>
              {(data?.offices ?? []).map(office => <option key={office.id} value={office.id}>{office.name}</option>)}
            </Select></label>
        </div>
      </fieldset>
    </ApiState>
    <footer className="ns-form-footer" data-dirty={dirty}><span className="ns-save-state" aria-live="polite">{action.busy ? t("Opslaan…", "Saving…", "Speichern…", "Enregistrement…") : dirty ? t("Niet-opgeslagen wijzigingen", "Unsaved changes", "Nicht gespeicherte Änderungen", "Modifications non enregistrées") : t("Alle wijzigingen opgeslagen", "All changes saved", "Alle Änderungen gespeichert", "Toutes les modifications sont enregistrées")}</span>
      <div className="workspace-actions"><button type="submit" className="ns-primary" disabled={action.busy || (!!item && !dirty)}>{item ? t("Stap 1 opslaan", "Save step 1", "Schritt 1 speichern", "Enregistrer l’étape 1") : t("Jacht aanmaken", "Create yacht", "Yacht anlegen", "Créer le yacht")}</button></div>
    </footer>
    <YachtActionState quiet action={action} locale={locale} />
  </form>;
}
