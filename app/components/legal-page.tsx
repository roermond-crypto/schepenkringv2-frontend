import { notFound } from "next/navigation";
import { publishedPage } from "../cms-public";
import { PublishedSections } from "./cms-sections";
import { fieldText } from "../cms";
import { pwaBrandName } from "../navigation-brand";
import { navigationCopy } from "../public-navigation";
import type { Locale } from "../i18n";

export async function LegalPage({policy, locale}: {policy:string; locale:Locale}) {
  const t = navigationCopy[locale];
  const policies: Record<string,string> = {"cookie-policy":t.cookies, "privacy-policy":t.privacy, "terms-of-service":t.terms};
  if (!policies[policy]) notFound();
  const snapshot = await publishedPage(`/${locale}/legal/${policy}`, locale);
  return <main id="inhoud" className="container" style={{paddingBlock:64}}>
    <h1>{fieldText(snapshot?.fields, "hero.title", `${policies[policy]} · ${pwaBrandName}`)}</h1>
    {snapshot ? <><p style={{whiteSpace:"pre-wrap"}}>{fieldText(snapshot.fields, "body.description", "")}</p><PublishedSections snapshot={snapshot} /></> :
      <p role="status">{locale === "de" ? "Die genehmigte Richtlinie ist derzeit nicht verfügbar. Bitte kontaktieren Sie das Team, bevor Sie fortfahren." : locale === "en" ? "The approved policy is currently unavailable. Please contact the team before proceeding." : "Het goedgekeurde beleid is momenteel niet beschikbaar. Neem contact op met het team voordat je verdergaat."}</p>}
  </main>;
}
