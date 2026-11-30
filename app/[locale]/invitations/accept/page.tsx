import { authFormRoute } from "../../../components/auth-form-route";

const route = authFormRoute("invite", { nl: "Uitnodiging accepteren" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
