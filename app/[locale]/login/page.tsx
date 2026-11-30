import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute(undefined, { nl: "Inloggen" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
