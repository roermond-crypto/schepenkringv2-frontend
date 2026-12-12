import { routeLocale, type LocaleParams } from "../../locale-route";
import { SkContentPage, skMetadata } from "../../sk/sk-page";
import { skRouteLd } from "../../sk/sk-route";
import { SkValuationForm } from "../../sk/sk-valuation-form";
import { skOffices } from "../../sk/sk-api";

export const revalidate = 180;

export async function generateMetadata({ params }: LocaleParams) { return skMetadata("taxatie", await routeLocale(params)); }

export default async function Page({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  const offices = (await skOffices()).filter(item => item.branch).map(item => ({ slug: item.slug, name: item.name, id: item.id }));
  return <>
    <SkContentPage pageKey="taxatie" locale={locale} afterHero={<section className="sk-section-tight" style={{ paddingTop: 96 }}><div className="sk-wrap" style={{ maxWidth: 860 }}><SkValuationForm locale={locale} offices={offices} /></div></section>} />
    {skRouteLd("taxatie", locale)}
  </>;
}
