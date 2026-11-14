import type { Metadata } from "next";
import { DashboardPreview } from "../../components/dashboard-preview";
import "../../account.css";

export const metadata: Metadata = {
  title: "Dashboardvoorbeeld | NauticSecure",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <DashboardPreview />;
}
