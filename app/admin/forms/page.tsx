import { FormsManager } from "../../components/forms-manager";
import { AdminModule } from "../../components/admin-module";

export default function FormsPage() {
  return <AdminModule title="Forms" description="Create form definitions and manage their versions and published schemas.">
    <FormsManager />
  </AdminModule>;
}
