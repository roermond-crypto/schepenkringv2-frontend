import { HomePage } from "../home-page";
import { publishedMetadata, publishedPage } from "../cms-public";
export async function generateMetadata() { return publishedMetadata(await publishedPage("/de", "de")); }
export default function Page() { return <HomePage locale="de" />; }
