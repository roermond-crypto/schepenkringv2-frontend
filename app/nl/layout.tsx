import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { PublicSiteChrome } from "../components/public-site-chrome";
import { publicBootstrap } from "../cms-public";
import { mediaPath } from "../cms";

export default async function DutchLayout({ children }: { children: ReactNode }) {
  const bootstrap = await publicBootstrap("nl");
  const logo = mediaPath(bootstrap?.brand.logo_url);
  return <PublicSiteChrome bootstrap={bootstrap} header={<SiteHeader logo={logo} bootstrap={bootstrap} />} footer={<SiteFooter logo={logo} bootstrap={bootstrap} />}>{children}</PublicSiteChrome>;
}
