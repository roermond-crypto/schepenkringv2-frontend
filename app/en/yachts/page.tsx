import YachtsPage from "../../nl/yachts/page";
import type { SearchParams } from "../../marketplace";
export const metadata = {title:"Yachts for sale"};
export default function Page({searchParams}: {searchParams:Promise<SearchParams>}) {
  return <><p role="status" lang="en" className="cms-translation-note">The yacht catalogue is currently available in Dutch.</p><div lang="nl"><YachtsPage searchParams={searchParams} /></div></>;
}
