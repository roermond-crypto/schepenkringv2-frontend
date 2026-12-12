import { routeLocale, type LocaleParams } from "../../../locale-route";
import { HoursPage } from "../../../sk/sk-contact";
import { skMetadata } from "../../../sk/sk-page";

export const revalidate = 180;

export async function generateMetadata({ params }: LocaleParams) { return skMetadata("contact/openingstijden", await routeLocale(params)); }
export default async function Page({ params }: LocaleParams) { return <HoursPage locale={await routeLocale(params)} />; }
