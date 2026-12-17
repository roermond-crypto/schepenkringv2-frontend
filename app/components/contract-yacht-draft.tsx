"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api-client";
import { contractLabel, contractText, type Contract, type ContractDraftContext, type ContractLocale } from "../contracts";
import { useApi, ApiState } from "./api-state";
import { LookupSelect } from "./lookup-select";
import { useSession } from "./session-workspace";

type YachtOption = { id: string; reference?: string | null; make?: string | null; model?: string | null; name?: string | null; status?: string };
type YachtParty = { party_role: "seller" | "broker"; user_id: number; display_name: string; email_verified: boolean; kyc_status: string };
export type YachtDraftContext = {
  yacht: { id: string; version: number; location_id: string | null; status: string };
  templates: ContractDraftContext["templates"];
  parties: YachtParty[];
  open_contracts: { id: string; type: string; status: string }[];
  defaults: { template_version_id: string | null; locale: string | null; signers: { party_role: string; user_id: number; order: number }[] | null };
};

const yachtName = (yacht: YachtOption) => [yacht.name || [yacht.make, yacht.model].filter(Boolean).join(" ") || yacht.id.slice(-8), yacht.reference].filter(Boolean).join(" · ");

/**
 * Yacht-level agreements (brokerage mandate, marina agreement, other) drafted on the yacht itself, without a buyer case:
 * GET yachts/{yacht}/contracts/context supplies templates, verified seller/broker and the yacht version; the draft is
 * frozen by POST yachts/{yacht}/contracts. The server re-validates parties, template scope and KYC.
 */
export function ContractYachtDraft({ locale, yachtId, created }: { locale: ContractLocale; yachtId?: string; created: (id: string) => void }) {
  const t = (en: string, nl: string, de: string, fr: string) => contractText(locale, en, nl, de, fr);
  const { scopeQuery } = useSession();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [yacht, setYacht] = useState(yachtId ?? "");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const params = new URLSearchParams(scopeQuery);
  params.set("limit", "25");
  if (query) params.set("q", query);
  const yachts = useApi<YachtOption[]>(yachtId ? null : "/yachts?" + params);
  const context = useApi<YachtDraftContext>(yacht ? "/yachts/" + encodeURIComponent(yacht) + "/contracts/context" : null);
  const options = (yachts.result?.data ?? []).filter(option => option.status !== "archived");
  return <div className="contract-yacht-draft">
    {!yachtId && <div className="workspace-actions">
      <label>{t("Find yacht", "Jacht zoeken", "Yacht suchen", "Rechercher un yacht")}<input type="search" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} placeholder={t("Make, model or reference…", "Merk, model of referentie…", "Marke, Modell oder Referenz…", "Marque, modèle ou référence…")} /></label>
      <label>{t("Yacht", "Jacht", "Yacht", "Yacht")}<Select value={yacht} required onChange={event => setYacht(event.target.value)}>
        <option value="">{t("Choose a yacht", "Kies een jacht", "Yacht wählen", "Choisir un yacht")}</option>
        {yacht && !options.some(option => option.id === yacht) && <option value={yacht}>{t("Current selection", "Huidige keuze", "Aktuelle Auswahl", "Sélection actuelle")} · {yacht.slice(-8)}</option>}
        {options.map(option => <option key={option.id} value={option.id}>{yachtName(option)}</option>)}
      </Select></label>
    </div>}
    {yachts.error != null && <ApiState error={yachts.error} retry={yachts.reload} />}
    {yacht && <ApiState error={context.error} retry={context.reload}>{context.result && <YachtDraftForm key={context.result.data.yacht.id + ":" + context.result.data.yacht.version} context={context.result.data} locale={locale} created={created} reload={context.reload} />}</ApiState>}
  </div>;
}

function YachtDraftForm({ context, locale, created, reload }: { context: YachtDraftContext; locale: ContractLocale; created: (id: string) => void; reload: () => void }) {
  const t = (en: string, nl: string, de: string, fr: string) => contractText(locale, en, nl, de, fr);
  const [templateId, setTemplateId] = useState(context.defaults.template_version_id ?? "");
  const template = context.templates.find(item => item.template_version_id === templateId);
  const roles = template?.required_signer_roles ?? [];
  const initial = (role: string) => String(context.defaults.signers?.find(signer => signer.party_role === role)?.user_id ?? context.parties.find(party => party.party_role === role)?.user_id ?? "");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const signerFor = (role: string) => chosen[role] ?? initial(role);
  const [fault, setFault] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const keys = useRef(new Map<string, string>());
  const marina = template?.type === "marina_agreement";
  const [appointmentId, setAppointmentId] = useState("");
  const unsupported = roles.filter(role => role !== "seller" && role !== "broker" && !(marina && role === "marina"));
  const missing = roles.filter(role => !signerFor(role));
  const openSameType = template ? context.open_contracts.filter(contract => contract.type === template.type) : [];
  // Live appointments of this yacht (cancelled, declined and no-show visits cannot be bound).
  const appointments = useApi<{ id: string; status: string; appointment_type: string; starts_at: string }[]>(marina ? "/appointments?limit=100&yacht_id=" + encodeURIComponent(context.yacht.id) : null);
  const liveAppointments = (appointments.result?.data ?? []).filter(item => !["cancelled", "declined", "no_show"].includes(item.status));
  const appointmentValid = appointmentId === "" || liveAppointments.some(item => item.id === appointmentId);
  const ready = !!template && unsupported.length === 0 && missing.length === 0 && appointmentValid && context.yacht.status !== "archived";
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!template || !ready || busy) return;
    const body = { template_version_id: template.template_version_id, locale: template.locale, expected_yacht_version: context.yacht.version,
      signers: roles.map((role, index) => ({ party_role: role, user_id: Number(signerFor(role)), order: index + 1 })), ...(marina && appointmentId ? { appointment_id: appointmentId } : {}) };
    const identity = JSON.stringify(body);
    if (!keys.current.has(identity)) keys.current.set(identity, crypto.randomUUID());
    setBusy(true); setFault(undefined);
    try {
      const result = await api<Contract>("/yachts/" + encodeURIComponent(context.yacht.id) + "/contracts", { method: "POST", body, idempotencyKey: keys.current.get(identity) });
      created(result.data.id);
    } catch (error) { setFault(error); } finally { setBusy(false); }
  }
  return <form className="contract-editor" onSubmit={submit}>
    <p>{t("Yacht agreements (brokerage mandate, marina agreement) are signed by the yacht’s verified owner and its assigned broker. The seller needs approved KYC.", "Jachtovereenkomsten (bemiddelingsopdracht, jachthavenovereenkomst) worden getekend door de geverifieerde eigenaar van het jacht en de toegewezen makelaar. De verkoper heeft een goedgekeurde KYC nodig.", "Yachtverträge (Maklerauftrag, Hafenvertrag) werden vom verifizierten Eigentümer der Yacht und dem zugewiesenen Makler unterzeichnet. Der Verkäufer benötigt ein genehmigtes KYC.", "Les contrats du yacht (mandat de vente, contrat de port de plaisance) sont signés par le propriétaire vérifié du yacht et le courtier attribué. Le vendeur doit avoir un KYC approuvé.")}</p>
    <label>{t("Published template", "Gepubliceerd sjabloon", "Veröffentlichte Vorlage", "Modèle publié")}<Select value={templateId} required onChange={event => { setTemplateId(event.target.value); setChosen({}); }}>
      <option value="">{t("Choose an approved template", "Kies een goedgekeurd sjabloon", "Freigegebene Vorlage wählen", "Choisir un modèle approuvé")}</option>
      {context.templates.map(item => <option key={item.template_version_id} value={item.template_version_id}>{contractLabel(item.type, locale)} · {item.title} · {item.locale} · v{item.version_number}</option>)}
    </Select></label>
    {context.templates.length === 0 && <p role="status">{t("No published yacht-level template (brokerage, marina or other agreement) is available for this yacht’s location.", "Er is geen gepubliceerd jachtsjabloon (bemiddeling, jachthaven of overig) beschikbaar voor de locatie van dit jacht.", "Für den Standort dieser Yacht ist keine veröffentlichte Yacht-Vorlage (Makler-, Hafen- oder sonstiger Vertrag) verfügbar.", "Aucun modèle publié au niveau du yacht (mandat, port de plaisance ou autre) n’est disponible pour l’emplacement de ce yacht.")}</p>}
    {roles.filter(role => role === "seller" || role === "broker").map(role => {
      const parties = context.parties.filter(party => party.party_role === role);
      const selected = parties.find(party => String(party.user_id) === signerFor(role));
      return <label key={role}>{contractLabel(role, locale)}<Select value={signerFor(role)} required onChange={event => setChosen(current => ({ ...current, [role]: event.target.value }))}>
        <option value="">{t("Missing party", "Ontbrekende partij", "Fehlende Partei", "Partie manquante")}</option>
        {parties.map(party => <option key={party.user_id} value={String(party.user_id)}>{party.display_name}</option>)}
      </Select>
        {selected && <small>{t("Verified email", "Geverifieerd e-mailadres", "Verifizierte E-Mail", "E-mail vérifié")}: {selected.email_verified ? "✓" : "✗"}{role === "seller" ? " · KYC: " + contractLabel(selected.kyc_status, locale) : ""}</small>}
        {parties.length === 0 && <small role="alert">{role === "seller" ? t("This yacht has no verified owner yet.", "Dit jacht heeft nog geen geverifieerde eigenaar.", "Diese Yacht hat noch keinen verifizierten Eigentümer.", "Ce yacht n’a pas encore de propriétaire vérifié.") : t("No broker is assigned to this yacht.", "Er is geen makelaar aan dit jacht toegewezen.", "Dieser Yacht ist kein Makler zugewiesen.", "Aucun courtier n’est attribué à ce yacht.")}</small>}
      </label>;
    })}
    {marina && roles.includes("marina") && <LookupSelect label={t("Marina representative", "Vertegenwoordiger jachthaven", "Vertreter des Hafens", "Représentant du port de plaisance")} path="/users" value={signerFor("marina")} required
      onChange={next => setChosen(current => ({ ...current, marina: next }))} toOption={(user: {id: number; name: string; email?: string | null}) => ({ value: String(user.id), label: user.email ? `${user.name} · ${user.email}` : user.name })}
      placeholder={t("Choose the marina’s representative", "Kies de vertegenwoordiger van de jachthaven", "Vertreter des Hafens wählen", "Choisir le représentant du port")}
      hint={t("A different person with a location role at the marina (the linked appointment’s location, otherwise the yacht’s); the server checks this.", "Een andere persoon met een locatierol bij de jachthaven (de locatie van de gekoppelde afspraak, anders die van het jacht); de server controleert dit.", "Eine andere Person mit einer Standortrolle im Hafen (Standort des verknüpften Termins, sonst der Yacht); der Server prüft dies.", "Une autre personne ayant un rôle sur le site du port (le site du rendez-vous lié, sinon celui du yacht) ; le serveur le vérifie.")} />}
    {marina && <label>{t("Linked appointment (optional)", "Gekoppelde afspraak (optioneel)", "Verknüpfter Termin (optional)", "Rendez-vous lié (facultatif)")}<Select value={appointmentId} onChange={event => setAppointmentId(event.target.value)}>
      <option value="">{t("No appointment", "Geen afspraak", "Kein Termin", "Aucun rendez-vous")}</option>
      {liveAppointments.map(item => <option key={item.id} value={item.id}>{item.starts_at} · {item.appointment_type} · {contractLabel(item.status, locale)}</option>)}
    </Select>
      <small>{appointments.error ? t("Appointments could not be loaded; the agreement can be drafted without one.", "Afspraken konden niet worden geladen; de overeenkomst kan zonder afspraak worden opgesteld.", "Termine konnten nicht geladen werden; der Vertrag kann ohne Termin erstellt werden.", "Les rendez-vous n’ont pas pu être chargés ; le contrat peut être rédigé sans rendez-vous.") : t("Binds the marina agreement to a planned visit of this yacht.", "Koppelt de jachthavenovereenkomst aan een gepland bezoek van dit jacht.", "Verknüpft den Hafenvertrag mit einem geplanten Besuch dieser Yacht.", "Lie le contrat de port de plaisance à une visite planifiée de ce yacht.")}</small></label>}
    {unsupported.length > 0 && <p role="alert">{t("This template needs a signer role that yacht agreements do not support yet", "Dit sjabloon vraagt een ondertekenaarsrol die jachtovereenkomsten nog niet ondersteunen", "Diese Vorlage verlangt eine Unterzeichnerrolle, die Yachtverträge noch nicht unterstützen", "Ce modèle exige un rôle de signataire que les contrats du yacht ne prennent pas encore en charge")}: {unsupported.map(role => contractLabel(role, locale)).join(", ")}</p>}
    {openSameType.length > 0 && <p role="alert">{t("This yacht already has an open agreement of this type; void it before drafting another", "Dit jacht heeft al een open overeenkomst van dit type; maak die eerst ongeldig", "Diese Yacht hat bereits einen offenen Vertrag dieser Art; annullieren Sie ihn zuerst", "Ce yacht a déjà un contrat ouvert de ce type ; annulez-le avant d’en rédiger un autre")}: {openSameType.map(contract => contractLabel(contract.status, locale) + " · " + contract.id.slice(-8)).join(", ")}</p>}
    {fault != null && <p role="alert">{errorMessage(fault)}</p>}
    <div className="workspace-actions">
      <button type="button" onClick={reload} disabled={busy}>{t("Reload yacht sources", "Jachtgegevens herladen", "Yachtdaten neu laden", "Recharger les données du yacht")}</button>
      <button className="ns-button ns-primary" disabled={!ready || busy}>{t("Generate frozen draft PDF", "Vastgezette concept-PDF genereren", "Eingefrorenen Entwurf als PDF erstellen", "Générer le PDF du projet figé")}</button>
    </div>
  </form>;
}
