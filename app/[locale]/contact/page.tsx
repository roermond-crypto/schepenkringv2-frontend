import { routeLocale, type LocaleParams } from "../../locale-route";
import { ContactPage } from "../../sk/sk-contact";
import { skMetadata } from "../../sk/sk-page";

export const revalidate = 180;

export async function generateMetadata({ params }: LocaleParams) { return skMetadata("contact", await routeLocale(params)); }
export default async function Page({ params }: LocaleParams) { return <ContactPage locale={await routeLocale(params)} />; }
