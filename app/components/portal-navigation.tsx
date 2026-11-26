import Link from "next/link";
import {usePathname} from "next/navigation";
import {mainModules} from "../navigation";
import type { Account, Role } from "../api-client";

export function portalFor(account: Account, role?: Role) {
  const key = role?.key === "location_staff" || role?.key === "location_manager" ? "harbour" : role?.key;
  return account.portals?.find(portal => portal.key === key && portal.scopes.some(scope => scope.scope_type === role?.scope_type && scope.scope_id === role?.scope_id));
}
export function PortalNavigation({account, role, locale, scopeQuery = ""}: {account:Account; role?:Role; locale:"en"|"nl"; scopeQuery?:string}) {
  const pathname = usePathname();
  const params = new URLSearchParams(scopeQuery);
  if (role) params.set("portal_role", [role.key,role.scope_type,role.scope_id].join(":"));
  const base = `/${locale}/dashboard`;
  return <>{mainModules.map(item => <Link prefetch={false} key={item.path}
    href={base + item.path + (params.size ? "?" + params : "")}
    aria-current={(item.path ? pathname.startsWith(base + item.path) : pathname === base) ? "page" : undefined}>
    {locale === "nl" ? item.nl : item.en}
  </Link>)}</>;
}
