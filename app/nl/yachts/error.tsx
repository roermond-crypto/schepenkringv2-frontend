"use client";
import Link from "next/link";
import "../yacht-market.css";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main id="inhoud" className="reference-width yacht-market"><div className="market-state" role="alert"><h1>Het aanbod kon niet worden geladen</h1><p>Probeer het opnieuw of ga terug naar de jachtcollectie.</p><div className="yacht-market-actions"><button type="button" className="button button-primary" onClick={reset}>Opnieuw proberen</button><Link href="/nl/yachts" className="button button-outline">Alle jachten</Link></div></div></main>;
}
