import { routeLocale, type LocaleParams } from "../../locale-route";
import { SkContentPage, skMetadata } from "../../sk/sk-page";
import { SkSoldArchive } from "../../sk/sk-sold";
import { skRouteLd } from "../../sk/sk-route";

type Props = LocaleParams & { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props) {
  const metadata = await skMetadata("verkochte-boten", await routeLocale(params));
  // Older archive pages (?vanaf=) are reachable for visitors but the first page is the canonical one.
  return (await searchParams).vanaf ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await routeLocale(params);
  const { vanaf } = await searchParams;
  return <>
    <SkContentPage pageKey="verkochte-boten" locale={locale}><SkSoldArchive locale={locale} from={typeof vanaf === "string" ? vanaf : undefined} /></SkContentPage>
    {skRouteLd("verkochte-boten", locale)}
  </>;
}
