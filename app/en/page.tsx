import { HomePage } from "../home-page";
import { publishedMetadata, publishedPage } from "../cms-public";
export async function generateMetadata() { return publishedMetadata(await publishedPage("/en", "en")); }
export default function Page() { return <HomePage locale="en" />; }
