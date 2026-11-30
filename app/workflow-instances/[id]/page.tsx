import { SessionWorkspace } from "../../components/session-workspace";
import { WorkflowInstancePage } from "../../components/workflow-instance-page";
import "../../workspace.css";

export const metadata = { robots: { index: false, follow: false } };
export default async function Page({ params }: {params: Promise<{id: string}>}) {
  const { id } = await params;
  return <SessionWorkspace><WorkflowInstancePage id={id} /></SessionWorkspace>;
}
