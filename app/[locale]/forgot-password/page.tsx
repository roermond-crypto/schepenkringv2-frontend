import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute("recover", { nl: "Wachtwoord vergeten", en: "Forgot password", de: "Passwort vergessen", fr: "Mot de passe oublié" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
