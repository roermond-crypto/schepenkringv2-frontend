"use client";

import { Select } from "./ui-select";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {ResourcePage,useResourcePage} from "./resource-page";
import {useUnsavedChanges} from "./unsaved-changes";
import { useState, type FormEvent } from "react";
import { ApiError, mutation } from "../api-client";
import { buildFeed, canEnableFeed, externalProofUrl, feedPath, saveFeedSelection, selectionPath, type FeedConnection, type FeedReport, type FeedSelection, type ProviderEvidence } from "../feed-api";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { CursorButtons, pretty, useYachtAction, YachtActionState, type Locale } from "./yacht-actions";
import { FeedBuildInspector, FeedErrorWorkspace, FeedEvidenceWorkspace } from "./feed-operations";
import { ConnectionDelivery } from "./feed-delivery";
import { FeedMediaControls } from "./feed-media";
import "../feeds.css";
import { translate, type Locale as UiLocale } from "../i18n";

const managementHref = (locale: Locale) => `/${locale}/dashboard/admin?section=ops/integrations/feeds`;
const destination = (partner: string) => partner === "website-schepenkring-krekelberg-nautic" ? "Schepenkring" : pretty(partner);
const connected = (status: string) => ["configured", "enabled"].includes(status);
const date = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";

export function YachtFeeds({yachtId, locale, editing=false}: {yachtId: string; locale: Locale; editing?:boolean}) {
  const {account} = useSession();
  const search=useSearchParams(),router=useRouter();
  const [selected,select]=useState(search.get("listing")??"");
  const setSelected=(value:string)=>{select(value);const params=new URLSearchParams(search);if(value)params.set("listing",value);else params.delete("listing");router.replace(`/${locale}/dashboard/yachts/${yachtId}/feeds${editing?"/edit":""}`+(params.size?"?"+params:""));};
  const [cursor, setCursor] = useState<string | null>(null);
  const query = new URLSearchParams({yacht_id: yachtId});
  if (cursor) query.set("cursor", cursor);
  const listings = useApi<{id: string; title: string; status: string}[]>("/listings?" + query);
  const nl = locale === "nl";
  const item = listings.result?.data.find(row => row.id === selected) ?? listings.result?.data[0];
  return <section className="ns-card feed-workspace"><h2>{translate(locale as UiLocale, {nl: "Stap 8 · Publicatie & feeds", en: "Step 8 · Publication & feeds", de: "Schritt 8 · Veröffentlichung & Feeds", fr: "Étape 8 · Publication & flux"})}</h2>
    <ApiState error={listings.error} retry={listings.reload}>{listings.result && <>
      {listings.result.data.length ? <label>{translate(locale as UiLocale, {nl: "Advertentie", en: "Listing", de: "Inserat", fr: "Annonce"})}<Select disabled={editing} value={item?.id ?? ""} onChange={event => setSelected(event.target.value)}>{listings.result.data.map(row => <option key={row.id} value={row.id}>{row.title} · {pretty(row.status)}</option>)}</Select></label> : <p>{translate(locale as UiLocale, {nl: "Maak eerst een advertentie aan in het jachtdossier.", en: "Create a listing in the yacht dossier first.", de: "Legen Sie zuerst ein Inserat im Yachtdossier an.", fr: "Créez d’abord une annonce dans le dossier du yacht."})}</p>}
      {!editing&&<CursorButtons meta={listings.result.meta} setCursor={value => {setCursor(value);setSelected("");}} locale={locale}/>}
      {item && <fieldset className="feed-edit-fields" disabled={!editing||!account.capabilities.includes("yachts.update")}><legend>{translate(locale as UiLocale, {nl: "Feedbestemmingen", en: "Feed destinations", de: "Feed-Ziele", fr: "Destinations des flux"})}</legend><ListingFeeds key={item.id} listingId={item.id} status={item.status} locale={locale} editable={editing&&account.capabilities.includes("yachts.update")}/></fieldset>}
    </>}</ApiState>
  </section>;
}

export function ListingFeeds({listingId, status, locale, editable}: {listingId: string; status: string; locale: Locale; editable: boolean}) {
  const {account} = useSession();
  const [page, setPage] = useState(1);
  const state = useApi<FeedSelection[]>(selectionPath(listingId) + "?page=" + page);
  const nl = locale === "nl";
  return <section className="feed-workspace" aria-label={translate(locale as UiLocale, {nl: "Publicatie & feeds", en: "Publication & feeds", de: "Veröffentlichung & Feeds", fr: "Publication & flux"})}>
    <h3>{translate(locale as UiLocale, {nl: "Publicatie & feeds", en: "Publication & feeds", de: "Veröffentlichung & Feeds", fr: "Publication & flux"})}</h3>
    <p>{translate(locale as UiLocale, {nl: "Een opgeslagen selectie is geen externe publicatiebevestiging. Alleen goedgekeurde, gepubliceerde advertenties komen in aanmerking voor export.", en: "A saved selection is not external publication confirmation. Only approved, published listings are eligible for export.", de: "Eine gespeicherte Auswahl ist keine Bestätigung einer externen Veröffentlichung. Nur freigegebene, veröffentlichte Inserate können exportiert werden.", fr: "Une sélection enregistrée ne confirme pas une publication externe. Seules les annonces approuvées et publiées peuvent être exportées."})}</p>
    {!["published", "reserved"].includes(status) && <p className="feed-notice" role="status">{translate(locale as UiLocale, {nl: "Export geblokkeerd voor deze advertentiestatus. Uitschakelen blijft mogelijk; controleer de externe verwijdering.", en: "Export blocked for this listing status. You can still disable a selection; verify external withdrawal.", de: "Export für diesen Inseratsstatus gesperrt. Deaktivieren bleibt möglich; prüfen Sie die externe Entfernung.", fr: "Export bloqué pour ce statut d’annonce. La désactivation reste possible ; vérifiez le retrait externe."})}</p>}
    {account.capabilities.includes("integrations.manage") && <Link href={managementHref(locale)}>{translate(locale as UiLocale, {nl: "Jachtfeedbeheer openen", en: "Open Yacht Feed Management", de: "Yacht-Feedverwaltung öffnen", fr: "Ouvrir la gestion des flux"})}</Link>}
    <ApiState error={state.error} retry={state.reload}>{state.result && <>
      {state.result.data.length ? <div className="feed-table-scroll"><table className="feed-table"><thead><tr>{(nl ? ["Kanaal", "Tonen", "Categorie", "Verbinding", "Publicatiestatus", "Laatste sync", "Acties"] : ["Channel", "Show", "Category", "Connection", "Publication status", "Last sync", "Actions"]).map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>
        {state.result.data.map(row => <SelectionRow key={row.connection_id + ":" + row.connection_version + ":" + row.selection_version} row={row} listingId={listingId} status={status} locale={locale} editable={editable} reload={state.reload}/>)}
      </tbody></table></div> : <p>{translate(locale as UiLocale, {nl: "Geen feedverbindingen geconfigureerd voor dit bedrijf.", en: "No feed connections configured for this company.", de: "Für dieses Unternehmen sind keine Feedverbindungen konfiguriert.", fr: "Aucune connexion de flux configurée pour cette société."})}</p>}
      <FeedPages page={page} count={state.result.data.length} setPage={setPage}/>
    </>}</ApiState>
    {editable && <ListingFeedPreview listingId={listingId} locale={locale}/>}
  </section>;
}

function FeedPages({page, count, setPage}: {page: number; count: number; setPage: (page: number) => void}) {
  return page > 1 || count === 100 ? <div className="workspace-actions"><button disabled={page === 1} onClick={() => setPage(page - 1)}>←</button><span>{page}</span><button aria-label="Next page" disabled={count < 100} onClick={() => setPage(page + 1)}>→</button></div> : null;
}

function SelectionRow({row, listingId, status, locale, editable, reload}: {row: FeedSelection; listingId: string; status: string; locale: Locale; editable: boolean; reload: () => void}) {
  const action = useYachtAction();
  const {account} = useSession();
  const [errors, setErrors] = useState(false);
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const [report, setReport] = useState<FeedReport>();
  const nl = locale === "nl";
  const categories = row.allowed_categories ?? [];
  const canEnable = canEnableFeed(row, status);
  const save = (enabled: boolean, category: string) => void action.run(async () => {await saveFeedSelection(listingId, row, enabled, category);reload();});
  return <><tr>
    <th scope="row">{destination(row.partner)}<small>{row.format} {row.schema_version}</small></th>
    <td><input aria-label={`${translate(locale as UiLocale, {nl: "Tonen op", en: "Show on", de: "Anzeigen auf", fr: "Afficher sur"})} ${destination(row.partner)}`} type="checkbox" role="switch" checked={row.enabled} disabled={!editable || action.busy || (!row.enabled && !canEnable)} onChange={event => save(event.target.checked, row.category ?? "")}/><small>{row.enabled ? (translate(locale as UiLocale, {nl: "Geselecteerd", en: "Selected", de: "Ausgewählt", fr: "Sélectionné"})) : (translate(locale as UiLocale, {nl: "Uitgeschakeld", en: "Disabled", de: "Deaktiviert", fr: "Désactivé"}))}</small></td>
    <td><Select aria-label={`${translate(locale as UiLocale, {nl: "Categorie voor", en: "Category for", de: "Kategorie für", fr: "Catégorie pour"})} ${destination(row.partner)}`} value={row.category ?? ""} disabled={!editable || action.busy || !categories.length || !row.sale_class} onChange={event => save(row.enabled, event.target.value)}>
      <option value="">—</option>{[...new Set([...(row.category ? [row.category] : []), ...categories])].map(category => <option key={category}>{category}</option>)}
    </Select>{!categories.length && <small>{translate(locale as UiLocale, {nl: "Toegestane categorieën niet beschikbaar via API.", en: "Allowed categories unavailable from API.", de: "Zulässige Kategorien über die API nicht verfügbar.", fr: "Catégories autorisées indisponibles via l’API."})}</small>}{(!row.category || !row.sale_class) && <small>{translate(locale as UiLocale, {nl: "Categoriemapping ontbreekt; inschakelen geblokkeerd.", en: "Category mapping missing; enabling blocked.", de: "Kategoriezuordnung fehlt; Aktivieren gesperrt.", fr: "Correspondance de catégorie manquante ; activation bloquée."})}</small>}
      {editable && <details><summary>{translate(locale as UiLocale, {nl: "Mapping instellen", en: "Configure mapping", de: "Zuordnung einrichten", fr: "Configurer la correspondance"})}</summary><form onChange={()=>setDirty(true)} onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {await saveFeedSelection(listingId,row,row.enabled,String(data.get("category")).trim(),String(data.get("sale_class")).trim());setDirty(false);reload();});}}><fieldset className="workspace-form" disabled={action.busy}><legend>{destination(row.partner)}</legend><label>{translate(locale as UiLocale, {nl: "Categoriecode", en: "Category code", de: "Kategoriecode", fr: "Code de catégorie"})}<input name="category" required maxLength={60} defaultValue={row.category ?? ""}/></label><label>{translate(locale as UiLocale, {nl: "Verkoopklasse", en: "Sale class code", de: "Verkaufsklasse", fr: "Classe de vente"})}<input name="sale_class" required maxLength={60} defaultValue={row.sale_class ?? ""}/></label><small>Use verified partner codes. Saving preserves this destination’s selection; validation is required before export.</small><button>{translate(locale as UiLocale, {nl: "Mapping opslaan", en: "Save mapping", de: "Zuordnung speichern", fr: "Enregistrer la correspondance"})}</button></fieldset></form></details>}
    </td>
    <td>{connected(row.status) ? pretty(row.status) : <>{translate(locale as UiLocale, {nl: "Niet verbonden — Configureer in Feed Management", en: "Not connected — Configure in Feed Management", de: "Nicht verbunden — in der Feedverwaltung konfigurieren", fr: "Non connecté — à configurer dans la gestion des flux"})}</>}</td>
    <PublicationCells connectionId={row.connection_id} listingId={listingId} locale={locale} permitted={account.capabilities.includes("integrations.manage")}/>
    <td>{account.capabilities.includes("integrations.manage") ? <><button type="button" disabled={action.busy} onClick={() => void action.run(async () => {setReport(undefined);setErrors(true);const result = await buildFeed({id: row.connection_id, version: row.connection_version} as FeedConnection);setReport(result.data);})}>{translate(locale as UiLocale, {nl: "Deze bestemming valideren", en: "Validate this destination", de: "Dieses Ziel validieren", fr: "Valider cette destination"})}</button><small>{translate(locale as UiLocale, {nl: "Alle geselecteerde jachten in deze verbinding.", en: "Prepares all selected yachts in this connection.", de: "Alle ausgewählten Yachten dieser Verbindung.", fr: "Tous les yachts sélectionnés de cette connexion."})}</small><button type="button" aria-expanded={errors} onClick={() => setErrors(!errors)}>{translate(locale as UiLocale, {nl: "Fouten en bewijs", en: "Errors & evidence", de: "Fehler & Nachweise", fr: "Erreurs & preuves"})}</button></> : <small>{translate(locale as UiLocale, {nl: "Validatie en herstel via beheerder.", en: "Ask an administrator to validate or retry.", de: "Validierung und Wiederholung über einen Administrator.", fr: "Validation et relance via un administrateur."})}</small>}
      <YachtActionState action={action} locale={locale} reload={reload}/></td>
  </tr>{errors && <tr><td colSpan={7}>{report && <FeedBuildInspector connectionId={row.connection_id} report={report} locale={locale}/>}<FeedErrorWorkspace connectionId={row.connection_id} listingId={listingId} locale={locale}/><FeedEvidenceWorkspace connectionId={row.connection_id} listingId={listingId} locale={locale}/></td></tr>}</>;
}

function PublicationCells({connectionId, listingId, locale, permitted}: {connectionId: string; listingId: string; locale: Locale; permitted: boolean}) {
  const state = useApi<ProviderEvidence[]>(permitted ? feedPath(connectionId) + "/provider-evidence?page=1" : null);
  const evidence = permitted ? state.result?.data.find(row => row.listing_id === listingId && row.active_snapshot && row.confirmed_at && ["PARTNER_RECEIVED", "PUBLISHED", "WITHDRAWN"].includes(row.status)) : undefined;
  const nl = locale === "nl";
  return <><td>{evidence ? <>{pretty(evidence.status)}<small>{translate(locale as UiLocale, {nl: "Bevestigd voor actieve exportsnapshot", en: "Confirmed for active export snapshot", de: "Für aktiven Export-Snapshot bestätigt", fr: "Confirmé pour l’export actif"})}</small>{externalProofUrl(evidence.external_url) && <a href={externalProofUrl(evidence.external_url)!} target="_blank" rel="noopener noreferrer">{translate(locale as UiLocale, {nl: "Partnerbewijs", en: "Partner proof", de: "Partnernachweis", fr: "Preuve du partenaire"})}</a>}</> : <>{translate(locale as UiLocale, {nl: "Niet extern geverifieerd", en: "Not externally verified", de: "Nicht extern verifiziert", fr: "Non vérifié en externe"})}<small>{translate(locale as UiLocale, {nl: "Synchronisatieresultaat niet beschikbaar via API.", en: "Sync result unavailable from API.", de: "Synchronisationsergebnis über die API nicht verfügbar.", fr: "Résultat de synchronisation indisponible via l’API."})}</small></>}{!!state.error && <ApiState error={state.error} retry={state.reload}/>}</td><td>{date(evidence?.confirmed_at)}<small>{evidence ? (translate(locale as UiLocale, {nl: "Bewijs bevestigd", en: "Evidence confirmed", de: "Nachweis bestätigt", fr: "Preuve confirmée"})) : (translate(locale as UiLocale, {nl: "Niet beschikbaar", en: "Unavailable", de: "Nicht verfügbar", fr: "Indisponible"}))}</small></td></>;
}

function ListingFeedPreview({listingId, locale}: {listingId: string; locale: Locale}) {
  const action = useYachtAction();
  const [format, setFormat] = useState("nautix");
  const [report, setReport] = useState<FeedReport>();
  return <details><summary>{translate(locale as UiLocale, {nl: "Advertentie valideren", en: "Validate listing preview", de: "Inserat validieren", fr: "Valider l’annonce"})}</summary><form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {setReport(undefined);const result = await mutation<FeedReport>("/listings/" + encodeURIComponent(listingId) + "/feed-previews", "POST", {format, schema_version: format === "nautix" ? "1.4" : "2.0", ...(format === "nautix" ? {account_name: String(data.get("account")), category: String(data.get("category")), sale_class: String(data.get("sale_class"))} : {})});setReport(result.data);});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Single listing · no publication</legend><label>Format<Select value={format} onChange={event => {setFormat(event.target.value);setReport(undefined);}}><option value="nautix">NautiX 1.4</option><option value="openmarine">OpenMarine 2.0</option></Select></label>
    {format === "nautix" ? <><label>Account name<input name="account" required maxLength={200}/></label><label>Verified category code<input name="category" required maxLength={60}/></label><label>Verified sale class code<input name="sale_class" required maxLength={60}/></label></> : <p>Authoritative OpenMarine 2.0 schema required. The API currently blocks XML generation.</p>}<button>Validate preview</button></fieldset></form><YachtActionState action={action} locale={locale}/>{report && <FeedBuildInspector connectionId="" report={report} locale={locale}/>}</details>;
}

export function YachtFeedManagement({locale}: {locale: Locale}) {
  const {account, scopeQuery} = useSession();
  const scope = new URLSearchParams(scopeQuery);
  const organization = scope.get("organization_id") ?? (account.active_context.scope_type === "organization" ? account.active_context.scope_id : "");
  const organizations = useApi<{id: string; name: string}[]>(account.capabilities.includes("integrations.manage") ? "/organizations" : null);
  const query=useSearchParams(),route=useResourcePage("ops/integrations/feeds");
  const company=query.get("feed_company")??organization??"";
  const setCompany=(value:string)=>route.open(undefined,false,{feed_company:value,feed_page:"1"});
  const nl = locale === "nl";
  if (!account.capabilities.includes("integrations.manage")) return <p role="alert">Access denied.</p>;
  if((route.id||route.creating)&&company)return <section className="ns-card feed-workspace"><CompanyFeeds key={company} organizationId={company} locale={locale}/></section>;
  return <section className="ns-card feed-workspace"><h2>{translate(locale as UiLocale, {nl: "Jachtfeedbeheer", en: "Yacht Feed Management", de: "Yacht-Feedverwaltung", fr: "Gestion des flux de yachts"})}</h2>
    <p>{translate(locale as UiLocale, {nl: "Beheer verbindingen per bedrijf. Selecties worden afzonderlijk bij elke advertentie opgeslagen.", en: "Manage connections per company. Selections are saved separately on each listing.", de: "Verbindungen pro Unternehmen verwalten. Auswahlen werden je Inserat gespeichert.", fr: "Gérez les connexions par société. Les sélections sont enregistrées sur chaque annonce."})}</p>
    <label>{translate(locale as UiLocale, {nl: "Bedrijf", en: "Company", de: "Unternehmen", fr: "Société"})}<Select value={company} onChange={event => setCompany(event.target.value)}><option value="">{translate(locale as UiLocale, {nl: "Kies een bedrijf", en: "Choose a company", de: "Unternehmen wählen", fr: "Choisir une société"})}</option>{company && !organizations.result?.data.some(row => row.id === company) && <option value={company}>{company}</option>}{organizations.result?.data.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</Select></label>
    {!!organizations.error && <ApiState error={organizations.error} retry={organizations.reload}/>}
    {company && <CompanyFeeds key={company} organizationId={company} locale={locale}/>}
  </section>;
}

function CompanyFeeds({organizationId, locale}: {organizationId: string; locale: Locale}) {
  const route=useResourcePage("ops/integrations/feeds"),query=useSearchParams();
  const page=Math.max(1,Math.min(10000,Number(query.get("feed_page"))||1));
  const setPage=(value:number)=>route.open(undefined,false,{feed_page:String(value),feed_company:organizationId});
  const selected=route.id,create=route.creating;
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const state = useApi<FeedConnection[]>("/feed-connections?" + new URLSearchParams({organization_id: organizationId, page: String(page)}));
  if(create)return <ResourcePage title={translate(locale as UiLocale, {nl: "Verbinding toevoegen", en: "Add connection", de: "Verbindung hinzufügen", fr: "Ajouter une connexion"})} back={route.href(undefined,false,{feed_company:organizationId})}><ConnectionForm organizationId={organizationId} locale={locale} reload={()=>{state.reload();route.open(undefined,false,{feed_company:organizationId,saved:"1"});}}/></ResourcePage>;
  if(selected)return <ResourcePage title={translate(locale as UiLocale, {nl: "Feedverbinding", en: "Feed connection", de: "Feedverbindung", fr: "Connexion de flux"})} back={route.href(undefined,false,{feed_company:organizationId})} edit={!route.editing?route.href(selected,true,{feed_company:organizationId,feed_page:String(page)}):undefined}><ApiState error={state.error} retry={state.reload}>{state.result&&(()=>{const row=state.result.data.find(item=>item.id===selected);return row?<fieldset disabled={!route.editing} onChangeCapture={event=>{if((event.target as HTMLElement).closest("form"))setDirty(true);}}><legend>{destination(row.partner)}</legend><ConnectionDetails key={row.id+":"+row.version} row={row} locale={locale} reload={()=>{setDirty(false);state.reload();route.saved(selected);}}/></fieldset>:<p role="alert">Connection not found on this company page. Return to the list to locate it.</p>;})()}</ApiState></ResourcePage>;
  return <><Link className="ns-button ns-primary" href={route.href("new",false,{feed_company:organizationId})}>{translate(locale as UiLocale, {nl: "Verbinding toevoegen", en: "Add connection", de: "Verbindung hinzufügen", fr: "Ajouter une connexion"})}</Link>{query.get("saved")==="1"&&<p role="status">{translate(locale as UiLocale, {nl: "Verbinding opgeslagen.", en: "Connection saved.", de: "Verbindung gespeichert.", fr: "Connexion enregistrée."})}</p>}
    <ApiState error={state.error} retry={state.reload}>{state.result && <><div className="feed-connections">{state.result.data.map(row => <button type="button" key={row.id} onClick={() => route.open(row.id,false,{feed_company:organizationId,feed_page:String(page)})}><strong>{destination(row.partner)}</strong><span>{row.account_name} · {row.account_ref}</span><span>{row.format} {row.schema_version} · {row.status}</span></button>)}</div>{!state.result.data.length && <p>No configured connections.</p>}<FeedPages page={page} count={state.result.data.length} setPage={setPage}/>
    </>}</ApiState>
    <details><summary>Legacy feed inventory · 15 source definitions awaiting verification</summary><p>These are source labels, not migrated connections or enabled selections. Audit source identifiers, accounts and yacht selections before migration. Boat24 duplicates and combined destinations require source evidence. Historie remains an internal archive candidate. No legacy configuration is deleted here.</p><ol>{["Website Schepenkring Krekelberg Nautic → Schepenkring", "HISWA", "Arimpex", "Scanboat", "Boat24", "Boote-yachten", "Yachtall", "Best-boats24", "The Yachtmarket", "Nautix 1.3 (beta)", "Historie", "Boote-yachten - Yachtall", "Boat24 (second configuration)", "Obato", "Yachtonline"].map((name, index) => <li key={index}>{name} · Unverified</li>)}</ol></details>
  </>;
}

function ConnectionForm({organizationId, locale, reload}: {organizationId: string; locale: Locale; reload: () => void}) {
  const [dirty,setDirty]=useState(false);useUnsavedChanges(dirty);
  const action = useYachtAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const format = String(data.get("format"));
    void action.run(async () => {await mutation("/feed-connections", "POST", {organization_id: organizationId, partner: data.get("partner"), account_name: data.get("account_name"), account_ref: data.get("account_ref"), format, schema_version: format === "nautix" ? "1.4" : "2.0"});setDirty(false);reload();});
  }
  return <form onChange={()=>setDirty(true)} onSubmit={submit}><fieldset className="workspace-form" disabled={action.busy}><legend>New company connection</legend><label>Destination platform key<input name="partner" required pattern="[a-z0-9][a-z0-9-]{1,63}" maxLength={64}/></label><label>Public account name<input name="account_name" required maxLength={200}/></label><label>Company / office account reference<input name="account_ref" required pattern="[A-Za-z0-9_-]+" maxLength={100}/></label><label>Format / version<Select name="format"><option value="nautix">NautiX 1.4</option><option value="openmarine">OpenMarine 2.0 · specification required</option></Select></label><p>OpenMarine 1.7 and NautiX 1.3 beta compatibility are not exposed by this API. New connections start disabled.</p><button>Create connection</button></fieldset><YachtActionState action={action} locale={locale} reload={reload}/></form>;
}

type Profile = {version: number; destination_key: string; evidence_ref: string; credentials_ref: string | null; verification_sla_hours: number | null; sold_behavior: string | null; approved_at: string | null; independent_reviewer: boolean};
function ConnectionDetails({row, locale, reload}: {row: FeedConnection; locale: Locale; reload: () => void}) {
  const action = useYachtAction();
  const [report, setReport] = useState<FeedReport>();
  const profile = useApi<Profile>(feedPath(row.id) + "/profile");
  const snapshot = useApi<FeedReport>(row.active_snapshot_id ? feedPath(row.id) + "/builds/" + encodeURIComponent(row.active_snapshot_id) : null);
  const missing = profile.error instanceof ApiError && profile.error.status === 404;
  const item = profile.result?.data;
  return <section className="feed-detail"><h3>{destination(row.partner)} · {row.account_name}</h3><p>Connection: {row.status} · External publication: Not externally verified</p>
    <p>Last active build: {snapshot.result ? date(snapshot.result.data.created_at) : "—"}. This is not a confirmed synchronization timestamp.</p>
    {!!snapshot.error && <ApiState error={snapshot.error} retry={snapshot.reload}/>}
    <p>Partner endpoint, allowed category options and sync attempt history are not exposed by the current API. Delivery credentials and verified evidence are managed below.</p>
    {!!profile.error && !missing && <ApiState error={profile.error} retry={profile.reload}/>}
    {(item || missing) && <form key={item?.version ?? "new"} onSubmit={event => {
      event.preventDefault();const data = new FormData(event.currentTarget);
      void action.run(async () => {await mutation(feedPath(row.id) + "/profile", "PUT", {connection_version: row.version, destination_key: data.get("destination_key"), evidence_ref: data.get("evidence_ref"), credentials_ref: data.get("credentials_ref") || null, verification_sla_hours: Number(data.get("verification_sla_hours")), account_confirmed: true, sold_behavior: data.get("sold_behavior")});reload();});
    }}><fieldset className="workspace-form" disabled={action.busy}><legend>Company account verification profile</legend><p>Saving requires independent review and disables this connection. Existing selections remain separate.</p>
      <label>Destination key<input name="destination_key" required pattern="[a-z0-9][a-z0-9-]+" maxLength={64} defaultValue={item?.destination_key ?? row.partner}/></label>
      <label>Account verification evidence reference<input name="evidence_ref" required minLength={5} maxLength={200} defaultValue={item?.evidence_ref}/></label>
      <label>Deployment credential reference<input name="credentials_ref" pattern="[A-Za-z0-9_-]+" maxLength={64} defaultValue={item?.credentials_ref ?? ""}/></label><small>Use a configured secret reference. Do not enter a password or token.</small>
      <label>Verification SLA (hours)<input name="verification_sla_hours" type="number" min={1} max={336} required defaultValue={item?.verification_sla_hours ?? ""}/></label>
      <label>Verified partner sold policy<Select name="sold_behavior" required defaultValue={item?.sold_behavior ?? ""}><option value="">Choose verified policy</option><option value="exclude">Exclude from feed</option><option value="active_sold">Active advert with sold status</option><option value="inactive_sold">Inactive advert with sold status</option></Select></label><label><input type="checkbox" required/> I have verified this company’s marketplace account and lifecycle policy.</label><button>Save profile for review</button>
    </fieldset></form>}
    {item && <p>Profile: {item.approved_at ? "Approved" : "Pending independent review"} · Current sold policy: {item.sold_behavior ?? "Unspecified"}</p>}
    {item && !item.approved_at && item.independent_reviewer && <button disabled={action.busy} onClick={() => void action.run(async () => {await mutation(feedPath(row.id) + "/profile/approve", "POST", {profile_version: item.version});reload();})}>Approve verified profile</button>}
    <p>Validation prepares the entire connection, including its other selected yachts. It does not publish or promote a feed.</p>
    <button disabled={action.busy} onClick={() => void action.run(async () => {setReport(undefined);const result = await buildFeed(row);setReport(result.data);})}>Validate / retry connection preparation</button>
    {(report || snapshot.result) && <FeedBuildInspector connectionId={row.id} report={report ?? snapshot.result!.data} locale={locale}/>}
    <ConnectionDelivery row={row} report={report} locale={locale} reload={reload}/>
    <FeedMediaControls connectionId={row.id} locale={locale} reload={reload}/>
    <YachtActionState action={action} locale={locale} reload={() => {profile.reload();reload();}}/>
    <FeedErrorWorkspace connectionId={row.id} locale={locale}/>
    <FeedEvidenceWorkspace connectionId={row.id} locale={locale}/>
  </section>;
}
