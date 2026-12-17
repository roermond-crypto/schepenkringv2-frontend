import { WorkflowInstancePage } from "../../../../components/workflow-instance-page";
import { workspaceLocale, type LocaleParams } from "../../../../locale-route";

export default async function Page({ params }: LocaleParams<{ id: string }>) {
  const locale = await workspaceLocale(params);
  const { id } = await params;
  return <WorkflowInstancePage id={id} locale={locale} />;
}
