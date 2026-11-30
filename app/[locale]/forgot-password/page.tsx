import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute("recover", { nl: "Wachtwoord vergeten" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
