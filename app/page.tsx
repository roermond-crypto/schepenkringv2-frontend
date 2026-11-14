import { redirect } from "next/navigation";
import { routes } from "./content";

export default function IndexPage() {
  redirect(routes.home);
}
