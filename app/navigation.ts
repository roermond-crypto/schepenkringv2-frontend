export const mainModules = [
  {path: "", nl: "Overzicht", en: "Overview"},
  {path: "/yachts", nl: "Jachten", en: "Yachts"},
  {path: "/sales", nl: "Verkoop", en: "Sales"},
  {path: "/planning", nl: "Planning", en: "Planning"},
  {path: "/messages", nl: "Berichten", en: "Messages"},
] as const;

export function isModuleRoute(parts: string[]): boolean {
  const path=parts.join("/");
  const id="[0-9A-HJKMNP-TV-Z]{26}";
  return /^(admin|admin\/analytics|account\/security|messages|sales|planning)$/.test(path)
    || new RegExp(`^admin/(?:office/actions(?:/[a-z_]+(?::|%3A)[a-z0-9_-]{1,64}(?:/edit)?)?|ops/integrations/feeds(?:/(?:new|${id})(?:/edit)?)?|ai(?:/(?:routes|budgets)(?:/[a-z0-9_.-]+(?:/edit)?)?)?|contracts/templates(?:/(?:new|${id})(?:/versions/(?:new|${id})(?:/edit)?)?)?|finance/(?:invoices|payments|refunds|reconciliation|rules)(?:/(?:new|${id})(?:/edit)?)?|roles-permissions/(?:matrix|assignments)(?:/(?:new|${id}|[0-9]+)(?:/edit)?)?|ops/quality(?:/scenarios(?:/${id}(?:/edit)?)?)?)$`,"i").test(path)
    || new RegExp(`^yachts/harbors/${id}(?:/(?:resources|spaces)/${id}(?:/edit)?)?$`,"i").test(path)
    || new RegExp(`^admin/(?:forms/reviews/${id}(?:/edit)?|system|(?:forms|workflows|email-templates|content|media|contracts|finance|roles-permissions|users)(?:/(?:new|${id}|[0-9]+)(?:/edit)?)?)$`,"i").test(path)
    || new RegExp(`^yachts(?:/(?:new|harbors|${id}(?:/(?:edit|media|feeds(?:/edit)?))?))?$`,"i").test(path)
    || new RegExp(`^sales/(?:bids(?:/(?:new|${id}(?:/edit)?))?|dossiers(?:/${id})?)$`,"i").test(path)
    || new RegExp(`^planning/(?:tasks(?:/(?:new|${id}(?:/edit)?))?|appointments/(?:new|${id}(?:/edit)?))$`,"i").test(path);
}

export type AdminItem = {nl: string; en: string; path: string; capability: string; parent?: string};
export const permitted = (capabilities: string[], item: AdminItem) => item.capability.split("|").some(key => capabilities.includes(key));
export function adminHref(path: string, locale: "nl" | "en", scopeQuery = "") {
  const section = path.replace(/^\/?admin\//, "");
  const base = `/${locale}/dashboard`;
  return (path === "video-studio" ? base + "/video-studio" : path === "office" ? base + "/office" : base + "/admin/" + section) + scopeQuery;
}

const descriptions: Record<string, [string, string]> = {
  users: ["Accounts, uitnodigingen en toegewezen toegang.", "Accounts, invitations and assigned access."],
  "roles-permissions": ["Rollen, rechten en toegangsbeoordelingen.", "Roles, permissions and access reviews."],
  "forms/reviews": ["Identiteitscontroles en ingediende bewijsstukken.", "Identity reviews and submitted evidence."],
  forms: ["Dynamische formulieren, schema’s en versies.", "Dynamic forms, schemas and versions."],
  contracts: ["Contracten, sjablonen en ondertekening.", "Agreements, templates and signing."],
  workflows: ["Processen, stappen en automatisering.", "Processes, steps and automation."],
  "workflows/reviews": ["Onafhankelijke goedkeuring van processtappen.", "Independent approval of workflow steps."],
  "email-templates": ["Berichtsjablonen en versiegeschiedenis.", "Message templates and version history."],
  content: ["Pagina’s, inhoudsblokken en publicaties.", "Pages, content blocks and publications."],
  media: ["Afbeeldingen, bestanden en merkassets.", "Images, files and brand assets."],
  "video-studio": ["Jachtvideo’s maken en beheren.", "Create and manage yacht videos."],
  analytics: ["Bezoekers, conversies en inzichten.", "Visitors, conversions and insights."],
  keywords: ["Zoektermen en zoekprestaties.", "Search terms and search performance."],
  translations: ["Meertalige inhoud en vertalingen.", "Multilingual content and translations."],
  social: ["Sociale campagnes en herkomst van aanvragen.", "Social campaigns and lead attribution."],
  "legal-pages": ["Privacy, voorwaarden en juridische publicaties.", "Privacy, terms and legal publications."],
  finance: ["Facturen, betalingen en afstemming.", "Invoices, payments and reconciliation."],
  "ops/integrations": ["Externe diensten en verbindingsstatus.", "External services and connection status."],
  "ops/integrations/feeds": ["Jachtfeeds, publicaties en leveringen.", "Yacht feeds, publications and deliveries."],
  office: ["AI-opdrachten, uitvoering en beoordeling.", "AI tasks, execution and review."],
  ai: ["Modelkeuze en routering van AI-opdrachten.", "Model selection and AI task routing."],
  ops: ["Operationeel beheer en kwaliteitscontroles.", "Operations and quality controls."],
  system: ["Systeemstatus, wachtrijen en controles.", "System status, queues and checks."],
  "ops/incidents": ["Fouten onderzoeken en opvolgen.", "Investigate and follow up on errors."],
  audit: ["Activiteiten en controleerbare wijzigingen.", "Activity and auditable changes."],
};
export function adminDescription(item: AdminItem, locale: "nl" | "en") {
  return descriptions[item.path.replace(/^\/?admin\//, "")]?.[locale === "nl" ? 0 : 1] ?? (locale === "nl" ? item.nl : item.en);
}
const item = (path: string, capability: string, en: string, nl = en, parent?: string): AdminItem => ({path, capability, en, nl, parent});
export const adminGroups = [
  {en: "People & Access", nl: "Mensen & toegang", items: [
    item("admin/users", "users.view", "Users", "Gebruikers"),
    item("admin/roles-permissions", "roles.view", "Roles & permissions", "Rollen & rechten"),
  ]},
  {en: "Processes & Documents", nl: "Processen & documenten", items: [
    item("admin/forms", "forms.manage", "Forms", "Formulieren"),
    item("admin/forms/reviews", "kyc.review", "KYC reviews", "KYC-beoordelingen", "admin/forms"),
    item("admin/contracts", "contracts.view|contracts.template_manage", "Contract Studio"),
    item("admin/workflows", "workflows.view", "Workflows"),
    item("admin/workflows/reviews", "workflow_instances.approve", "Reviews", "Beoordelingen", "admin/workflows"),
    item("admin/email-templates", "email_templates.manage", "Email templates", "E-mailsjablonen"),
  ]},
  {en: "Content & Marketing", nl: "Inhoud & marketing", items: [
    item("/admin/content", "pages.view", "CMS / marketing pages", "CMS / marketingpagina’s"),
    item("admin/translations", "pages.view", "Translations", "Vertalingen", "/admin/content"),
    item("admin/legal-pages", "pages.view", "Legal", "Juridisch", "/admin/content"),
    item("/admin/media", "media.view", "Media Studio"),
    item("video-studio", "yachts.update", "AI Video Studio"),
    item("admin/analytics", "analytics.view", "Analytics & AI insights", "Analytics & AI-inzichten"),
    item("admin/keywords", "analytics.view", "Keywords", "Zoekwoorden", "admin/analytics"),
    item("admin/social", "analytics.view", "Social", "Social", "admin/analytics"),
  ]},
  {en: "Finance & Integrations", nl: "Financiën & integraties", items: [
    item("admin/finance", "invoices.view|finance.view", "Finance", "Financiën"),
    item("admin/ops/integrations", "integrations.manage", "Integrations", "Integraties"),
    item("admin/ops/integrations/feeds", "integrations.manage", "Yacht Feed Management", "Jachtfeedbeheer", "admin/ops/integrations"),
  ]},
  {en: "AI & Platform", nl: "AI & platform", items: [
    item("office", "office.view", "AI Office", "AI-kantoor"),
    item("admin/ai", "integrations.manage", "Model router"),
    item("admin/ops", "integrations.manage", "Operations & quality", "Beheer & kwaliteit"),
    item("admin/system", "integrations.manage", "System health", "Systeemoverzicht", "admin/ops"),
    item("admin/ops/queues", "integrations.manage", "Queues", "Wachtrijen", "admin/ops"),
    item("admin/ops/webhooks", "integrations.manage", "Webhook deliveries", "Webhookleveringen", "admin/ops"),
    item("admin/ops/incidents", "integrations.manage", "Errors", "Foutenoverzicht", "admin/ops"),
    item("admin/ops/quality", "integrations.manage", "Quality Center", "Kwaliteitscentrum", "admin/ops"),
    item("admin/audit", "audit.view", "Audit log", "Auditlog", "admin/ops"),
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
