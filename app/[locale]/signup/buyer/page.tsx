import { authFormRoute } from "../../../components/auth-form-route";

const route = authFormRoute("register", { nl: "Kopersaccount aanmaken" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
