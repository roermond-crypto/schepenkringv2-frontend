import { frenchFallback } from "./i18n-fr";
import type { Locale } from "./i18n";

export const mainModules = [
  {path: "", nl: "Overzicht", en: "Overview", de: "Übersicht"},
  {path: "/yachts", nl: "Jachten", en: "Yachts", de: "Yachten"},
  {path: "/sales", nl: "Verkoop", en: "Sales", de: "Verkauf"},
  {path: "/planning", nl: "Planning", en: "Planning", de: "Planung"},
  {path: "/messages", nl: "Berichten", en: "Messages", de: "Nachrichten"},
] as const;

/** Label of a navigation entry (main module, admin group or admin item) in one language. */
export const navLabel = (entry: {nl: string; en: string; de: string; fr?: string}, locale: Locale) => entry[locale] ?? (locale === "fr" ? frenchFallback[entry.en] : undefined) ?? entry.en;

export function isModuleRoute(parts: string[]): boolean {
  const path=parts.join("/");
  const id="[0-9A-HJKMNP-TV-Z]{26}";
  return /^(admin|admin\/analytics|account\/security|messages|sales|planning)$/.test(path)
    || new RegExp(`^admin/(?:office/actions(?:/[a-z_]+(?::|%3A)[a-z0-9_-]{1,64}(?:/edit)?)?|ops/integrations/feeds(?:/(?:new|${id})(?:/edit)?)?|ai(?:/(?:routes|budgets)(?:/[a-z0-9_.-]+(?:/edit)?)?)?|contracts/templates(?:/(?:new|${id})(?:/versions/(?:new|${id})(?:/edit)?)?)?|finance/(?:invoices|payments|refunds|reconciliation|rules)(?:/(?:new|${id})(?:/edit)?)?|roles-permissions/(?:matrix|assignments)(?:/(?:new|${id}|[0-9]+)(?:/edit)?)?|ops/quality(?:/scenarios(?:/${id}(?:/edit)?)?)?|ops/incidents(?:/${id})?|(?:translations|legal-pages)(?:/${id}(?:/revisions/${id})?)?)$`,"i").test(path)
    || new RegExp(`^yachts/harbors/${id}(?:/(?:resources|spaces)/${id}(?:/edit)?)?$`,"i").test(path)
    || new RegExp(`^admin/(?:forms/reviews/${id}(?:/edit)?|system|(?:forms|workflows|email-templates|content|media|contracts|finance|roles-permissions|users)(?:/(?:new|${id}|[0-9]+)(?:/edit)?)?)$`,"i").test(path)
    || new RegExp(`^yachts(?:/(?:new|harbors|${id}(?:/(?:edit|media|feeds(?:/edit)?))?))?$`,"i").test(path)
    || new RegExp(`^sales/(?:bids(?:/(?:new|${id}(?:/edit)?))?|dossiers(?:/${id})?)$`,"i").test(path)
    || new RegExp(`^planning/(?:tasks(?:/(?:new|${id}(?:/edit)?))?|appointments/(?:new|${id}(?:/edit)?))$`,"i").test(path);
}

export type AdminItem = {nl: string; en: string; de: string; path: string; capability: string; parent?: string};
export const permitted = (capabilities: string[], item: AdminItem) => item.capability.split("|").some(key => capabilities.includes(key));
export function adminHref(path: string, locale: Locale, scopeQuery = "") {
  const section = path.replace(/^\/?admin\//, "");
  const base = `/${locale}/dashboard`;
  return (path === "video-studio" ? base + "/video-studio" : path === "office" ? base + "/office" : base + "/admin/" + section) + scopeQuery;
}

const descriptions: Record<string, [string, string, string]> = {
  users: ["Accounts, uitnodigingen en toegewezen toegang.", "Accounts, invitations and assigned access.", "Konten, Einladungen und zugewiesene Zugriffe."],
  "roles-permissions": ["Rollen, rechten en toegangsbeoordelingen.", "Roles, permissions and access reviews.", "Rollen, Berechtigungen und Zugriffsprüfungen."],
  "forms/reviews": ["Identiteitscontroles en ingediende bewijsstukken.", "Identity reviews and submitted evidence.", "Identitätsprüfungen und eingereichte Nachweise."],
  forms: ["Dynamische formulieren, schema’s en versies.", "Dynamic forms, schemas and versions.", "Dynamische Formulare, Schemas und Versionen."],
  contracts: ["Contracten, sjablonen en ondertekening.", "Agreements, templates and signing.", "Verträge, Vorlagen und Unterzeichnung."],
  workflows: ["Processen, stappen en automatisering.", "Processes, steps and automation.", "Prozesse, Schritte und Automatisierung."],
  "workflows/reviews": ["Onafhankelijke goedkeuring van processtappen.", "Independent approval of workflow steps.", "Unabhängige Freigabe von Prozessschritten."],
  "email-templates": ["Berichtsjablonen en versiegeschiedenis.", "Message templates and version history.", "Nachrichtenvorlagen und Versionsverlauf."],
  content: ["Pagina’s, inhoudsblokken en publicaties.", "Pages, content blocks and publications.", "Seiten, Inhaltsblöcke und Veröffentlichungen."],
  media: ["Afbeeldingen, bestanden en merkassets.", "Images, files and brand assets.", "Bilder, Dateien und Markenassets."],
  "video-studio": ["Jachtvideo’s maken en beheren.", "Create and manage yacht videos.", "Yachtvideos erstellen und verwalten."],
  analytics: ["Bezoekers, conversies en inzichten.", "Visitors, conversions and insights.", "Besucher, Conversions und Erkenntnisse."],
  keywords: ["Zoektermen en zoekprestaties.", "Search terms and search performance.", "Suchbegriffe und Suchleistung."],
  translations: ["Vertaalstatus per taal en revisies per pagina.", "Translation status per language and revisions per page.", "Übersetzungsstatus pro Sprache und Revisionen pro Seite."],
  social: ["Leads en verkopen per socialemediacampagne (attributierapport).", "Leads and sales per social campaign (attribution report).", "Leads und Verkäufe pro Social-Media-Kampagne (Attributionsbericht)."],
  "legal-pages": ["Privacy, voorwaarden en juridische publicaties.", "Privacy, terms and legal publications.", "Datenschutz, Bedingungen und rechtliche Veröffentlichungen."],
  finance: ["Facturen, betalingen en afstemming.", "Invoices, payments and reconciliation.", "Rechnungen, Zahlungen und Abgleich."],
  "ops/integrations": ["Externe diensten en verbindingsstatus.", "External services and connection status.", "Externe Dienste und Verbindungsstatus."],
  "ops/integrations/feeds": ["Jachtfeeds, publicaties en leveringen.", "Yacht feeds, publications and deliveries.", "Yachtfeeds, Veröffentlichungen und Zustellungen."],
  office: ["AI-opdrachten, uitvoering en beoordeling.", "AI tasks, execution and review.", "KI-Aufgaben, Ausführung und Prüfung."],
  ai: ["Modelkeuze en routering van AI-opdrachten.", "Model selection and AI task routing.", "Modellwahl und Routing von KI-Aufgaben."],
  ops: ["Operationeel beheer en kwaliteitscontroles.", "Operations and quality controls.", "Betrieb und Qualitätskontrollen."],
  system: ["Systeemstatus, wachtrijen en controles.", "System status, queues and checks.", "Systemstatus, Warteschlangen und Prüfungen."],
  "ops/incidents": ["Fouten onderzoeken en opvolgen.", "Investigate and follow up on errors.", "Fehler untersuchen und nachverfolgen."],
  audit: ["Activiteiten en controleerbare wijzigingen.", "Activity and auditable changes.", "Aktivitäten und nachvollziehbare Änderungen."],
};
export function adminDescription(item: AdminItem, locale: Locale) {
  const text = descriptions[item.path.replace(/^\/?admin\//, "")];
  if (text && locale === "fr") return frenchFallback[text[1]] ?? text[1];
  return text?.[({nl: 0, en: 1, de: 2, fr: 1} as const)[locale]] ?? navLabel(item, locale);
}
const item = (path: string, capability: string, en: string, nl = en, de = en, parent?: string): AdminItem => ({path, capability, en, nl, de, parent});
export const adminGroups = [
  {en: "People & Access", nl: "Mensen & toegang", de: "Personen & Zugriff", items: [
    item("admin/users", "users.view", "Users", "Gebruikers", "Benutzer"),
    item("admin/roles-permissions", "roles.view", "Roles & permissions", "Rollen & rechten", "Rollen & Berechtigungen"),
    item("admin/forms/reviews", "kyc.review", "KYC reviews", "KYC-beoordelingen", "KYC-Prüfungen"),
  ]},
  {en: "Processes & Documents", nl: "Processen & documenten", de: "Prozesse & Dokumente", items: [
    item("admin/forms", "forms.manage", "Forms", "Formulieren", "Formulare"),
    item("admin/contracts", "contracts.view|contracts.template_manage", "Contract Studio", "Contract Studio", "Vertragsstudio"),
    item("admin/workflows", "workflows.view", "Workflows", "Workflows", "Workflows"),
    item("admin/workflows/reviews", "workflow_instances.approve", "Reviews", "Beoordelingen", "Prüfungen", "admin/workflows"),
    item("admin/email-templates", "email_templates.manage", "Email templates", "E-mailsjablonen", "E-Mail-Vorlagen"),
  ]},
  {en: "Content & Marketing", nl: "Inhoud & marketing", de: "Inhalte & Marketing", items: [
    item("/admin/content", "pages.view", "CMS / marketing pages", "CMS / marketingpagina’s", "CMS / Marketingseiten"),
    item("admin/translations", "pages.view", "Translations", "Vertalingen", "Übersetzungen", "/admin/content"),
    item("admin/legal-pages", "pages.view", "Legal", "Juridisch", "Rechtliches", "/admin/content"),
    item("/admin/media", "media.view", "Media Studio", "Media Studio", "Medienstudio"),
    item("video-studio", "yachts.update", "AI Video Studio", "AI Video Studio", "KI-Videostudio"),
    item("admin/analytics", "analytics.view", "Analytics & AI insights", "Analytics & AI-inzichten", "Analytics & KI-Erkenntnisse"),
    item("admin/keywords", "analytics.view", "Keywords", "Zoekwoorden", "Suchbegriffe", "admin/analytics"),
    item("admin/social", "analytics.view", "Social attribution", "Social-attributie", "Social-Media-Attribution", "admin/analytics"),
  ]},
  {en: "Finance & Integrations", nl: "Financiën & integraties", de: "Finanzen & Integrationen", items: [
    item("admin/finance", "invoices.view|finance.view", "Finance", "Financiën", "Finanzen"),
    item("admin/ops/integrations", "integrations.manage", "Integrations", "Integraties", "Integrationen"),
    item("admin/ops/integrations/feeds", "integrations.manage", "Yacht Feed Management", "Jachtfeedbeheer", "Yachtfeed-Verwaltung", "admin/ops/integrations"),
  ]},
  {en: "AI & Platform", nl: "AI & platform", de: "KI & Plattform", items: [
    item("office", "office.view", "AI Office", "AI-kantoor", "KI-Büro"),
    item("admin/ai", "integrations.manage", "Model router", "Model router", "Modell-Router"),
    item("admin/ops", "integrations.manage", "Operations & quality", "Beheer & kwaliteit", "Betrieb & Qualität"),
    item("admin/system", "integrations.manage", "System health", "Systeemoverzicht", "Systemzustand", "admin/ops"),
    item("admin/ops/queues", "integrations.manage", "Queues", "Wachtrijen", "Warteschlangen", "admin/ops"),
    item("admin/ops/webhooks", "integrations.manage", "Webhook deliveries", "Webhookleveringen", "Webhook-Zustellungen", "admin/ops"),
    item("admin/ops/incidents", "integrations.manage", "Errors", "Foutenoverzicht", "Fehlerübersicht", "admin/ops"),
    item("admin/ops/quality", "integrations.manage", "Quality Center", "Kwaliteitscentrum", "Qualitätszentrum", "admin/ops"),
    item("admin/audit", "audit.view", "Audit log", "Auditlog", "Audit-Protokoll", "admin/ops"),
  ]},
] as const;

export const adminSection = (path: string) => path.replace(/^\/?admin\//, "");
export type AdminNode = AdminItem & {children: AdminNode[]};

/** Keep registry order, promoting an accessible child when its parent is unavailable. */
export function adminTree(items: readonly AdminItem[]): AdminNode[] {
  const nodes = items.map(item => ({...item, children: [] as AdminNode[]}));
  const roots: AdminNode[] = [];
  for (const node of nodes) {
    const parent = node.parent && nodes.find(candidate => candidate.path === node.parent);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

export function adminAncestors(item: AdminItem, items: readonly AdminItem[]): AdminItem[] {
  const ancestors: AdminItem[] = [];
  const seen = new Set([item.path]);
  let parent = item.parent;
  while (parent && !seen.has(parent)) {
    seen.add(parent);
    const candidate = items.find(entry => entry.path === parent);
    if (!candidate) break;
    ancestors.unshift(candidate);
    parent = candidate.parent;
  }
  return ancestors;
}

export function findAdminItem(section: string, capabilities: string[]): AdminItem | undefined {
  const item = adminGroups.flatMap(group => group.items)
    .filter(item => section === adminSection(item.path) || section.startsWith(adminSection(item.path) + "/"))
    .sort((a,b) => b.path.length - a.path.length)[0];
  return item && permitted(capabilities, item) ? item : undefined;
}
