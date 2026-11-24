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
  return /^(admin|account\/security|messages|sales|planning)$/.test(path)
    || new RegExp(`^yachts(?:/(?:new|harbors|${id}(?:/(?:edit|media|feeds))?))?$`,"i").test(path)
    || new RegExp(`^sales/(?:bids(?:/(?:new|${id}(?:/edit)?))?|dossiers(?:/${id})?)$`,"i").test(path)
    || new RegExp(`^planning/(?:tasks(?:/(?:new|${id}(?:/edit)?))?|appointments/(?:new|${id}(?:/edit)?))$`,"i").test(path);
}

export type AdminItem = {nl: string; en: string; path: string; capability: string};
export const permitted = (capabilities: string[], item: AdminItem) => item.capability.split("|").some(key => capabilities.includes(key));
const item = (path: string, capability: string, en: string, nl = en): AdminItem => ({path, capability, en, nl});
export const adminGroups = [
  {en: "People & Access", nl: "Mensen & toegang", items: [
    item("admin/users", "users.view", "Users", "Gebruikers"),
    item("admin/roles-permissions", "roles.view", "Roles & permissions", "Rollen & rechten"),
    item("admin/forms/reviews", "kyc.review", "KYC reviews", "KYC-beoordelingen"),
  ]},
  {en: "Processes & Documents", nl: "Processen & documenten", items: [
    item("admin/forms", "forms.manage", "Forms", "Formulieren"),
    item("admin/contracts", "contracts.view|contracts.template_manage", "Contract Studio"),
    item("admin/workflows", "workflows.view", "Workflows"),
    item("admin/workflows/reviews", "workflow_instances.approve", "Reviews", "Beoordelingen"),
    item("admin/email-templates", "email_templates.manage", "Email templates", "E-mailsjablonen"),
  ]},
  {en: "Content & Marketing", nl: "Inhoud & marketing", items: [
    item("/admin/content", "pages.view", "CMS / marketing pages", "CMS / marketingpagina’s"),
    item("/admin/media", "media.view", "Media Studio"),
    item("admin/keywords", "analytics.view", "Keywords", "Zoekwoorden"),
    item("admin/translations", "pages.view", "Translations", "Vertalingen"),
    item("admin/social", "analytics.view", "Social"),
    item("admin/legal-pages", "pages.view", "Legal", "Juridisch"),
  ]},
  {en: "Finance & Integrations", nl: "Financiën & integraties", items: [
    item("admin/finance", "invoices.view|finance.view", "Finance", "Financiën"),
    item("admin/ops/integrations", "integrations.manage", "Integrations", "Integraties"),
  ]},
  {en: "AI & Platform", nl: "AI & platform", items: [
    item("office", "office.view", "AI Office", "AI-kantoor"),
    item("admin/ai", "integrations.manage", "Model router"),
    item("admin/ops", "integrations.manage", "Operations / system health / errors", "Operations / systeemstatus / fouten"),
    item("admin/audit", "audit.view", "Audit log", "Auditlog"),
  ]},
] as const;
