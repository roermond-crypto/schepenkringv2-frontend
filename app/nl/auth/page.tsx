import { redirect } from "next/navigation";
import Link from "next/link";
import type { SearchParams } from "../../marketplace";
export const metadata={title:"Inloggen",robots:{index:false,follow:false}};
export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const input = await searchParams;
  const routes: Record<string, string> = { register: "/nl/signup", invite: "/nl/invitations/accept", reset: "/nl/reset-password", recover: "/nl/forgot-password", verify: "/nl/verify-email" };
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item)); else if (value) query.set(key, value);
  }
  const mode = typeof input.mode === "string" ? input.mode : "";
  // Recovery and invitation tokens are both 64 characters. Never guess their purpose.
  if (input.token && !routes[mode] && !input.invitation) return <main id="inhoud" className="reference-width yacht-market"><h1>Beveiligde link openen</h1><p>Kies waarvoor je deze link hebt ontvangen. Je token wordt pas na bevestiging van het formulier gebruikt.</p><p><Link href={routes.invite + "?" + query}>Uitnodiging accepteren</Link></p><p><Link href={routes.reset + "?" + query}>Wachtwoord herstellen</Link></p></main>;
  const destination = routes[mode] ?? (input.invitation ? routes.invite : "/nl/login");
  redirect(destination + (query.size ? "?" + query : ""));
}
