import type { Locale } from "./i18n";
export type AdminView = {
  label: string;
  title: string;
  description: string;
  kind: "overview" | "table" | "calendar" | "chat" | "profile" | "settings" | "cards" | "timeline" | "marketing";
  columns?: readonly string[];
  options?: readonly string[];
  search?: string;
  action?: string;
  items?: readonly string[];
  filterStyle?: "tabs" | "summary";
};

export const adminViews = {
  "admin/finance": { label: "Finance", title: "Financial control", description: "Invoices, payments, refunds and reconciliation.", kind: "cards" },
  invoices: { label: "My invoices & payments", title: "My invoices & payments", description: "Your invoices and verified payment status.", kind: "cards" },
  "admin/contracts": { label: "Contract Studio", title: "Contract Studio", description: "Approved legal templates, immutable PDFs and verified signing evidence.", kind: "cards" },
  documents: { label: "My documents", title: "My documents", description: "Your private agreements and verified signing status.", kind: "cards" },
  admin: { label: "Overview", title: "Admin Overview", description: "Platform activity and operational shortcuts.", kind: "overview" },
  "admin/tasks": { label: "Assign Tasks", title: "Task Oversight", description: "Review assignments and track progress across the team.", kind: "table", columns: ["Task", "Assigned to", "Due date", "Priority", "Status", "Actions"], options: ["All statuses", "Open", "In progress", "Completed"], search: "Search tasks", action: "New task" },
  "admin/schedule": { label: "Appointments", title: "Sailing Schedule", description: "Review upcoming appointments, bookings, and test drives.", kind: "calendar", action: "New appointment" },
  "admin/users": { label: "View Users", title: "Personnel Command", description: "Review platform users, roles, and verification status.", kind: "table", columns: ["Full name", "Email address", "Member since", "Last login", "Clearance", "Account status", "Page access control", "Actions"], options: ["Employees", "Admins", "Partners", "Sellers", "Buyers"], search: "Search manifest", action: "Provision new", filterStyle: "summary" },
  "admin/roles-permissions": { label: "Roles & permissions", title: "Roles & permissions", description: "Manage access to this platform.", kind: "settings" },
  "admin/biddings": { label: "My bids", title: "Bid Management", description: "Review bids and follow their progress.", kind: "table", columns: ["Yacht", "Bidder", "Amount", "Submitted", "Status", "Actions"], options: ["All statuses", "Pending", "Accepted", "Declined"], search: "Search bids" },
  "admin/harbors": { label: "Harbors", title: "Harbors", description: "Review harbors and their directory details.", kind: "table", columns: ["Harbor", "Location", "Country", "Status", "Actions"], search: "Search harbors", action: "Add harbor" },
  "admin/keywords": { label: "Keywords", title: "Keywords", description: "Review on-site search terms and organic search queries.", kind: "table", columns: ["Keyword", "Category", "Status", "Actions"], search: "Search keywords", action: "Add keyword" },
  "admin/yachts": { label: "Yachts", title: "Registry Command", description: "Review yacht listings and intake status.", kind: "table", columns: ["Yacht", "Owner", "Price", "Status", "Actions"], options: ["All statuses", "Draft", "Published", "Sold"], search: "Search yachts" },
  chat: { label: "Chat", title: "Messages", description: "Browse conversations and follow-ups.", kind: "chat", options: ["All", "Unread", "Chat", "Email", "System", "Contracts", "Signhost", "Errors", "Resolved", "Assigned to me"] },
  account: { label: "Account Settings", title: "Profile Identity", description: "Review account and profile settings.", kind: "profile" },
  "admin/social": { label: "Social Automation", title: "Social Automation", description: "Review the leads and sales attributed to social campaigns.", kind: "cards", items: ["30-Day Planner", "Videos"], action: "Create plan" },
  "admin/timeline-settings": { label: "Timeline Settings", title: "Timeline Settings", description: "Filter the audit timeline and preview it with or without request IDs.", kind: "settings", items: ["Event categories", "Icons and colors", "Role visibility"] },
  "admin/observability": { label: "Observability", title: "Observability", description: "Review activity across AI, webhooks, jobs, and connected services.", kind: "table", columns: ["Event", "Source", "Status", "Timestamp"], options: ["AI Conversations", "Retrieval Logs", "Webhooks", "Failed Jobs", "Signhost", "Documents", "API Keys"], search: "Search activity", filterStyle: "tabs" },
  "admin/integrations": { label: "Integrations", title: "Integrations", description: "Review connected tools and platform feeds.", kind: "table", columns: ["Type / label", "Credentials", "Env", "Status", "Location", "Actions"], options: ["Total", "Active", "Live", "Test"], action: "Add integration", filterStyle: "summary" },
  "admin/marketing": { label: "Marketing Pages", title: "Marketing Pages", description: "Review the homepage and the buying and selling pages.", kind: "marketing" },
  "admin/errors": { label: "Errors Center", title: "Errors Control Center", description: "Review failed jobs, requests, and runtime issues.", kind: "table", columns: ["Last seen", "First seen", "Level", "Source", "Environment", "Release", "Issue", "Events", "Affected", "Status", "Category", "Actions"], options: ["All levels", "Error", "Warning", "Info"], search: "Search issues" },
  "admin/translations": { label: "Translations", title: "Translation Control Center", description: "Review language coverage and content awaiting approval.", kind: "cards", items: ["Locale Overview", "Blog Translations", "Blog review / approval", "Template Translations", "Template review"] },
  "admin/audit": { label: "Audit Log", title: "Audit timeline", description: "Review activity and changes recorded by the platform.", kind: "timeline", options: ["All activity", "Account", "Content", "System"], search: "Search activity" },
  "admin/legal-pages": { label: "Legal pages", title: "Legal pages", description: "Review the privacy, cookie, and terms pages for each language.", kind: "settings", items: ["Privacy policy", "Cookie policy", "Terms of service"], options: ["Dutch", "English", "German"], action: "New page" },
  "admin/forms": { label: "Forms", title: "Forms", description: "Create form definitions and manage their versions and published schemas.", kind: "table" },
  "admin/workflows": { label: "Workflows", title: "Workflows & onboarding", description: "Build, validate and publish role-specific journeys.", kind: "cards" },
  "admin/workflows/reviews": { label: "Workflow approvals", title: "Workflow approval queue", description: "Record independent workflow decisions.", kind: "table" },
  "admin/email-templates": { label: "Email templates", title: "Email templates", description: "Create localized, versioned messages.", kind: "cards" },
  "admin/forms/reviews": { label: "KYC reviews", title: "KYC reviews", description: "Review buyer and seller submissions and record verification decisions.", kind: "table" },
  "office": { label: "AI Office", title: "AI Office", description: "Review the work your office needs to do.", kind: "cards" },
  "admin/ops": { label: "Operations & Quality", title: "Operations & Quality", description: "Check integrations, queues, incidents and quality evidence.", kind: "cards" },
  "admin/ops/integrations": { label: "Integration health", title: "Integration health", description: "Review recorded operations data.", kind: "table" },
  "admin/ops/incidents": { label: "Incidents", title: "Incidents", description: "Review recorded operations data.", kind: "table" },
  "admin/ops/queues": { label: "Queues", title: "Queues", description: "Review recorded operations data.", kind: "table" },
  "admin/ops/webhooks": { label: "Webhook deliveries", title: "Webhook deliveries", description: "Review recorded operations data.", kind: "table" },
  "admin/ops/quality": { label: "Quality Center", title: "Quality Center", description: "Review recorded operations data.", kind: "table" },
  "admin/ai": { label: "Model Router", title: "Model Router", description: "Manage routing, budgets and recorded usage.", kind: "settings" },
} as const satisfies Record<string, AdminView>;

export type AdminViewKey = keyof typeof adminViews;

const dutchLabels: Record<AdminViewKey, string> = {
  "admin/finance": "Financiën",
  invoices: "Mijn facturen en betalingen",
  "admin/contracts": "Contract Studio",
  documents: "Mijn documenten",
  admin: "Overzicht",
  "admin/tasks": "Taken toewijzen",
  "admin/schedule": "Afspraken",
  "admin/users": "Gebruikers",
  "admin/roles-permissions": "Rollen en rechten",
  "admin/biddings": "Biedingen",
  "admin/harbors": "Jachthavens",
  "admin/keywords": "Zoekwoorden",
  "admin/yachts": "Jachten",
  chat: "Berichten",
  account: "Accountinstellingen",
  "admin/social": "Sociale media",
  "admin/timeline-settings": "Tijdlijninstellingen",
  "admin/observability": "Systeemoverzicht",
  "admin/integrations": "Integraties",
  "admin/marketing": "Marketingpagina’s",
  "admin/errors": "Foutenoverzicht",
  "admin/translations": "Vertalingen",
  "admin/audit": "Activiteitenlogboek",
  "admin/legal-pages": "Juridische pagina’s",
  "admin/forms": "Formulieren",
  "admin/workflows": "Workflows",
  "admin/workflows/reviews": "Workflowbeoordelingen",
  "admin/email-templates": "E-mailtemplates",
  "admin/forms/reviews": "KYC-beoordelingen",
  "office": "AI-kantoor",
  "admin/ops": "Beheer en kwaliteit",
  "admin/ops/integrations": "Integraties",
  "admin/ops/incidents": "Incidenten",
  "admin/ops/queues": "Wachtrijen",
  "admin/ops/webhooks": "Webhooks",
  "admin/ops/quality": "Kwaliteitscentrum",
  "admin/ai": "Modelrouter",
};

const germanLabels: Record<AdminViewKey, string> = {
  "admin/finance": "Finanzen",
  invoices: "Meine Rechnungen und Zahlungen",
  "admin/contracts": "Vertragsstudio",
  documents: "Meine Dokumente",
  admin: "Übersicht",
  "admin/tasks": "Aufgaben zuweisen",
  "admin/schedule": "Termine",
  "admin/users": "Benutzer",
  "admin/roles-permissions": "Rollen und Berechtigungen",
  "admin/biddings": "Angebote",
  "admin/harbors": "Yachthäfen",
  "admin/keywords": "Suchbegriffe",
  "admin/yachts": "Yachten",
  chat: "Nachrichten",
  account: "Kontoeinstellungen",
  "admin/social": "Soziale Medien",
  "admin/timeline-settings": "Zeitleisteneinstellungen",
  "admin/observability": "Systemübersicht",
  "admin/integrations": "Integrationen",
  "admin/marketing": "Marketingseiten",
  "admin/errors": "Fehlerübersicht",
  "admin/translations": "Übersetzungen",
  "admin/audit": "Aktivitätsprotokoll",
  "admin/legal-pages": "Rechtliche Seiten",
  "admin/forms": "Formulare",
  "admin/workflows": "Workflows",
  "admin/workflows/reviews": "Workflow-Prüfungen",
  "admin/email-templates": "E-Mail-Vorlagen",
  "admin/forms/reviews": "KYC-Prüfungen",
  "office": "KI-Büro",
  "admin/ops": "Betrieb und Qualität",
  "admin/ops/integrations": "Integrationen",
  "admin/ops/incidents": "Vorfälle",
  "admin/ops/queues": "Warteschlangen",
  "admin/ops/webhooks": "Webhooks",
  "admin/ops/quality": "Qualitätszentrum",
  "admin/ai": "Modell-Router",
};

export function adminLabel(key: AdminViewKey, locale: Locale) {
  return locale === "nl" ? dutchLabels[key] : locale === "de" ? germanLabels[key] : adminViews[key].label;
}

export const sidebarViews = [
  "admin", "admin/tasks", "admin/schedule", "admin/users", "admin/biddings",
  "admin/harbors", "admin/keywords", "admin/yachts", "chat", "account",
] as const satisfies readonly AdminViewKey[];

export const quickViews = [
  "admin/social", "admin/timeline-settings", "admin/observability", "admin/integrations",
  "admin/marketing", "admin/errors", "admin/translations", "admin/audit", "admin/legal-pages",
] as const satisfies readonly AdminViewKey[];
