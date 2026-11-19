import { WorkflowManager } from "../../components/workflow-manager";
import { AdminModule } from "../../components/admin-module";
export default function Page() { return <AdminModule title="Email templates" description="Design localized emails with immutable published revisions."><WorkflowManager kind="email-templates" /></AdminModule>; }
