import { routeLocale, type LocaleParams } from "../../locale-route";
import { BranchesPage, branchesMetadata } from "../../sk/sk-branches";

export const revalidate = 180;

export async function generateMetadata({ params }: LocaleParams) { return branchesMetadata(await routeLocale(params)); }
export default async function Page({ params }: LocaleParams) { return <BranchesPage locale={await routeLocale(params)} />; }
