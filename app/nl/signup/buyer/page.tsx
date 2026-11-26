import { TemplateAuth } from "../../../components/template-auth";
export const metadata = { title: "Kopersaccount aanmaken", robots: { index: false, follow: false } };
export default function Page() { return <TemplateAuth locale="nl" mode="register" />; }
