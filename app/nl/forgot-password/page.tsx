import { TemplateAuth } from "../../components/template-auth";
export const metadata = { title: "Wachtwoord vergeten", robots: { index: false, follow: false } };
export default function Page() { return <TemplateAuth locale="nl" mode="recover" />; }
