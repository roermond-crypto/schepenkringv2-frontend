import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SessionWorkspace } from "../../components/session-workspace";
import "../../workspace.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <SessionWorkspace>{children}</SessionWorkspace>;
}
