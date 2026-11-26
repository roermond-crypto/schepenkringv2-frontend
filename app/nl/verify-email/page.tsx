import { TemplateAuth } from "../../components/template-auth";
export const metadata = { title: "E-mail verifiëren", robots: { index: false, follow: false } };
export default function Page() { return <TemplateAuth locale="nl" mode="verify" />; }
