import { routeLocale, type LocaleParams } from "../../../locale-route";
import { BranchPage, branchMetadata } from "../../../sk/sk-branches";
import { skAll } from "../../../sk/sk-data";

// The reviewed offices are prerendered; public office profiles from the API refresh them and may add offices.
export const revalidate = 180;
export function generateStaticParams() { return skAll.map(item => ({ slug: item.slug })); }
export async function generateMetadata({ params }: LocaleParams<{ slug: string }>) { return branchMetadata((await params).slug, await routeLocale(params)); }
export default async function Page({ params }: LocaleParams<{ slug: string }>) { return <BranchPage slug={(await params).slug} locale={await routeLocale(params)} />; }
