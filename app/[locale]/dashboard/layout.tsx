import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SessionWorkspace } from "../../components/session-workspace";
import { workspaceLocale } from "../../locale-route";
import "../../workspace.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  return <SessionWorkspace locale={await workspaceLocale(params)}>{children}</SessionWorkspace>;
}
