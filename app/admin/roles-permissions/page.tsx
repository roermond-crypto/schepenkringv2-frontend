import { IdentityAdmin } from "../../components/identity-admin";
import { SessionWorkspace } from "../../components/session-workspace";
import "../../workspace.css";

export const metadata = { title: "Roles & permissions | Schepenkring", robots: { index: false, follow: false } };

export default function Page() {
  return <SessionWorkspace><IdentityAdmin /></SessionWorkspace>;
}
