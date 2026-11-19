import { WorkflowReviews } from "../../../components/workflow-reviews";
import { AdminModule } from "../../../components/admin-module";
export default function Page() { return <AdminModule title="Workflow approval queue" description="Review steps and record independent decisions."><WorkflowReviews /></AdminModule>; }
