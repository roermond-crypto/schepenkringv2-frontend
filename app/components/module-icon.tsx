import { CalendarDays, Handshake, LayoutDashboard, MessageSquare, Ship, type LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = { "": LayoutDashboard, "/yachts": Ship, "/sales": Handshake, "/planning": CalendarDays, "/messages": MessageSquare };

/** Icon for a main module tab; only displayed in the mobile tab bar. */
export function ModuleIcon({ path }: { path: string }) {
  const Icon = icons[path] ?? LayoutDashboard;
  return <Icon className="ns-nav-icon" size={22} strokeWidth={1.8} aria-hidden="true" />;
}
