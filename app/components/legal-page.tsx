import { notFound } from "next/navigation";
import { publishedPage } from "../cms-public";
import { PublishedSections } from "./cms-published-sections";
import { RichView } from "./cms-rich-view";
import { fieldText } from "../cms";
import { pwaBrandName } from "../navigation-brand";
import { navigationCopy } from "../public-navigation";
import { translate, type Locale } from "../i18n";
import "../public-brand.css";

export async function LegalPage({policy, locale}: {policy:string; locale:Locale}) {
  const t = navigationCopy[locale];
  const policies: Record<string,string> = {"cookie-policy":t.cookies, "privacy-policy":t.privacy, "terms-of-service":t.terms};
  if (!policies[policy]) notFound();
  const snapshot = await publishedPage(`/${locale}/legal/${policy}`, locale);
  return <main id="inhoud" className="pb-page pb-legal" lang={locale}>
    <header className="pb-legal-head">
      <div className="pb-wrap pb-wrap-narrow">
        <p className="pb-kicker"><span className="pb-kicker-line" aria-hidden="true" />{t.legal} · {pwaBrandName}</p>
        <h1 className="pb-h1">{fieldText(snapshot?.fields, "hero.title", policies[policy])}</h1>
      </div>
    </header>
    <div className="pb-wrap pb-wrap-narrow pb-prose">
      {snapshot ? <><RichView value={fieldText(snapshot.fields, "body.description", "")} /><PublishedSections snapshot={snapshot} /></> :
        <p role="status" className="pb-notice">{translate(locale, {
          nl: "Het goedgekeurde beleid is momenteel niet beschikbaar. Neem contact op met het team voordat je verdergaat.",
          en: "The approved policy is currently unavailable. Please contact the team before proceeding.",
          de: "Die genehmigte Richtlinie ist derzeit nicht verfügbar. Bitte kontaktieren Sie das Team, bevor Sie fortfahren.",
          fr: "La politique approuvée n’est pas disponible pour le moment. Veuillez contacter l’équipe avant de continuer.",
        })}</p>}
    </div>
  </main>;
}
