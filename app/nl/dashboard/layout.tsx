import type { ReactNode } from "react";
import { SessionWorkspace } from "../../components/session-workspace";
import "../../workspace.css";

export const metadata = { robots: { index: false, follow: false } };

export default function DutchDashboardLayout({ children }: { children: ReactNode }) {
  return <SessionWorkspace locale="nl">{children}</SessionWorkspace>;
}
