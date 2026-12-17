"use client";

import { useEffect, useState, type ComponentType } from "react";

type Parts = { Consent: ComponentType; Tracking: ComponentType };

/**
 * Consent banner + interaction tracking, fetched after the page has finished loading so the analytics code
 * never competes with the first render. Nothing is tracked before consent anyway (default consent is denied).
 */
export function DeferredAnalytics() {
  const [parts, setParts] = useState<Parts | null>(null);
  useEffect(() => {
    let active = true;
    const start = () => void Promise.all([import("./analytics-consent"), import("./yacht-analytics")])
      .then(([consent, tracking]) => { if (active) setParts({ Consent: consent.AnalyticsConsent, Tracking: tracking.YachtInteractionTracking }); });
    const later = () => typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 300);
    if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
    return () => { active = false; window.removeEventListener("load", later); };
  }, []);
  if (!parts) return null;
  return <><parts.Consent /><parts.Tracking /></>;
}
