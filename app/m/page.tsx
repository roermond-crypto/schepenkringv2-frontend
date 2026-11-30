import { MagicLink } from "../components/magic-link";
export const metadata = { title: "Beveiligde link", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default function Page() { return <MagicLink />; }
