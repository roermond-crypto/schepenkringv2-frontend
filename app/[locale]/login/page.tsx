import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute(undefined, { nl: "Inloggen", en: "Sign in", de: "Anmelden", fr: "Se connecter" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
