import YachtsPage from "../../nl/yachts/page";
import type { SearchParams } from "../../marketplace";
export const metadata = {title:"Yachten zum Verkauf"};
export default function Page({searchParams}:{searchParams:Promise<SearchParams>}){return <><p role="status" lang="de" className="cms-translation-note">Der Yachtkatalog ist derzeit auf Niederländisch verfügbar.</p><div lang="nl"><YachtsPage searchParams={searchParams}/></div></>;}
