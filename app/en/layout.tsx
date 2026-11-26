import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { PublicSiteChrome } from "../components/public-site-chrome";
import { publicBootstrap } from "../cms-public";
import { mediaPath } from "../cms";

export default async function EnglishLayout({ children }: { children: ReactNode }) {
  const bootstrap = await publicBootstrap("en");
  const logo = mediaPath(bootstrap?.brand.logo_url);
  return <PublicSiteChrome bootstrap={bootstrap} header={<SiteHeader locale="en" logo={logo} bootstrap={bootstrap} />} footer={<SiteFooter locale="en" logo={logo} bootstrap={bootstrap} />}>{children}</PublicSiteChrome>;
}
