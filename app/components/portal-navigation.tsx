import Link from "next/link";
import {usePathname} from "next/navigation";
import {mainModules, navLabel} from "../navigation";
import { ModuleIcon } from "./module-icon";
import type { Account, Role } from "../api-client";
import type { Locale } from "../i18n";

export function portalFor(account: Account, role?: Role) {
  const key = role?.key === "location_staff" || role?.key === "location_manager" ? "harbour" : role?.key;
  return account.portals?.find(portal => portal.key === key && portal.scopes.some(scope => scope.scope_type === role?.scope_type && scope.scope_id === role?.scope_id));
}
/** `/me` portal menu keys (backend PortalNavigation) that open one of the dashboard's main modules. */
const menuModules: Record<string, string> = { dashboard: "", marketplace: "/yachts", yachts: "/yachts", sell_yacht: "/yachts", cases: "/sales", offers: "/sales", calendar: "/planning", inbox: "/messages" };

/**
 * Header tabs driven by the portal definition from `/me`: only the modules its menu grants (an onboarding
 * portal shows just the overview). Without any portal definition the default module registry stays as before.
 */
export function portalModules(account: Account, role?: Role) {
  const portals = account.portals ?? [];
  const active = portalFor(account, role);
  const menu = active ? active.menu : role ? [] : portals.flatMap(portal => portal.menu);
  if (!active && (role || !portals.length)) return mainModules;
  const allowed = new Set(["", ...menu.map(item => menuModules[item.key]).filter((path): path is string => path !== undefined)]);
  return mainModules.filter(item => allowed.has(item.path));
}

export function PortalNavigation({account, role, locale, scopeQuery = ""}: {account:Account; role?:Role; locale:Locale; scopeQuery?:string}) {
  const pathname = usePathname();
  const params = new URLSearchParams(scopeQuery);
  if (role) params.set("portal_role", [role.key,role.scope_type,role.scope_id].join(":"));
  const base = `/${locale}/dashboard`;
  return <>{portalModules(account, role).map(item => <Link prefetch={false} key={item.path}
    href={base + item.path + (params.size ? "?" + params : "")}
    aria-current={(item.path ? pathname.startsWith(base + item.path) : pathname === base) ? "page" : undefined}>
    <ModuleIcon path={item.path} /><span className="ns-nav-label">{navLabel(item, locale)}</span>
  </Link>)}</>;
}
