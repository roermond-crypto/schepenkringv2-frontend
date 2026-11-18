import type { Metadata } from "next";
import { DashboardHome } from "../../components/dashboard-pages";

export const metadata: Metadata = {
  title: "Overzicht | NauticSecure",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <DashboardHome locale="nl" />;
}
