import { routeLocale, type LocaleParams } from "../../locale-route";
import { NewsPage } from "../../sk/sk-contact";
import { skMetadata } from "../../sk/sk-page";

export async function generateMetadata({ params }: LocaleParams) { return skMetadata("nieuws", await routeLocale(params)); }
export default async function Page({ params }: LocaleParams) { return <NewsPage locale={await routeLocale(params)} />; }
