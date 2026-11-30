import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute("reset", { nl: "Wachtwoord herstellen" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
