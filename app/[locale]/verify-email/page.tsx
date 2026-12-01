import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute("verify", { nl: "E-mail verifiëren", en: "Verify email", de: "E-Mail bestätigen", fr: "Vérifier l’e-mail" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
