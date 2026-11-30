import type { Metadata } from "next";
import { Suspense } from "react";
import { JourneyDemo } from "../../components/journey-demo";
import { routeLocale, type LocaleParams } from "../../locale-route";
import "../../journeys.css";

export const metadata: Metadata = { title: "Verkoop & aankoop | NauticSecure demo", robots: { index: false, follow: false } };

export default async function JourneyPage({ params }: LocaleParams) {
  await routeLocale(params, ["nl"]);
  return <Suspense fallback={<main id="inhoud" className="journey-loading">Je werkruimte openen…</main>}><JourneyDemo /></Suspense>;
}
