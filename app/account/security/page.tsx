import { AuthenticationSecurity } from "../../components/authentication-security";

export const metadata = { title: "Account security", robots: { index: false, follow: false } };
export default function SecurityPage() { return <AuthenticationSecurity settings />; }
