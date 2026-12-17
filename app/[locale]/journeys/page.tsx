import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JourneyDemo } from "../../components/journey-demo";
import { routeLocale, type LocaleParams } from "../../locale-route";
import "../../journeys.css";

export const metadata: Metadata = { title: "Verkoop & aankoop | Schepenkring demo", robots: { index: false, follow: false } };

/**
 * Browser-only walkthrough with fictitious records. It is never served unless a demo/dev deployment opts in
 * with NAUTICSECURE_JOURNEY_DEMO=1 (server-side, read at request/build time); production answers 404.
 */
const journeyDemoEnabled = () => process.env.NAUTICSECURE_JOURNEY_DEMO === "1";

export default async function JourneyPage({ params }: LocaleParams) {
  if (!journeyDemoEnabled()) notFound();
  await routeLocale(params, ["nl"]);
  return <Suspense fallback={<main id="inhoud" className="journey-loading">Je werkruimte openen…</main>}><JourneyDemo /></Suspense>;
}
