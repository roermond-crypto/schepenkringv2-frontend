import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { PublicSiteChrome } from "../components/public-site-chrome";
import { primaryLogo } from "../cms-public";

export default async function DutchLayout({ children }: { children: ReactNode }) {
  const logo = await primaryLogo();
  return <PublicSiteChrome header={<SiteHeader logo={logo} />} footer={<SiteFooter logo={logo} />}>{children}</PublicSiteChrome>;
}
