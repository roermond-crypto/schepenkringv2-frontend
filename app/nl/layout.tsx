import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "../components/site-chrome";

export default function DutchLayout({ children }: { children: ReactNode }) {
  return <><SiteHeader />{children}<SiteFooter /></>;
}
