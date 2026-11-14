import { redirect } from "next/navigation";
import { adminHome } from "../../admin-preview-data";

export default function DashboardIndex() {
  redirect(adminHome);
}
