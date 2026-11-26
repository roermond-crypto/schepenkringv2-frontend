import { AuthenticationSecurity } from "../../../components/authentication-security";

export const metadata = { title: "Passkeys", robots: { index: false, follow: false } };
export default function PasskeysPage() { return <AuthenticationSecurity settings passkeys />; }
