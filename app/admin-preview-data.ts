export const adminBase = "/en/dashboard";
export const adminHome = `${adminBase}/admin`;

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
  admin: { label: "Overview", title: "Admin Overview", description: "Platform activity and operational shortcuts.", kind: "overview" },
  "admin/tasks": { label: "Assign Tasks", title: "Task Oversight", description: "Review assignments and track progress across the team.", kind: "table", columns: ["Task", "Assigned to", "Due date", "Priority", "Status", "Actions"], options: ["All statuses", "Open", "In progress", "Completed"], search: "Search tasks", action: "New task" },
  "admin/schedule": { label: "Appointments", title: "Sailing Schedule", description: "Review upcoming appointments, bookings, and test drives.", kind: "calendar", action: "New appointment" },
  "admin/users": { label: "View Users", title: "Personnel Command", description: "Review platform users, roles, and verification status.", kind: "table", columns: ["Full name", "Email address", "Member since", "Last login", "Clearance", "Account status", "Page access control", "Actions"], options: ["Employees", "Admins", "Partners", "Sellers", "Buyers"], search: "Search manifest", action: "Provision new", filterStyle: "summary" },
  "admin/biddings": { label: "My bids", title: "Bid Management", description: "Review bids and follow their progress.", kind: "table", columns: ["Yacht", "Bidder", "Amount", "Submitted", "Status", "Actions"], options: ["All statuses", "Pending", "Accepted", "Declined"], search: "Search bids" },
  "admin/harbors": { label: "Harbors", title: "Harbors", description: "Review harbors and their directory details.", kind: "table", columns: ["Harbor", "Location", "Country", "Status", "Actions"], search: "Search harbors", action: "Add harbor" },
  "admin/keywords": { label: "Keywords", title: "Keywords", description: "Review keywords used in the platform.", kind: "table", columns: ["Keyword", "Category", "Status", "Actions"], search: "Search keywords", action: "Add keyword" },
  "admin/yachts": { label: "Yachts", title: "Registry Command", description: "Review yacht listings and intake status.", kind: "table", columns: ["Yacht", "Owner", "Price", "Status", "Actions"], options: ["All statuses", "Draft", "Published", "Sold"], search: "Search yachts" },
  chat: { label: "Chat", title: "Messages", description: "Browse conversations and follow-ups.", kind: "chat", options: ["All", "Unread", "Chat", "Email", "System", "Contracts", "Signhost", "Errors", "Resolved", "Assigned to me"] },
  account: { label: "Account Settings", title: "Profile Identity", description: "Review account and profile settings.", kind: "profile" },
  "admin/social": { label: "Social Automation", title: "Social Automation", description: "Review social publishing workflows and video plans.", kind: "cards", items: ["30-Day Planner", "Videos"], action: "Create plan" },
  "admin/timeline-settings": { label: "Timeline Settings", title: "Timeline Settings", description: "Review how audit events appear and who can view them.", kind: "settings", items: ["Event categories", "Icons and colors", "Role visibility"] },
  "admin/observability": { label: "Observability", title: "Observability", description: "Review activity across AI, webhooks, jobs, and connected services.", kind: "table", columns: ["Event", "Source", "Status", "Timestamp"], options: ["AI Conversations", "Retrieval Logs", "Webhooks", "Failed Jobs", "Signhost", "Documents", "API Keys"], search: "Search activity", filterStyle: "tabs" },
  "admin/integrations": { label: "Integrations", title: "Integrations", description: "Review connected tools and platform feeds.", kind: "table", columns: ["Type / label", "Credentials", "Env", "Status", "Location", "Actions"], options: ["Total", "Active", "Live", "Test"], action: "Add integration", filterStyle: "summary" },
  "admin/marketing": { label: "Marketing Pages", title: "Marketing Pages", description: "Review the homepage and the buying and selling pages.", kind: "marketing" },
  "admin/errors": { label: "Errors Center", title: "Errors Control Center", description: "Review failed jobs, requests, and runtime issues.", kind: "table", columns: ["Last seen", "First seen", "Level", "Source", "Environment", "Release", "Issue", "Events", "Affected", "Status", "Category", "Actions"], options: ["All levels", "Error", "Warning", "Info"], search: "Search issues" },
  "admin/translations": { label: "Translations", title: "Translation Control Center", description: "Review language coverage and content awaiting approval.", kind: "cards", items: ["Locale Overview", "Blog Translations", "Blog review / approval", "Template Translations", "Template review"] },
  "admin/audit": { label: "Audit Log", title: "Audit timeline", description: "Review activity and changes recorded by the platform.", kind: "timeline", options: ["All activity", "Account", "Content", "System"], search: "Search activity" },
  "admin/legal-pages": { label: "Legal pages", title: "Legal pages", description: "Review the privacy, cookie, and terms pages for each language.", kind: "settings", items: ["Privacy policy", "Cookie policy", "Terms of service"], options: ["Dutch", "English", "German"], action: "New page" },
} as const satisfies Record<string, AdminView>;

export type AdminViewKey = keyof typeof adminViews;

export const sidebarViews = [
  "admin", "admin/tasks", "admin/schedule", "admin/users", "admin/biddings",
  "admin/harbors", "admin/keywords", "admin/yachts", "chat", "account",
] as const satisfies readonly AdminViewKey[];

export const quickViews = [
  "admin/social", "admin/timeline-settings", "admin/observability", "admin/integrations",
  "admin/marketing", "admin/errors", "admin/translations", "admin/audit", "admin/legal-pages",
] as const satisfies readonly AdminViewKey[];
