import { AuthenticationSecurity } from "../../components/authentication-security";

export const metadata = { title: "Confirm your identity", robots: { index: false, follow: false } };
export default function MfaPage() { return <AuthenticationSecurity />; }
