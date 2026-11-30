import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute("verify", { nl: "E-mail verifiëren" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
