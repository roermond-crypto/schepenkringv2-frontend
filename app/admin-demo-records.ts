import type { AdminViewKey } from "./admin-preview-data";

export type DemoRow = { id: string; cells: readonly string[]; categories: readonly string[] };

const records = (rows: readonly (readonly [string, readonly string[], readonly string[]])[]): DemoRow[] =>
  rows.map(([id, categories, cells]) => ({ id, categories, cells }));

export const demoTables: Partial<Record<AdminViewKey, DemoRow[]>> = {
  "admin/tasks": records([
    ["task-101", ["Open"], ["Review Sea Glass listing", "Mara Demo", "18 Nov", "High", "Open"]],
    ["task-102", ["In progress"], ["Confirm Blue Finch inspection", "Elias Demo", "20 Nov", "Normal", "In progress"]],
    ["task-103", ["Completed"], ["Prepare handover checklist", "Nora Demo", "22 Nov", "Normal", "Completed"]],
  ]),
  "admin/users": records([
    ["user-101", ["Employees", "Admins"], ["Mara Demo", "mara@example.test", "12 Sep", "Today", "Administrator", "Active", "Full access"]],
    ["user-102", ["Employees"], ["Elias Demo", "elias@example.test", "16 Sep", "Yesterday", "Broker", "Active", "Fleet and bookings"]],
    ["user-103", ["Partners"], ["Nora Demo", "nora@example.test", "04 Oct", "2 days ago", "Marina partner", "Active", "Harbors"]],
    ["user-104", ["Sellers"], ["Robin Demo", "robin@example.test", "09 Oct", "Yesterday", "Seller", "Active", "Own listings"]],
    ["user-105", ["Buyers"], ["Taylor Demo", "taylor@example.test", "21 Oct", "Today", "Buyer", "Pending", "Own bids"]],
  ]),
  "admin/biddings": records([
    ["bid-101", ["Pending"], ["Sea Glass", "Taylor Demo", "€84,000", "12 Nov", "Pending"]],
    ["bid-102", ["Accepted"], ["Blue Finch", "Casey Demo", "€112,500", "10 Nov", "Accepted"]],
    ["bid-103", ["Declined"], ["North Current", "Avery Demo", "€58,000", "08 Nov", "Declined"]],
  ]),
  "admin/harbors": records([
    ["harbor-101", [], ["Breakwater Point", "Delta district", "Netherlands", "Published"]],
    ["harbor-102", [], ["Northwind Docks", "Coastal district", "Germany", "Draft"]],
    ["harbor-103", [], ["Glasswater Marina", "Lake district", "Netherlands", "Published"]],
  ]),
  "admin/keywords": records([
    ["keyword-101", [], ["Motor yacht", "Vessel type", "Active"]],
    ["keyword-102", [], ["Boat inspection", "Buyer guide", "Active"]],
    ["keyword-103", [], ["Winter berth", "Harbors", "Draft"]],
  ]),
  "admin/yachts": records([
    ["yacht-101", ["Published"], ["Sea Glass", "Robin Demo", "€89,000", "Published"]],
    ["yacht-102", ["Draft"], ["Blue Finch", "Casey Demo", "€119,000", "Draft"]],
    ["yacht-103", ["Sold"], ["North Current", "Avery Demo", "€64,500", "Sold"]],
  ]),
  "admin/observability": records([
    ["obs-101", ["AI Conversations"], ["Buyer guide question", "Demo assistant", "Completed", "12 Nov, 10:24"]],
    ["obs-102", ["Retrieval Logs"], ["Listing guide retrieved", "Demo search", "Completed", "12 Nov, 10:25"]],
    ["obs-103", ["Webhooks"], ["Handover notice", "Demo webhook", "Completed", "12 Nov, 10:40"]],
    ["obs-104", ["Failed Jobs"], ["Image resize", "Demo queue", "Retrying", "12 Nov, 11:06"]],
    ["obs-105", ["Signhost"], ["Agreement prepared", "Demo signing", "Pending", "12 Nov, 11:22"]],
    ["obs-106", ["Documents"], ["Inspection checklist", "Demo documents", "Ready", "12 Nov, 11:30"]],
    ["obs-107", ["API Keys"], ["Test connection checked", "Demo connector", "Active", "12 Nov, 11:41"]],
  ]),
  "admin/integrations": records([
    ["int-101", ["Total", "Active", "Test"], ["Listing feed", "Demo key ···· 0111", "Test", "Active", "All locations"]],
    ["int-102", ["Total", "Live"], ["Marina directory", "Demo key ···· 0222", "Live", "Inactive", "Northwind Docks"]],
    ["int-103", ["Total", "Active", "Test"], ["Signing sandbox", "Demo key ···· 0333", "Test", "Active", "All locations"]],
  ]),
  "admin/errors": records([
    ["err-101", ["Warning"], ["12 Nov, 10:42", "12 Nov, 10:21", "Warning", "Image queue", "Demo", "v2.1", "Thumbnail delayed", "3", "1", "Open", "Media"]],
    ["err-102", ["Error"], ["11 Nov, 16:12", "11 Nov, 16:12", "Error", "Feed import", "Demo", "v2.1", "Feed unavailable", "1", "1", "Resolved", "Integration"]],
    ["err-103", ["Info"], ["11 Nov, 09:10", "11 Nov, 09:08", "Info", "Directory", "Demo", "v2.1", "Refresh queued", "2", "0", "Resolved", "Harbors"]],
  ]),
};

export const demoActivity = [
  { id: "event-101", title: "Sea Glass listing published", description: "Robin Demo · 12 Nov, 11:30", category: "Content" },
  { id: "event-102", title: "Inspection task assigned", description: "Elias Demo · 12 Nov, 10:20", category: "Account" },
  { id: "event-103", title: "Directory import completed", description: "Demo system · 11 Nov, 16:12", category: "System" },
];

export const demoAppointments = [
  { day: 8, time: "10:30", title: "Sea Glass viewing", place: "Breakwater Point" },
  { day: 16, time: "14:00", title: "Blue Finch test sail", place: "Northwind Docks" },
  { day: 23, time: "11:15", title: "North Current handover", place: "Glasswater Marina" },
];

export const demoConversations = [
  { id: "sea-glass", name: "Taylor Demo", subject: "Sea Glass viewing", channel: "Chat", resolved: false, unread: true, assigned: true, messages: ["Can we view Sea Glass this weekend?", "Saturday at 10:30 is available at Breakwater Point."] },
  { id: "blue-finch", name: "Casey Demo", subject: "Blue Finch inspection", channel: "Email", resolved: false, unread: false, assigned: true, messages: ["The inspection checklist is ready for review."] },
  { id: "handover", name: "Avery Demo", subject: "North Current handover", channel: "Contracts", resolved: true, unread: false, assigned: false, messages: ["Both parties confirmed the handover checklist."] },
  { id: "directory", name: "Demo system", subject: "Directory refresh", channel: "System", resolved: false, unread: true, assigned: false, messages: ["The harbor directory refresh completed successfully."] },
];

export const demoPanels: Record<string, readonly [string, string][]> = {
  "30-Day Planner": [["18 Nov", "Sea Glass walkthrough"], ["24 Nov", "Harbor guide post"]],
  Videos: [["Sea Glass tour", "Ready for review"], ["North Current handover", "Draft"]],
  "Event categories": [["Account", "Profile and access updates"], ["Content", "Listing and page updates"]],
  "Icons and colors": [["Account", "Blue"], ["Content", "Teal"], ["System", "Slate"]],
  "Role visibility": [["Administrators", "All events"], ["Brokers", "Assigned activity"]],
  "Locale Overview": [["Dutch", "Ready"], ["English", "In review"], ["German", "Draft"]],
  "Blog Translations": [["Harbor guide", "Dutch and English"], ["Test sail checklist", "Dutch"]],
  "Blog review / approval": [["Harbor guide", "Awaiting review"]],
  "Template Translations": [["Viewing confirmation", "Ready"], ["Handover reminder", "Draft"]],
  "Template review": [["Handover reminder", "Awaiting review"]],
};
