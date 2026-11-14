import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "../../components/admin-shell";
import "../../admin-preview.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
