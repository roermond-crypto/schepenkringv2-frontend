import { TemplateAuth } from "../../../components/template-auth";
export const metadata = { title: "Uitnodiging accepteren", robots: { index: false, follow: false } };
export default function Page() { return <TemplateAuth locale="nl" mode="invite" />; }
